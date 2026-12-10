from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse


class RoadbookException(Exception):
    def __init__(
        self,
        message: str,
        code: str = "INTERNAL_ERROR",
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
    ) -> None:
        self.message = message
        self.code = code
        self.status_code = status_code
        super().__init__(message)


class UnauthorizedError(RoadbookException):
    def __init__(self, message: str = "Authentication required.") -> None:
        super().__init__(
            message=message,
            code="UNAUTHORIZED",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )


class ForbiddenError(RoadbookException):
    def __init__(self, message: str = "Permission denied.", code: str = "FORBIDDEN") -> None:
        super().__init__(
            message=message,
            code=code,
            status_code=status.HTTP_403_FORBIDDEN,
        )


class UserSuspendedError(RoadbookException):
    def __init__(
        self,
        message: str = "Your account or organization has been suspended.",
        reason: str | None = None,
    ) -> None:
        self.reason = reason
        super().__init__(
            message=message,
            code="USER_SUSPENDED",
            status_code=status.HTTP_403_FORBIDDEN,
        )


class NotFoundError(RoadbookException):
    def __init__(self, message: str = "Resource not found.") -> None:
        super().__init__(
            message=message,
            code="NOT_FOUND",
            status_code=status.HTTP_404_NOT_FOUND,
        )


class ConflictError(RoadbookException):
    def __init__(self, message: str = "Resource conflict.") -> None:
        super().__init__(
            message=message,
            code="CONFLICT",
            status_code=status.HTTP_409_CONFLICT,
        )


class BadRequestError(RoadbookException):
    def __init__(self, message: str = "Invalid request.") -> None:
        super().__init__(
            message=message,
            code="BAD_REQUEST",
            status_code=status.HTTP_400_BAD_REQUEST,
        )


class ExternalServiceError(RoadbookException):
    def __init__(self, message: str = "External service unavailable.") -> None:
        super().__init__(
            message=message,
            code="EXTERNAL_SERVICE_ERROR",
            status_code=status.HTTP_502_BAD_GATEWAY,
        )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(RoadbookException)
    async def roadbook_exception_handler(_: Request, exc: RoadbookException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                }
            },
        )
