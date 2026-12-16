import uuid
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.alert_event import AlertEvent
from app.models.notification import Notification
from app.services.twilio_service import TwilioService


class NotificationService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.twilio = TwilioService()

    def create_in_app(
        self,
        user_id: uuid.UUID | None,
        alert_id: uuid.UUID | None,
        title: str,
        message: str,
        notification_type: str = "in_app",
    ) -> Notification:
        notification = Notification(
            user_id=user_id,
            alert_id=alert_id,
            type=notification_type,
            title=title,
            message=message,
            is_sent=True,
            sent_at=datetime.now(tz=timezone.utc),
        )
        self.db.add(notification)
        self.db.flush()
        return notification

    def send_sms(self, phone_number: str, alert_id: uuid.UUID | None, title: str, message: str) -> Notification:
        self.twilio.send_message(phone_number=phone_number, message=message)
        notification = Notification(
            user_id=None,
            alert_id=alert_id,
            type="sms",
            title=title,
            message=message,
            is_sent=True,
            sent_at=datetime.now(tz=timezone.utc),
        )
        self.db.add(notification)
        self.db.flush()
        return notification

    def log_event(self, alert_id: uuid.UUID, action: str, performed_by: uuid.UUID | None = None) -> AlertEvent:
        event = AlertEvent(alert_id=alert_id, action=action, performed_by=performed_by)
        self.db.add(event)
        self.db.flush()
        return event
