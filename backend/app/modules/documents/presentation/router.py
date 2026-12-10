import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.models.identity import TenantRole
from app.core.database.session import get_db_session
from app.core.security.auth import (
    AuthenticatedUser,
    get_current_user,
    require_tenant_roles,
)
from app.modules.dispatch.presentation.schemas import LoadResponse
from app.modules.documents.domain.service import DocumentService
from app.modules.documents.presentation.schemas import (
    DocumentResponse,
    PresignedUploadRequest,
    PresignedUploadResponse,
)

router = APIRouter(prefix="/documents", tags=["Documents & AI"])


class ExtractionResultResponse(BaseModel):
    document: DocumentResponse
    draft_load: LoadResponse


@router.post(
    "/presigned-upload",
    response_model=PresignedUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_presigned_upload(
    payload: PresignedUploadRequest,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN, TenantRole.DISPATCHER)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> PresignedUploadResponse:
    service = DocumentService(session)
    return await service.create_presigned_upload(
        tenant_id=current_user.tenant_id,
        actor_id=current_user.id,
        payload=payload,
        request=request,
    )


@router.get("", response_model=list[DocumentResponse])
async def list_documents(
    load_id: uuid.UUID | None = Query(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> list[DocumentResponse]:
    service = DocumentService(session)
    return await service.list_documents(current_user.tenant_id, load_id=load_id)


@router.post("/{document_id}/extract-load", response_model=ExtractionResultResponse)
async def extract_rate_confirmation_to_load(
    document_id: uuid.UUID,
    request: Request,
    current_user: AuthenticatedUser = Depends(
        require_tenant_roles(TenantRole.OWNER, TenantRole.ADMIN, TenantRole.DISPATCHER)
    ),
    session: AsyncSession = Depends(get_db_session),
) -> ExtractionResultResponse:
    service = DocumentService(session)
    document, draft_load = await service.extract_and_create_draft_load(
        tenant_id=current_user.tenant_id,
        actor_id=current_user.id,
        document_id=document_id,
        request=request,
    )
    return ExtractionResultResponse(document=document, draft_load=draft_load)
