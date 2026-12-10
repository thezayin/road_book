import asyncio
import uuid
from decimal import Decimal

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.models.dispatch import BrokerModel, LoadModel, LoadStatus
from app.core.database.models.documents import (
    DocumentModel,
    DocumentType,
    ExtractionStatus,
)
from app.core.exceptions.errors import NotFoundError
from app.core.security.audit import AuditService
from app.modules.dispatch.data.repository import DispatchRepository
from app.modules.dispatch.domain.service import _to_load_response
from app.modules.dispatch.presentation.schemas import LoadResponse
from app.modules.documents.data.r2_storage import R2StorageClient
from app.modules.documents.data.repository import DocumentRepository
from app.modules.documents.domain.ai_parser import RateConfirmationParser
from app.modules.documents.presentation.schemas import (
    DocumentResponse,
    ParsedRateConfirmation,
    PresignedUploadRequest,
    PresignedUploadResponse,
)


def _to_document_response(doc: DocumentModel, download_url: str | None = None) -> DocumentResponse:
    return DocumentResponse(
        id=doc.id,
        tenant_id=doc.tenant_id,
        load_id=doc.load_id,
        document_type=doc.document_type,
        file_name=doc.file_name,
        content_type=doc.content_type,
        file_size_bytes=doc.file_size_bytes,
        r2_object_key=doc.r2_object_key,
        download_url=download_url,
        extraction_status=doc.extraction_status,
        extracted_payload=doc.extracted_payload,
        extraction_error=doc.extraction_error,
        created_at=doc.created_at,
    )


