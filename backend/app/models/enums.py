import enum


class UserRole(str, enum.Enum):
    patient = "patient"
    doctor = "doctor"
    postpartum = "postpartum"
    admin = "admin"
    phc = "phc"


class DeviceStatus(str, enum.Enum):
    active = "active"
    assigned = "assigned"
    maintenance = "maintenance"
    faulty = "faulty"
    offline = "offline"


class AlertType(str, enum.Enum):
    high_bp = "high_bp"
    low_oxygen = "low_oxygen"
    fever = "fever"
    abnormal_hr = "abnormal_hr"
    low_movement = "low_movement"
    postpartum_risk = "postpartum_risk"
    device_offline = "device_offline"
    low_battery = "low_battery"
    sos = "sos"


class AlertSeverity(str, enum.Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class ReportType(str, enum.Enum):
    weekly = "weekly"
    pregnancy = "pregnancy"
    recovery = "recovery"
    doctor_summary = "doctor_summary"
    hospital = "hospital"
