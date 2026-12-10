import os
import uuid
from decimal import Decimal
from unittest.mock import patch

import httpx
import pytest
from sqlalchemy import delete, select

import app.modules.documents.domain.ai_parser as ai_parser_mod
from app.core.config.settings import get_settings
from app.core.database.models.dispatch import BrokerModel, LoadModel
from app.core.database.models.documents import (
    DocumentModel,
    DocumentType,
    ExtractionStatus,
)
from app.core.database.models.identity import (
    AccountStatus,
    AuditLogModel,
    PlatformRole,
    TenantModel,
    TenantRole,
    UserModel,
)
from app.core.database.session import get_db_session
from app.core.security.auth import AuthenticatedUser, get_current_user
from app.main import app
from app.modules.documents.data.r2_storage import R2StorageClient
from app.modules.documents.domain.ai_parser import RateConfirmationParser
from app.modules.documents.presentation.schemas import ParsedRateConfirmation

SAMPLE_RATE_CONFIRMATION = (
    b"Rate Confirmation #RC-991122\n"
    b"Broker: TQL Total Quality Logistics\n"
    b"Origin: Chicago, IL 60601 -> Destination: Miami, FL 33101\n"
    b"Equipment: Reefer\n"
    b"Total Rate: $3,150.00\n"
)


