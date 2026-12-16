from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.device_reading import DeviceReading
from app.models.entities import Appointment, DoctorPatientAssignment, PatientProfile, User
from app.models.enums import UserRole
from app.models.patient_care import (
    ActivityLog,
    AlertLog,
    ConnectedDevice,
    DietSuggestion,
    EmergencyContact,
    HealthReport,
    HydrationLog,
    PatientHealthProfile,
    Reminder,
)
from app.services.notification_service import NotificationService
from app.services.sms_service import SMSService


class PatientCareService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def _patient_profile(self, user: User) -> PatientProfile:
        profile = self.db.query(PatientProfile).filter(PatientProfile.user_id == user.id).first()
        if not profile:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient profile not found")
        return profile

    def _health_profile(self, user: User) -> PatientHealthProfile:
        profile = self.db.query(PatientHealthProfile).filter(PatientHealthProfile.patient_user_id == user.id).first()
        if not profile:
            profile = PatientHealthProfile(patient_user_id=user.id, pregnancy_week=0)
            self.db.add(profile)
            self.db.commit()
            self.db.refresh(profile)
        return profile

    def upsert_health_profile(self, user: User, pregnancy_week: int | None, due_date: date | None) -> dict:
        hp = self._health_profile(user)
        if pregnancy_week is not None:
            hp.pregnancy_week = pregnancy_week
        if due_date is not None:
            hp.due_date = due_date
        self.db.commit()
        self.db.refresh(hp)
        return {"pregnancy_week": hp.pregnancy_week, "due_date": hp.due_date}

    def get_pregnancy_details(self, user: User) -> dict:
        hp = self._health_profile(user)
        due_date = hp.expected_due_date or hp.due_date
        if not due_date and hp.lmp_date:
            due_date = hp.lmp_date + timedelta(days=280)
        pregnancy_week = "--"
        due_in_days = "--"
        if due_date:
            total_days = 280
            elapsed_days = total_days - max((due_date - date.today()).days, 0)
            calc_week = max(0, min(total_days, elapsed_days)) // 7
            pregnancy_week = calc_week if calc_week > 0 else "--"
            remaining = max((due_date - date.today()).days, 0)
            due_in_days = remaining if remaining > 0 else "--"
        return {
            "expected_due_date": due_date.isoformat() if due_date else None,
            "lmp_date": hp.lmp_date.isoformat() if hp.lmp_date else None,
            "pregnancy_week": pregnancy_week,
            "due_in_days": due_in_days,
        }

    def update_pregnancy_details(self, user: User, expected_due_date: date | None, lmp_date: date | None) -> dict:
        hp = self._health_profile(user)
        hp.expected_due_date = expected_due_date
        hp.lmp_date = lmp_date
        if expected_due_date:
            hp.due_date = expected_due_date
        elif lmp_date:
            hp.due_date = lmp_date + timedelta(days=280)
        else:
            hp.due_date = None
        self.db.commit()
        return self.get_pregnancy_details(user)

    def connect_device(self, user: User, payload: dict) -> dict:
        device = self.db.query(ConnectedDevice).filter(ConnectedDevice.patient_user_id == user.id).first()
        if not device:
            device = ConnectedDevice(patient_user_id=user.id, device_id=payload["device_id"], device_name=payload["device_name"])
            self.db.add(device)
        device.connected_status = True
        device.device_id = payload["device_id"]
        device.device_name = payload["device_name"]
        device.mode = payload.get("mode")
        device.battery = payload.get("battery", 100)
        device.firmware_version = payload.get("firmware_version")
        device.last_sync = datetime.now(tz=timezone.utc)
        self.db.commit()
        return {"message": "Belt connected successfully"}

    def disconnect_device(self, user: User) -> dict:
        device = self.db.query(ConnectedDevice).filter(ConnectedDevice.patient_user_id == user.id).first()
        if device:
            device.connected_status = False
            self.db.commit()
        return {"message": "Belt disconnected"}

    def reminders(self, user: User) -> list[Reminder]:
        return (
            self.db.query(Reminder)
            .filter(Reminder.patient_user_id == user.id)
            .order_by(Reminder.time_of_day.asc())
            .all()
        )

    def add_reminder(self, user: User, payload: dict) -> Reminder:
        item = Reminder(patient_user_id=user.id, **payload)
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def toggle_reminder(self, user: User, reminder_id, completed: bool) -> dict:
        item = self.db.get(Reminder, reminder_id)
        if not item or item.patient_user_id != user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found")
        item.is_completed = completed
        self.db.commit()
        return {"message": "Reminder updated"}

    def add_hydration(self, user: User, amount_ml: int) -> None:
        self.db.add(HydrationLog(patient_user_id=user.id, amount_ml=amount_ml))
        self.db.commit()

    def add_activity(self, user: User, steps: int | None, exercise_minutes: int | None) -> None:
        self.db.add(ActivityLog(patient_user_id=user.id, steps=steps, exercise_minutes=exercise_minutes))
        self.db.commit()

    def get_dashboard(self, user: User) -> dict:
        pp = self._patient_profile(user)
        hp = self._health_profile(user)
        device = self.db.query(ConnectedDevice).filter(ConnectedDevice.patient_user_id == user.id).first()
        latest = (
            self.db.query(DeviceReading)
            .filter(DeviceReading.patient_id == pp.id)
            .order_by(DeviceReading.recorded_at.desc())
            .first()
        )
        nearest_appt = (
            self.db.query(Appointment)
            .filter(Appointment.patient_id == pp.id, Appointment.scheduled_at >= datetime.now(tz=timezone.utc))
            .order_by(Appointment.scheduled_at.asc())
            .first()
        )
        pregnancy = self.get_pregnancy_details(user)

        today = date.today()
        start = datetime.combine(today, datetime.min.time()).replace(tzinfo=timezone.utc)
        end = datetime.combine(today, datetime.max.time()).replace(tzinfo=timezone.utc)
        water_goal = hp.water_goal_ml or 2500
        water_consumed = (
            self.db.query(func.coalesce(func.sum(HydrationLog.amount_ml), 0))
            .filter(HydrationLog.patient_user_id == user.id, HydrationLog.logged_at >= start, HydrationLog.logged_at <= end)
            .scalar()
            or 0
        )
        reminder_total = self.db.query(func.count(Reminder.id)).filter(Reminder.patient_user_id == user.id).scalar() or 0
        reminder_done = (
            self.db.query(func.count(Reminder.id))
            .filter(Reminder.patient_user_id == user.id, Reminder.is_completed.is_(True))
            .scalar()
            or 0
        )
        activity = (
            self.db.query(ActivityLog)
            .filter(ActivityLog.patient_user_id == user.id, ActivityLog.logged_at >= start, ActivityLog.logged_at <= end)
            .order_by(ActivityLog.logged_at.desc())
            .first()
        )
        latest_steps = activity.steps if activity and activity.steps is not None else 0
        latest_exercise = activity.exercise_minutes if activity and activity.exercise_minutes is not None else 0
        activity_score = min(int((latest_steps / max(hp.steps_goal, 1)) * 100), 100) if hp.steps_goal else 0

        today_status = "Device Offline"
        if device and device.connected_status and latest:
            hr = latest.heart_rate
            spo2 = latest.spo2
            temp = latest.temperature
            if spo2 < 92 or hr > 125 or temp >= 38.5:
                today_status = "Alert"
            elif spo2 < 95 or hr > 110 or temp >= 37.8:
                today_status = "Watch"
            else:
                today_status = "Safe"

        return {
            "pregnancy_week": 0 if pregnancy["pregnancy_week"] == "--" else pregnancy["pregnancy_week"],
            "due_in_days": 0 if pregnancy["due_in_days"] == "--" else pregnancy["due_in_days"],
            "today_status": today_status,
            "next_appointment": nearest_appt.scheduled_at if nearest_appt else None,
            "belt": {
                "connected": bool(device and device.connected_status),
                "device_name": device.device_name if device else None,
                "battery": device.battery if device else None,
                "last_sync": device.last_sync if device else None,
                "signal": "strong" if device and device.connected_status else "none",
            },
            "latest_vitals": {
                "heart_rate": latest.heart_rate if latest else None,
                "spo2": latest.spo2 if latest else None,
                "temperature": latest.temperature if latest else None,
                "bp": f"{latest.systolic_bp}/{latest.diastolic_bp}" if latest and latest.systolic_bp and latest.diastolic_bp else None,
            },
            "hydration": {"goal_ml": water_goal, "consumed_ml": water_consumed, "percent": min(int((water_consumed / water_goal) * 100), 100) if water_goal else 0},
            "medication_adherence": {
                "completed": reminder_done,
                "total": reminder_total,
                "percent": min(int((reminder_done / reminder_total) * 100), 100) if reminder_total else 0,
            },
            "activity": {"steps": latest_steps, "exercise_minutes": latest_exercise, "percent": activity_score},
            "needs_onboarding_popup": (hp.expected_due_date or hp.due_date) is None,
        }

    def get_next_appointment(self, user: User) -> dict:
        pp = self._patient_profile(user)
        now_utc = datetime.now(tz=timezone.utc)
        nearest_appt = (
            self.db.query(Appointment, User)
            .join(User, Appointment.doctor_id == User.id)
            .filter(Appointment.patient_id == pp.id, Appointment.scheduled_at >= now_utc)
            .order_by(Appointment.scheduled_at.asc())
            .first()
        )
        if not nearest_appt:
            return {"success": True, "appointment": None}

        appointment, doctor_user = nearest_appt
        return {
            "success": True,
            "appointment": {
                "date": appointment.scheduled_at.date().isoformat(),
                "time": appointment.scheduled_at.strftime("%I:%M %p"),
                "scheduled_at": appointment.scheduled_at.isoformat(),
                "notes": appointment.notes,
                "doctorName": doctor_user.full_name,
            },
        }

    def monitoring(self, user: User, days: int) -> dict:
        pp = self._patient_profile(user)
        device = self.db.query(ConnectedDevice).filter(ConnectedDevice.patient_user_id == user.id).first()
        if not device or not device.connected_status:
            return {"connected": False, "series": []}
        since = datetime.now(tz=timezone.utc) - timedelta(days=days)
        rows = (
            self.db.query(DeviceReading)
            .filter(DeviceReading.patient_id == pp.id, DeviceReading.recorded_at >= since)
            .order_by(DeviceReading.recorded_at.asc())
            .all()
        )
        return {
            "connected": True,
            "series": [
                {
                    "time": row.recorded_at.isoformat(),
                    "heart_rate": row.heart_rate,
                    "spo2": row.spo2,
                    "temperature": row.temperature,
                    "systolic_bp": row.systolic_bp,
                    "diastolic_bp": row.diastolic_bp,
                }
                for row in rows
            ],
        }

    def diet_suggestions(self, user: User) -> list[DietSuggestion]:
        return (
            self.db.query(DietSuggestion)
            .filter(DietSuggestion.patient_user_id == user.id)
            .order_by(DietSuggestion.created_at.desc())
            .all()
        )

    def upsert_emergency_contact(self, user: User, name: str, phone_number: str) -> dict:
        contact = self.db.query(EmergencyContact).filter(EmergencyContact.patient_user_id == user.id).first()
        if not contact:
            contact = EmergencyContact(patient_user_id=user.id, name=name, phone_number=phone_number)
            self.db.add(contact)
        else:
            contact.name = name
            contact.phone_number = phone_number
        self.db.commit()
        return {"message": "Emergency contact saved"}

    def get_emergency_contact(self, user: User) -> dict | None:
        contact = self.db.query(EmergencyContact).filter(EmergencyContact.patient_user_id == user.id).first()
        if not contact:
            return None
        return {"name": contact.name, "phone_number": contact.phone_number}

    def trigger_sos(self, user: User, trigger_type: str, message: str) -> dict:
        pp = self._patient_profile(user)
        contact = self.db.query(EmergencyContact).filter(EmergencyContact.patient_user_id == user.id).first()
        if not contact:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Emergency contact not set")

        doctor_ids: set = set()
        if pp.assigned_doctor_id:
            doctor_ids.add(pp.assigned_doctor_id)
        linked_doctor_ids = (
            self.db.query(DoctorPatientAssignment.doctor_id)
            .filter(DoctorPatientAssignment.patient_id == pp.id)
            .all()
        )
        for row in linked_doctor_ids:
            doctor_ids.add(row[0])
        doctors = self.db.query(User).filter(User.id.in_(doctor_ids) if doctor_ids else False).all()

        now = datetime.now(tz=timezone.utc)
        alert_log = AlertLog(
            patient_user_id=user.id,
            doctor_user_id=next(iter(doctor_ids), None),
            trigger_type=trigger_type,
            level="critical",
            message=message,
            sms_sent=False,
            doctor_notified=False,
        )
        self.db.add(alert_log)
        notifier = NotificationService(self.db)
        for doctor_user in doctors:
            notifier.create_in_app(
                user_id=doctor_user.id,
                alert_id=None,
                title="Emergency SOS",
                message=f"Patient {user.full_name} triggered emergency SOS at {now.strftime('%I:%M %p')}.",
                notification_type="sos",
            )
        alert_log.doctor_notified = len(doctors) > 0

        sms_service = SMSService()
        sms_body = (
            "🚨 MORA CARE SOS ALERT\n\n"
            f"Patient: {user.full_name}\n"
            "Patient needs immediate help.\n\n"
            f"Time: {now.strftime('%Y-%m-%d %I:%M %p')}"
        )
        sent = False
        error = None
        try:
            sent, error = sms_service.send_sms(contact.phone_number, sms_body)
        except Exception as exc:
            sent = False
            error = str(exc)
        alert_log.sms_sent = sent
        if sent:
            notifier.send_sms(contact.phone_number, None, "MORA Care SOS", sms_body)

        self.db.commit()
        return {
            "success": True,
            "message": "SOS triggered",
            "sms_sent": bool(alert_log.sms_sent),
            "sms_failed": not bool(alert_log.sms_sent),
            "doctor_notified": bool(alert_log.doctor_notified),
            "sms_error": error if not sent else None,
            "alert_id": str(alert_log.id),
        }

    def alert_history(self, user: User) -> list[AlertLog]:
        return (
            self.db.query(AlertLog)
            .filter(AlertLog.patient_user_id == user.id)
            .order_by(AlertLog.created_at.desc())
            .limit(200)
            .all()
        )

    def clear_alert_history(self, user: User) -> dict:
        (
            self.db.query(AlertLog)
            .filter(AlertLog.patient_user_id == user.id)
            .delete(synchronize_session=False)
        )
        self.db.commit()
        return {"message": "Alert history cleared"}

    def complete_health_report(self, user: User) -> dict:
        pp = self._patient_profile(user)
        dashboard = self.get_dashboard(user)
        reminders = self.reminders(user)
        diets = self.diet_suggestions(user)
        alerts = (
            self.db.query(AlertLog).filter(AlertLog.patient_user_id == user.id).order_by(AlertLog.created_at.desc()).limit(20).all()
        )
        doctor_notes = []
        from app.models.doctor_note import DoctorNote
        notes_rows = self.db.query(DoctorNote).filter(DoctorNote.patient_id == pp.id).order_by(DoctorNote.created_at.desc()).limit(20).all()
        doctor_notes = [{"note": n.note, "created_at": n.created_at.isoformat()} for n in notes_rows]

        payload = {
            "patient_name": user.full_name,
            "patient_id": user.unique_id,
            "pregnancy_week": dashboard["pregnancy_week"],
            "due_in_days": dashboard["due_in_days"],
            "device_status": dashboard["belt"],
            "vitals_summary": dashboard["latest_vitals"],
            "alerts_history": [{"level": a.level, "message": a.message, "time": a.created_at.isoformat()} for a in alerts],
            "medication_adherence": dashboard["medication_adherence"],
            "activity": dashboard["activity"],
            "appointments": dashboard["next_appointment"].isoformat() if dashboard["next_appointment"] else None,
            "doctor_notes": doctor_notes,
            "diet_suggestions": [{"diet_text": d.diet_text, "meal_plan": d.meal_plan, "restrictions": d.restrictions} for d in diets],
            "reminders": [{"medicine_name": r.medicine_name, "time": str(r.time_of_day), "completed": r.is_completed} for r in reminders],
        }
        report = HealthReport(patient_user_id=user.id, summary_json=payload)
        self.db.add(report)
        self.db.commit()
        self.db.refresh(report)
        return {"report_id": str(report.id), "summary": payload}

