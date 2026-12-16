import logging

from fastapi import HTTPException, status
from twilio.base.exceptions import TwilioRestException
from twilio.rest import Client

from app.core.config import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)


class TwilioService:
    def __init__(self) -> None:
        self.enabled = bool(settings.twilio_account_sid and settings.twilio_auth_token and settings.twilio_phone_number)
        self.client = (
            Client(settings.twilio_account_sid, settings.twilio_auth_token)
            if self.enabled
            else None
        )

    def send_otp(self, phone_number: str, otp_code: str) -> None:
        message = f"Your MORA Care verification code is {otp_code}. Valid for {settings.otp_expire_minutes} minutes."
        self.send_message(phone_number=phone_number, message=message)

    def send_message(self, phone_number: str, message: str) -> None:
        if not self.enabled:
            logger.info("Twilio is not configured (missing SID, token, or FROM number). SMS for %s: %s", phone_number, message)
            return

        assert self.client is not None
        try:
            self.client.messages.create(
                body=message,
                from_=settings.twilio_phone_number,
                to=phone_number,
            )
        except TwilioRestException as exc:
            detail = exc.msg or str(exc)
            code = getattr(exc, "code", None)
            if code in (21211, 21614):
                detail = (
                    "Invalid destination number. Twilio trial accounts can only SMS verified recipient numbers — "
                    "add this number in Twilio Console → Phone Numbers → Verified Caller IDs."
                )
            elif code == 21608:
                detail = "This number is unverified for trial SMS. Verify the recipient in Twilio Console or upgrade the account."
            elif code == 20003:
                detail = "Twilio authentication failed. Check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in backend/.env."
            elif code == 21606:
                detail = "Invalid Twilio FROM number. Check TWILIO_PHONE_NUMBER matches your Twilio SMS-capable number."
            if settings.environment == "development":
                logger.warning("Twilio send failed in development; continuing without SMS. code=%s detail=%s", code, detail)
                return
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"SMS failed: {detail}") from exc
        except Exception as exc:
            if settings.environment == "development":
                logger.warning("Twilio send exception in development; continuing without SMS. error=%s", exc)
                return
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"SMS failed: {exc!s}",
            ) from exc

    def send_message_with_result(self, phone_number: str, message: str) -> tuple[bool, str | None]:
        """Non-raising SMS helper for alert workflows."""
        if not self.enabled:
            logger.warning("Twilio is not configured; cannot send SMS to %s", phone_number)
            return False, "Twilio is not configured"

        assert self.client is not None
        try:
            self.client.messages.create(
                body=message,
                from_=settings.twilio_phone_number,
                to=phone_number,
            )
            return True, None
        except TwilioRestException as exc:
            detail = exc.msg or str(exc)
            code = getattr(exc, "code", None)
            if code in (21211, 21614):
                detail = "Invalid destination number for Twilio SMS."
            elif code == 21608:
                detail = "Recipient number is not verified for this Twilio account."
            elif code == 20003:
                detail = "Twilio authentication failed."
            elif code == 21606:
                detail = "Twilio sender number is invalid."
            logger.warning("Twilio send_message_with_result failed. code=%s detail=%s", code, detail)
            return False, detail
        except Exception as exc:  # pragma: no cover
            logger.warning("Twilio send_message_with_result exception: %s", exc)
            return False, str(exc)
