import time
import uuid
from decimal import Decimal

import jwt
import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config.settings import get_settings
from app.main import app
from app.modules.documents.data.r2_storage import R2StorageClient
from app.modules.documents.domain.ai_parser import RateConfirmationParser
from app.modules.documents.presentation.schemas import ParsedRateConfirmation

settings = get_settings()
TEST_JWT_SECRET = "roadbook-test-secret-key-with-32-bytes-minimum"


def _make_token(sub: str, email: str) -> str:
    now = int(time.time())
    payload = {
        "sub": sub,
        "email": email,
        "aud": "authenticated",
        "iat": now,
        "exp": now + 3600,
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


@pytest.mark.asyncio
async def test_presigned_upload_and_ai_rate_con_extraction(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setattr("app.core.security.auth.settings.SUPABASE_JWT_SECRET", TEST_JWT_SECRET)
    monkeypatch.setattr(
        "app.modules.documents.data.r2_storage.settings.R2_BUCKET_NAME", "roadbook-test"
    )

    monkeypatch.setattr(
        R2StorageClient,
        "download_bytes",
        lambda self, key: b"%PDF-1.4 fake rate confirmation bytes",
    )

    def _fake_parse(
        self: RateConfirmationParser, *, file_bytes: bytes, mime_type: str
    ) -> ParsedRateConfirmation:
        assert file_bytes.startswith(b"%PDF")
        assert mime_type == "application/pdf"
        return ParsedRateConfirmation(
            reference_number="RC-778899",
            broker_name="Coyote Logistics",
            broker_mc_number="MC-560405",
            origin_city="Chicago",
            origin_state="IL",
            destination_city="Nashville",
            destination_state="TN",
            equipment_type="reefer",
            commodity="Frozen Foods",
            weight_lbs=42000,
            loaded_miles=470,
            rate_amount=Decimal("2150.00"),
            fuel_surcharge=Decimal("250.00"),
        )

    monkeypatch.setattr(RateConfirmationParser, "__init__", lambda self: None)
    monkeypatch.setattr(RateConfirmationParser, "parse_document", _fake_parse)

    token_a = _make_token(
        f"supa-doc-a-{uuid.uuid4().hex[:8]}", f"doc-a-{uuid.uuid4().hex[:6]}@fleet.test"
    )
    token_b = _make_token(
        f"supa-doc-b-{uuid.uuid4().hex[:8]}", f"doc-b-{uuid.uuid4().hex[:6]}@fleet.test"
    )

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        me_a = await client.post(
            "/api/v1/auth/sync",
            json={"full_name": "Dispatch Lead", "company_name": "Midwest Haulers"},
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert me_a.status_code == 200
        tenant_a_id = me_a.json()["tenant"]["id"]

        assert (
            await client.post(
                "/api/v1/auth/sync",
                json={"full_name": "Other Carrier", "company_name": "West Coast Freight"},
                headers={"Authorization": f"Bearer {token_b}"},
            )
        ).status_code == 200

        # 1. Request presigned upload URL for rate confirmation
        presign_res = await client.post(
            "/api/v1/documents/presigned-upload",
            json={
                "file_name": "coyote_rc_778899.pdf",
                "content_type": "application/pdf",
                "file_size_bytes": 184320,
                "document_type": "rate_confirmation",
            },
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert presign_res.status_code == 201
        presign_data = presign_res.json()
        doc_id = presign_data["document_id"]
        assert presign_data["r2_object_key"].startswith(f"tenants/{tenant_a_id}/rate_confirmation/")
        assert "X-Amz-Signature" in presign_data["upload_url"]

        # 2. Tenant B cannot trigger extraction on Tenant A's document
        cross_extract = await client.post(
            f"/api/v1/documents/{doc_id}/extract-load",
            headers={"Authorization": f"Bearer {token_b}"},
        )
        assert cross_extract.status_code == 404

        # 3. Tenant A triggers Gemini AI extraction -> creates broker + draft load
        extract_res = await client.post(
            f"/api/v1/documents/{doc_id}/extract-load",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert extract_res.status_code == 200
        body = extract_res.json()
        assert body["document"]["extraction_status"] == "completed"
        assert body["document"]["load_id"] == body["draft_load"]["id"]
        assert body["draft_load"]["reference_number"] == "RC-778899"
        assert body["draft_load"]["broker_name"] == "Coyote Logistics"
        assert body["draft_load"]["total_revenue"] == "2400.00"
        assert body["draft_load"]["status"] == "new"


from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest
from google.genai import errors as genai_errors

from app.core.exceptions.errors import ExternalServiceError
from app.modules.documents.domain import ai_parser as ai_parser_mod
from app.modules.documents.domain.ai_parser import (
    RETRY_BACKOFF_SECONDS,
)


def _make_genai_api_error(code: int, status: str, message: str) -> genai_errors.APIError:
    err = genai_errors.APIError.__new__(genai_errors.APIError)
    Exception.__init__(err, f"{code} {status}. {message}")
    err.code = code
    err.status = status
    err.message = message
    return err


def _build_parser_with_mock_client() -> tuple[RateConfirmationParser, MagicMock]:
    with (
        patch.object(
            ai_parser_mod,
            "settings",
            SimpleNamespace(GEMINI_API_KEY="test-key", GEMINI_MODEL="gemini-3.5-flash-lite"),
        ),
        patch.object(ai_parser_mod.genai, "Client") as mock_client_cls,
    ):
        mock_client = MagicMock()
        mock_client_cls.return_value = mock_client
        parser = RateConfirmationParser()
    return parser, mock_client


def test_rate_confirmation_parser_retries_on_503_and_429() -> None:
    parser, mock_client = _build_parser_with_mock_client()
    expected = ParsedRateConfirmation(
        reference_number="RC-503429",
        broker_name="Coyote Logistics",
        origin_city="Dallas",
        origin_state="TX",
        destination_city="Atlanta",
        destination_state="GA",
        equipment_type="Dry Van",
        rate_amount=Decimal("2400.00"),
    )
    valid_response = SimpleNamespace(parsed=expected, text=None)

    mock_client.models.generate_content.side_effect = [
        _make_genai_api_error(503, "UNAVAILABLE", "Model experiencing high demand"),
        _make_genai_api_error(429, "RESOURCE_EXHAUSTED", "Rate limit exceeded"),
        valid_response,
    ]

    with patch.object(ai_parser_mod.time, "sleep") as mock_sleep:
        result = parser.parse_document(
            file_bytes=b"Rate Confirmation #RC-503429",
            mime_type="text/plain",
        )

    assert result.reference_number == "RC-503429"
    assert result.rate_amount == Decimal("2400.00")
    assert mock_client.models.generate_content.call_count == 3
    assert [call.args[0] for call in mock_sleep.call_args_list] == [
        RETRY_BACKOFF_SECONDS[0],
        RETRY_BACKOFF_SECONDS[1],
    ]


def test_rate_confirmation_parser_raises_after_exhausting_503_retries() -> None:
    parser, mock_client = _build_parser_with_mock_client()
    mock_client.models.generate_content.side_effect = [
        _make_genai_api_error(503, "UNAVAILABLE", "High demand")
        for _ in range(len(RETRY_BACKOFF_SECONDS) + 1)
    ]

    with (
        patch.object(ai_parser_mod.time, "sleep") as mock_sleep,
        pytest.raises(ExternalServiceError, match="Failed to parse rate confirmation with Gemini"),
    ):
        parser.parse_document(
            file_bytes=b"Rate Confirmation #RC-503",
            mime_type="text/plain",
        )

    assert mock_client.models.generate_content.call_count == len(RETRY_BACKOFF_SECONDS) + 1
    assert [call.args[0] for call in mock_sleep.call_args_list] == list(RETRY_BACKOFF_SECONDS)


@pytest.mark.parametrize(
    ("status_code", "status_text", "detail"),
    [
        (400, "INVALID_ARGUMENT", "Unsupported MIME type or malformed request"),
        (404, "NOT_FOUND", "Model models/gemini-2.5-flash is not found"),
    ],
)
def test_rate_confirmation_parser_fails_fast_on_400_and_404(
    status_code: int,
    status_text: str,
    detail: str,
) -> None:
    parser, mock_client = _build_parser_with_mock_client()
    mock_client.models.generate_content.side_effect = _make_genai_api_error(
        status_code, status_text, detail
    )

    with (
        patch.object(ai_parser_mod.time, "sleep") as mock_sleep,
        pytest.raises(ExternalServiceError, match=str(status_code)),
    ):
        parser.parse_document(
            file_bytes=b"Rate Confirmation #RC-FAILFAST",
            mime_type="text/plain",
        )

    assert mock_client.models.generate_content.call_count == 1
    mock_sleep.assert_not_called()


@pytest.mark.parametrize("raw_text", [None, "", "   "])
def test_rate_confirmation_parser_raises_on_empty_response(raw_text: str | None) -> None:
    parser, mock_client = _build_parser_with_mock_client()
    mock_client.models.generate_content.return_value = SimpleNamespace(
        parsed=None,
        text=raw_text,
    )

    with (
        patch.object(ai_parser_mod.time, "sleep") as mock_sleep,
        pytest.raises(ExternalServiceError, match="Gemini returned an empty extraction response"),
    ):
        parser.parse_document(
            file_bytes=b"Rate Confirmation #RC-EMPTY",
            mime_type="text/plain",
        )

    assert mock_client.models.generate_content.call_count == 1
    mock_sleep.assert_not_called()


def test_rate_confirmation_parser_raises_on_malformed_json() -> None:
    parser, mock_client = _build_parser_with_mock_client()
    mock_client.models.generate_content.return_value = SimpleNamespace(
        parsed=None,
        text='{"reference_number": "RC-BAD-JSON", unclosed',
    )

    with (
        patch.object(ai_parser_mod.time, "sleep") as mock_sleep,
        pytest.raises(ExternalServiceError, match="Failed to parse rate confirmation with Gemini"),
    ):
        parser.parse_document(
            file_bytes=b"Rate Confirmation #RC-BAD-JSON",
            mime_type="text/plain",
        )

    assert mock_client.models.generate_content.call_count == 1
    mock_sleep.assert_not_called()
