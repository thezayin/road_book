import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.models.documents import DocumentModel


class DocumentRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, doc: DocumentModel) -> DocumentModel:
        self.session.add(doc)
        await self.session.flush()
        return doc

    async def get_by_id(self, tenant_id: uuid.UUID, document_id: uuid.UUID) -> DocumentModel | None:
        result = await self.session.execute(
            select(DocumentModel).where(
                DocumentModel.tenant_id == tenant_id,
                DocumentModel.id == document_id,
            )
        )
        return result.scalar_one_or_none()

    async def list_documents(
        self,
        tenant_id: uuid.UUID,
        load_id: uuid.UUID | None = None,
    ) -> list[DocumentModel]:
        stmt = (
            select(DocumentModel)
            .where(DocumentModel.tenant_id == tenant_id)
            .order_by(DocumentModel.created_at.desc())
        )
        if load_id is not None:
            stmt = stmt.where(DocumentModel.load_id == load_id)
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