class DocumentService:
    def __init__(
        self,
        session: AsyncSession,
        storage: R2StorageClient | None = None,
        parser: RateConfirmationParser | None = None,
    ) -> None:
        self.session = session
        self.repo = DocumentRepository(session)
        self.dispatch_repo = DispatchRepository(session)
        self.audit = AuditService(session)
        self.storage = storage or R2StorageClient()
        self._parser = parser

    def _get_parser(self) -> RateConfirmationParser:
        if self._parser is None:
            self._parser = RateConfirmationParser()
        return self._parser

    async def create_presigned_upload(
        self,
        *,
        tenant_id: uuid.UUID,
        actor_id: uuid.UUID,
        payload: PresignedUploadRequest,
        request: Request,
    ) -> PresignedUploadResponse:
        if payload.load_id is not None:
            load = await self.dispatch_repo.get_load(tenant_id, payload.load_id)
            if load is None:
                raise NotFoundError("Target load does not belong to your organization.")

        expires_in = 900
        object_key = self.storage.build_object_key(
            tenant_id=tenant_id,
            document_type=payload.document_type,
            file_name=payload.file_name,
        )
        upload_url = self.storage.generate_upload_url(
            object_key=object_key,
            content_type=payload.content_type,
            expires_in=expires_in,
        )

        initial_extraction = (
            ExtractionStatus.PENDING
            if payload.document_type == DocumentType.RATE_CONFIRMATION
            else ExtractionStatus.NOT_APPLICABLE
        )

        doc = DocumentModel(
            tenant_id=tenant_id,
            load_id=payload.load_id,
            uploaded_by=actor_id,
            document_type=payload.document_type,
            file_name=payload.file_name,
            content_type=payload.content_type,
            file_size_bytes=payload.file_size_bytes,
            r2_object_key=object_key,
            extraction_status=initial_extraction,
        )
        created = await self.repo.create(doc)
        await self.audit.record_audit_log(
            action="documents.upload_initiated",
            actor_id=actor_id,
            tenant_id=tenant_id,
            target_type="document",
            target_id=str(created.id),
            request=request,
            metadata={"document_type": payload.document_type.value},
        )
        await self.session.commit()

        return PresignedUploadResponse(
            document_id=created.id,
            upload_url=upload_url,
            r2_object_key=object_key,
            expires_in_seconds=expires_in,
        )

    async def list_documents(
        self, tenant_id: uuid.UUID, load_id: uuid.UUID | None = None
    ) -> list[DocumentResponse]:
        docs = await self.repo.list_documents(tenant_id, load_id=load_id)
        return [
            _to_document_response(d, self.storage.generate_download_url(object_key=d.r2_object_key))
            for d in docs
        ]

    async def extract_and_create_draft_load(
        self,
        *,
        tenant_id: uuid.UUID,
        actor_id: uuid.UUID,
        document_id: uuid.UUID,
        request: Request,
    ) -> tuple[DocumentResponse, LoadResponse]:
        doc = await self.repo.get_by_id(tenant_id, document_id)
        if doc is None:
            raise NotFoundError("Document not found.")

        doc.extraction_status = ExtractionStatus.PROCESSING
        await self.session.flush()

        try:
            file_bytes = await asyncio.to_thread(self.storage.download_bytes, doc.r2_object_key)
            parser = self._get_parser()
            parsed: ParsedRateConfirmation = await asyncio.to_thread(
                parser.parse_document,
                file_bytes=file_bytes,
                mime_type=doc.content_type,
            )
        except Exception as exc:
            doc.extraction_status = ExtractionStatus.FAILED
            doc.extraction_error = str(exc)
            await self.session.commit()
            raise

        doc.extraction_status = ExtractionStatus.COMPLETED
        doc.extracted_payload = parsed.model_dump(mode="json")
        doc.extraction_error = None

        broker_id: uuid.UUID | None = None
        if parsed.broker_name:
            existing_brokers = await self.dispatch_repo.list_brokers(tenant_id)
            match = next(
                (
                    b
                    for b in existing_brokers
                    if b.name.strip().lower() == parsed.broker_name.strip().lower()
                ),
                None,
            )
            if match is not None:
                broker_id = match.id
            else:
                new_broker = await self.dispatch_repo.create_broker(
                    BrokerModel(
                        tenant_id=tenant_id,
                        name=parsed.broker_name.strip(),
                        mc_number=parsed.broker_mc_number,
                    )
                )
                broker_id = new_broker.id

        position = await self.dispatch_repo.next_board_position(tenant_id, LoadStatus.NEW)
        ref_num = parsed.reference_number or f"RC-{uuid.uuid4().hex[:6].upper()}"
        draft_load = await self.dispatch_repo.create_load(
            LoadModel(
                tenant_id=tenant_id,
                broker_id=broker_id,
                created_by=actor_id,
                reference_number=ref_num,
                status=LoadStatus.NEW,
                board_position=position,
                origin_city=parsed.origin_city or "Unknown",
                origin_state=(parsed.origin_state or "NA")[:32],
                origin_zip=parsed.origin_zip,
                pickup_at=parsed.pickup_at,
                destination_city=parsed.destination_city or "Unknown",
                destination_state=(parsed.destination_state or "NA")[:32],
                destination_zip=parsed.destination_zip,
                delivery_at=parsed.delivery_at,
                equipment_type=parsed.equipment_type or "dry_van",
                commodity=parsed.commodity,
                weight_lbs=parsed.weight_lbs,
                loaded_miles=parsed.loaded_miles,
                rate_amount=parsed.rate_amount or Decimal("0.00"),
                fuel_surcharge=parsed.fuel_surcharge or Decimal("0.00"),
                notes=parsed.notes,
            )
        )
        doc.load_id = draft_load.id

        await self.audit.record_audit_log(
            action="documents.rate_con_extracted",
            actor_id=actor_id,
            tenant_id=tenant_id,
            target_type="load",
            target_id=str(draft_load.id),
            request=request,
            metadata={"document_id": str(doc.id), "reference_number": ref_num},
        )
        await self.session.commit()

        download_url = self.storage.generate_download_url(object_key=doc.r2_object_key)
        return _to_document_response(doc, download_url), _to_load_response(draft_load)
