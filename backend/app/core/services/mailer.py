import asyncio
import smtplib
from email.message import EmailMessage

import httpx

from app.core.config.settings import get_settings


class MailDeliveryError(RuntimeError):
    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.status_code = status_code


def _send_via_smtp(
    *,
    host: str,
    port: int,
    username: str,
    password: str,
    sender_email: str,
    sender_name: str,
    recipient_email: str,
    subject: str,
    html_body: str,
    text_body: str,
) -> None:
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{sender_name} <{sender_email}>"
    msg["To"] = recipient_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    with smtplib.SMTP(host, port, timeout=15) as server:
        server.ehlo()
        if port != 25:
            server.starttls()
            server.ehlo()
        if username and password:
            server.login(username, password)
        server.send_message(msg)


async def send_transactional_email(
    *,
    recipient_email: str,
    subject: str,
    html_body: str,
    text_body: str,
) -> str:
    settings = get_settings()
    clean_to = recipient_email.strip()
    if "@" not in clean_to or "." not in clean_to.split("@")[-1]:
        raise MailDeliveryError("A valid recipient email address is required.", status_code=400)

    if settings.BREVO_API_KEY:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={
                    "api-key": settings.BREVO_API_KEY,
                    "accept": "application/json",
                    "content-type": "application/json",
                },
                json={
                    "sender": {
                        "name": settings.MAIL_FROM_NAME,
                        "email": settings.MAIL_FROM_ADDRESS,
                    },
                    "to": [{"email": clean_to}],
                    "subject": subject,
                    "htmlContent": html_body,
                    "textContent": text_body,
                },
            )
        if resp.status_code >= 400:
            raise MailDeliveryError(
                "Email provider rejected the message. Verify Brevo sender & API key.",
                status_code=502,
            )
        return "brevo"

    if settings.SMTP_HOST:
        try:
            await asyncio.to_thread(
                _send_via_smtp,
                host=settings.SMTP_HOST,
                port=settings.SMTP_PORT,
                username=settings.SMTP_USERNAME,
                password=settings.SMTP_PASSWORD,
                sender_email=settings.MAIL_FROM_ADDRESS,
                sender_name=settings.MAIL_FROM_NAME,
                recipient_email=clean_to,
                subject=subject,
                html_body=html_body,
                text_body=text_body,
            )
            return "smtp"
        except Exception as exc:
            raise MailDeliveryError(
                f"SMTP delivery failed: {exc}",
                status_code=502,
            ) from exc

    raise MailDeliveryError(
        "Email delivery is not configured yet. Set BREVO_API_KEY or SMTP_HOST in backend/.env.",
        status_code=503,
    )
