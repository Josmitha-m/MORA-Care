from sqlalchemy.orm import Session

from app.models.entities import Alert, PatientProfile, User
from app.models.enums import AlertType
from app.models.enums import UserRole
from app.services.alert_engine import AlertEngine


class SOSService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.engine = AlertEngine(db)

    def trigger(self, current_user: User, message: str) -> Alert:
        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        if not profile:
            raise ValueError("Patient profile not found")
        return self.engine.create_sos_alert(profile, message)

    def history(self, current_user: User) -> list[Alert]:
        if current_user.role == UserRole.admin:
            return (
                self.db.query(Alert)
                .filter(Alert.alert_type == AlertType.sos)
                .order_by(Alert.created_at.desc())
                .all()
            )
        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == current_user.id).first()
        if not profile:
            return []
        return (
            self.db.query(Alert)
            .filter(Alert.alert_type == AlertType.sos, Alert.patient_id == profile.id)
            .order_by(Alert.created_at.desc())
            .all()
        )
