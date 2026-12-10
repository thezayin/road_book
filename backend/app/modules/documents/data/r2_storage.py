import re
import uuid

import boto3
from botocore.client import Config

from app.core.config.settings import get_settings
from app.core.database.models.documents import DocumentType

settings = get_settings()


def _safe_filename(name: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]+", "_", name).strip("_")
    return cleaned[:120] or "document.pdf"


class R2StorageClient:
    def __init__(self) -> None:
        self.bucket = getattr(settings, "R2_BUCKET_NAME", "") or getattr(
            settings, "CLOUDFLARE_R2_BUCKET_NAME", "roadbook"
        )
        account_id = getattr(settings, "R2_ACCOUNT_ID", "") or getattr(
            settings, "CLOUDFLARE_R2_ACCOUNT_ID", ""
        )
        endpoint = getattr(settings, "R2_ENDPOINT_URL", "") or (
            f"https://{account_id}.r2.cloudflarestorage.com"
            if account_id
            else "https://example.r2.cloudflarestorage.com"
        )
        access_key = (
            getattr(settings, "R2_ACCESS_KEY_ID", "")
            or getattr(settings, "CLOUDFLARE_R2_ACCESS_KEY_ID", "")
            or "placeholder"
        )
        secret_key = (
            getattr(settings, "R2_SECRET_ACCESS_KEY", "")
            or getattr(settings, "CLOUDFLARE_R2_SECRET_ACCESS_KEY", "")
            or "placeholder"
        )
        self._client = boto3.client(
            "s3",
            endpoint_url=endpoint,
            aws_access_key_id=access_key,
            aws_secret_access_key=secret_key,
            config=Config(signature_version="s3v4"),
            region_name="auto",
        )

    def build_object_key(
        self,
        *,
        tenant_id: uuid.UUID,
        document_type: DocumentType,
        file_name: str,
    ) -> str:
        return (
            f"tenants/{tenant_id}/{document_type.value}/"
            f"{uuid.uuid4().hex}_{_safe_filename(file_name)}"
        )

    def generate_upload_url(
        self,
        *,
        object_key: str,
        content_type: str,
        expires_in: int = 900,
    ) -> str:
        return self._client.generate_presigned_url(
            ClientMethod="put_object",
            Params={
                "Bucket": self.bucket,
                "Key": object_key,
                "ContentType": content_type,
            },
            ExpiresIn=expires_in,
        )

    def generate_download_url(
        self,
        *,
        object_key: str,
        expires_in: int = 3600,
    ) -> str:
        return self._client.generate_presigned_url(
            ClientMethod="get_object",
            Params={
                "Bucket": self.bucket,
                "Key": object_key,
            },
            ExpiresIn=expires_in,
        )

    def download_bytes(self, object_key: str) -> bytes:
        response = self._client.get_object(Bucket=self.bucket, Key=object_key)
        return response["Body"].read()