def _build_sample_pdf_bytes() -> bytes:
    """Build a valid minimal single-page PDF 1.4 document with rate confirmation text."""
    lines = [
        "Rate Confirmation #RC-884411",
        "Broker: C.H. Robinson",
        "Origin: Los Angeles, CA 90001",
        "Destination: Phoenix, AZ 85001",
        "Equipment: Dry Van",
        "Total Rate: $1,850.00",
    ]
    text_ops = ["BT", "/F1 12 Tf", "50 740 Td", "16 TL"]
    for idx, line in enumerate(lines):
        escaped = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        if idx == 0:
            text_ops.append(f"({escaped}) Tj")
        else:
            text_ops.append(f"T* ({escaped}) Tj")
    text_ops.append("ET")
    stream_bytes = ("\n".join(text_ops) + "\n").encode("ascii")

    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        (
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>"
        ),
        (
            f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"endstream"
        ),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]

    buf = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = []
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(buf))
        buf.extend(f"{idx} 0 obj\n".encode("ascii"))
        buf.extend(obj)
        buf.extend(b"\nendobj\n")

    xref_offset = len(buf)
    buf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    buf.extend(b"0000000000 65535 f \n")
    for offset in offsets:
        buf.extend(f"{offset:010d} 00000 n \n".encode("ascii"))

    buf.extend(
        (
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_offset}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(buf)


SAMPLE_PDF_RATE_CONFIRMATION = _build_sample_pdf_bytes()


async def _seed_user_and_document(
    *,
    file_bytes: bytes = SAMPLE_RATE_CONFIRMATION,
    file_name: str = "rc_991122.txt",
    content_type: str = "text/plain",
) -> tuple[uuid.UUID, uuid.UUID, AuthenticatedUser, uuid.UUID, bool]:
    created_tenant = False
    db_gen = get_db_session()
    session = await anext(db_gen)
    try:
        user = (
            await session.execute(
                select(UserModel).where(UserModel.tenant_id.is_not(None)).limit(1)
            )
        ).scalar_one_or_none()

        if user is not None:
            tenant_id = user.tenant_id
            user_id = user.id
            auth_user = AuthenticatedUser(
                id=user.id,
                supabase_uid=user.supabase_uid,
                email=user.email,
                full_name=user.full_name,
                tenant_id=user.tenant_id,
                tenant_role=user.tenant_role or TenantRole.OWNER,
                platform_role=user.platform_role,
                status=user.status,
            )
        else:
            tenant = TenantModel(
                name="Pytest Dispatch Co",
                slug=f"pytest-{uuid.uuid4().hex[:8]}",
                status=AccountStatus.ACTIVE,
            )
            session.add(tenant)
            await session.flush()

            default_platform_role = next(iter(PlatformRole))
            user = UserModel(
                supabase_uid=str(uuid.uuid4()),
                tenant_id=tenant.id,
                email=f"pytest-{uuid.uuid4().hex[:8]}@example.com",
                full_name="Pytest Dispatcher",
                tenant_role=TenantRole.OWNER,
                platform_role=default_platform_role,
                status=AccountStatus.ACTIVE,
            )
            session.add(user)
            await session.flush()

            tenant_id = tenant.id
            user_id = user.id
            created_tenant = True
            auth_user = AuthenticatedUser(
                id=user.id,
                supabase_uid=user.supabase_uid,
                email=user.email,
                full_name=user.full_name,
                tenant_id=tenant.id,
                tenant_role=TenantRole.OWNER,
                platform_role=default_platform_role,
                status=AccountStatus.ACTIVE,
            )

        doc = DocumentModel(
            tenant_id=tenant_id,
            uploaded_by=user_id,
            document_type=DocumentType.RATE_CONFIRMATION,
            file_name=file_name,
            content_type=content_type,
            file_size_bytes=len(file_bytes),
            r2_object_key=f"tenants/{tenant_id}/pytest/{uuid.uuid4().hex}_{file_name}",
            extraction_status=ExtractionStatus.PENDING,
        )
        session.add(doc)
        await session.commit()
        return tenant_id, user_id, auth_user, doc.id, created_tenant
    finally:
        await db_gen.aclose()


async def _cleanup_records(
    tenant_id: uuid.UUID,
    user_id: uuid.UUID,
    doc_id: uuid.UUID,
    created_tenant: bool,
    *,
    reference_number: str = "RC-991122",
    broker_name: str = "TQL Total Quality Logistics",
) -> None:
    app.dependency_overrides.clear()
    cleanup_gen = get_db_session()
    cleanup = await anext(cleanup_gen)
    try:
        await cleanup.execute(
            delete(LoadModel).where(
                LoadModel.tenant_id == tenant_id,
                LoadModel.reference_number == reference_number,
            )
        )
        await cleanup.execute(delete(DocumentModel).where(DocumentModel.id == doc_id))
        await cleanup.execute(
            delete(BrokerModel).where(
                BrokerModel.tenant_id == tenant_id,
                BrokerModel.name == broker_name,
            )
        )
        await cleanup.execute(
            delete(AuditLogModel).where(
                AuditLogModel.tenant_id == tenant_id,
                AuditLogModel.actor_id == user_id,
                AuditLogModel.action == "documents.rate_con_extracted",
            )
        )
        if created_tenant:
            await cleanup.execute(delete(UserModel).where(UserModel.id == user_id))
            await cleanup.execute(delete(TenantModel).where(TenantModel.id == tenant_id))
        await cleanup.commit()
    finally:
        await cleanup_gen.aclose()


def _assert_extraction_payload(
    payload: dict,
    doc_id: uuid.UUID,
    *,
    reference_number: str = "RC-991122",
    broker_name: str = "TQL Total Quality Logistics",
    origin_city: str = "Chicago",
    origin_state: str = "IL",
    origin_zip: str = "60601",
    destination_city: str = "Miami",
    destination_state: str = "FL",
    destination_zip: str = "33101",
    equipment_type: str = "Reefer",
    rate_amount: Decimal = Decimal("3150.00"),
) -> None:
    document = payload["document"]
    draft_load = payload["draft_load"]

    assert document["id"] == str(doc_id)
    assert document["extraction_status"] == "completed"
    assert document["load_id"] == draft_load["id"]
    assert document["extracted_payload"]["reference_number"] == reference_number

    assert draft_load["reference_number"] == reference_number
    assert draft_load["broker_name"] == broker_name
    assert draft_load["origin_city"] == origin_city
    assert draft_load["origin_state"] == origin_state
    assert draft_load["origin_zip"] == origin_zip
    assert draft_load["destination_city"] == destination_city
    assert draft_load["destination_state"] == destination_state
    assert draft_load["destination_zip"] == destination_zip
    assert draft_load["equipment_type"] == equipment_type
    assert Decimal(draft_load["rate_amount"]) == rate_amount


async def test_extract_rate_confirmation_to_draft_load_mocked_ai() -> None:
    settings = get_settings()
    tenant_id, user_id, auth_user, doc_id, created_tenant = await _seed_user_and_document()

    app.dependency_overrides[get_current_user] = lambda: auth_user
    parsed_stub = ParsedRateConfirmation(
        reference_number="RC-991122",
        broker_name="TQL Total Quality Logistics",
        origin_city="Chicago",
        origin_state="IL",
        origin_zip="60601",
        destination_city="Miami",
        destination_state="FL",
        destination_zip="33101",
        equipment_type="Reefer",
        rate_amount=Decimal("3150.00"),
    )

    try:
        with (
            patch.object(
                R2StorageClient, "download_bytes", return_value=SAMPLE_RATE_CONFIRMATION
            ) as mock_download,
            patch.object(
                RateConfirmationParser, "parse_document", return_value=parsed_stub
            ) as mock_parse,
        ):
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                response = await client.post(
                    f"{settings.API_V1_PREFIX}/documents/{doc_id}/extract-load"
                )

        assert response.status_code == 200, response.text
        mock_download.assert_called_once()
        mock_parse.assert_called_once()
        _assert_extraction_payload(response.json(), doc_id)
    finally:
        await _cleanup_records(tenant_id, user_id, doc_id, created_tenant)


@pytest.mark.skipif(
    not os.getenv("GEMINI_API_KEY") and not get_settings().GEMINI_API_KEY,
    reason="GEMINI_API_KEY is not configured for live Gemini extraction integration test.",
)
async def test_extract_rate_confirmation_to_draft_load_live_gemini() -> None:
    get_settings.cache_clear()
    settings = get_settings()
    ai_parser_mod.settings = settings

    tenant_id, user_id, auth_user, doc_id, created_tenant = await _seed_user_and_document()
    app.dependency_overrides[get_current_user] = lambda: auth_user

    try:
        with patch.object(
            R2StorageClient, "download_bytes", return_value=SAMPLE_RATE_CONFIRMATION
        ) as mock_download:
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                response = await client.post(
                    f"{settings.API_V1_PREFIX}/documents/{doc_id}/extract-load"
                )

        if response.status_code == 502 and "503 UNAVAILABLE" in response.text:
            pytest.skip("Gemini returned transient 503 UNAVAILABLE high-demand error.")

        assert response.status_code == 200, response.text
        mock_download.assert_called_once()
        _assert_extraction_payload(response.json(), doc_id)
    finally:
        await _cleanup_records(tenant_id, user_id, doc_id, created_tenant)


@pytest.mark.skipif(
    not os.getenv("GEMINI_API_KEY") and not get_settings().GEMINI_API_KEY,
    reason="GEMINI_API_KEY is not configured for live Gemini PDF extraction integration test.",
)
async def test_extract_pdf_rate_confirmation_to_draft_load_live_gemini() -> None:
    get_settings.cache_clear()
    settings = get_settings()
    ai_parser_mod.settings = settings

    tenant_id, user_id, auth_user, doc_id, created_tenant = await _seed_user_and_document(
        file_bytes=SAMPLE_PDF_RATE_CONFIRMATION,
        file_name="rc_884411.pdf",
        content_type="application/pdf",
    )
    app.dependency_overrides[get_current_user] = lambda: auth_user

    try:
        with patch.object(
            R2StorageClient, "download_bytes", return_value=SAMPLE_PDF_RATE_CONFIRMATION
        ) as mock_download:
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                response = await client.post(
                    f"{settings.API_V1_PREFIX}/documents/{doc_id}/extract-load"
                )

        if response.status_code == 502 and "503 UNAVAILABLE" in response.text:
            pytest.skip("Gemini returned transient 503 UNAVAILABLE high-demand error.")

        assert response.status_code == 200, response.text
        mock_download.assert_called_once()
        _assert_extraction_payload(
            response.json(),
            doc_id,
            reference_number="RC-884411",
            broker_name="C.H. Robinson",
            origin_city="Los Angeles",
            origin_state="CA",
            origin_zip="90001",
            destination_city="Phoenix",
            destination_state="AZ",
            destination_zip="85001",
            equipment_type="Dry Van",
            rate_amount=Decimal("1850.00"),
        )
    finally:
        await _cleanup_records(
            tenant_id,
            user_id,
            doc_id,
            created_tenant,
            reference_number="RC-884411",
            broker_name="C.H. Robinson",
        )
