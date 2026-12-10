import time

from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from app.core.config.settings import get_settings
from app.core.exceptions.errors import ExternalServiceError
from app.modules.documents.presentation.schemas import ParsedRateConfirmation

settings = get_settings()

RETRYABLE_STATUS_CODES = {429, 503}
RETRY_BACKOFF_SECONDS = (0.5, 1.5, 3.0)

EXTRACTION_PROMPT = (
    "You are an expert freight dispatch document parser. "
    "Extract all structured load, broker, origin, destination, equipment, "
    "schedule, and rate details from the attached rate confirmation document. "
    "Use ISO-8601 timestamps for pickup_at and delivery_at when dates/times are present, "
    "and standard 2-letter US state codes (e.g., TX, GA) for origin_state and destination_state. "
    "Return null for any field not explicitly stated in the document."
)


def _is_retryable_gemini_error(exc: Exception) -> bool:
    if isinstance(exc, genai_errors.APIError):
        status_code = getattr(exc, "code", None) or getattr(exc, "status_code", None)
        if status_code in RETRYABLE_STATUS_CODES:
            return True
    msg = str(exc).upper()
    return any(
        token in msg for token in ("503", "UNAVAILABLE", "429", "RESOURCE_EXHAUSTED", "HIGH DEMAND")
    )


class RateConfirmationParser:
    def __init__(self) -> None:
        active_settings = settings if settings.GEMINI_API_KEY else get_settings()
        if not active_settings.GEMINI_API_KEY:
            raise ExternalServiceError("GEMINI_API_KEY is not configured.")
        self._client = genai.Client(api_key=active_settings.GEMINI_API_KEY)
        self._model = active_settings.GEMINI_MODEL

    def _generate_with_retry(
        self,
        *,
        file_bytes: bytes,
        mime_type: str,
    ) -> types.GenerateContentResponse:
        total_attempts = len(RETRY_BACKOFF_SECONDS) + 1
        for attempt in range(total_attempts):
            try:
                return self._client.models.generate_content(
                    model=self._model,
                    contents=[
                        types.Part.from_bytes(data=file_bytes, mime_type=mime_type),
                        EXTRACTION_PROMPT,
                    ],
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=ParsedRateConfirmation,
                        temperature=0.1,
                    ),
                )
            except Exception as exc:
                if attempt >= len(RETRY_BACKOFF_SECONDS) or not _is_retryable_gemini_error(exc):
                    raise
                time.sleep(RETRY_BACKOFF_SECONDS[attempt])
        raise ExternalServiceError("Exhausted Gemini retry attempts.")

    def parse_document(
        self,
        *,
        file_bytes: bytes,
        mime_type: str,
    ) -> ParsedRateConfirmation:
        try:
            response = self._generate_with_retry(
                file_bytes=file_bytes,
                mime_type=mime_type,
            )
            if response.parsed is not None:
                return ParsedRateConfirmation.model_validate(response.parsed)
            if response.text and response.text.strip():
                return ParsedRateConfirmation.model_validate_json(response.text)
            raise ExternalServiceError("Gemini returned an empty extraction response.")
        except ExternalServiceError:
            raise
        except Exception as exc:
            raise ExternalServiceError(
                f"Failed to parse rate confirmation with Gemini: {exc}"
            ) from exc
