from app.services.twilio_service import TwilioService


class SMSService:
    def __init__(self) -> None:
        self.twilio = TwilioService()

    def send_sms(self, to: str, body: str) -> tuple[bool, str | None]:
        return self.twilio.send_message_with_result(phone_number=to, message=body)
