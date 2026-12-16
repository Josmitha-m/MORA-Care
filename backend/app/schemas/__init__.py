from app.schemas.alert import AlertCreate, AlertRead, AlertUpdate
from app.schemas.alert import AlertEscalateRequest, AlertResolveRequest
from app.schemas.admin import (
    AdminCreateDoctorRequest,
    DoctorDashboardSummaryResponse,
    DoctorStatusUpdateRequest,
    SummaryResponse,
)
from app.schemas.analytics import AdminDashboardAnalyticsResponse, RegionalStat
from app.schemas.auth import (
    AuthUserInfo,
    LogoutRequest,
    MeResponse,
    RefreshTokenRequest,
    RefreshTokenResponse,
    SendOTPRequest,
    VerifyOTPRequest,
    VerifyOTPResponse,
)
from app.schemas.appointment import AppointmentCreate, AppointmentRead, AppointmentUpdate
from app.schemas.device import DeviceCreate, DeviceRead, DeviceUpdate
from app.schemas.device import (
    DeviceAssignRequest,
    DeviceDataIngestionRequest,
    DeviceHeartbeatRequest,
    DeviceRegisterRequest,
    DeviceStatusUpdateRequest,
    DeviceUnassignRequest,
)
from app.schemas.doctor import DoctorProfileCreate, DoctorProfileRead, DoctorProfileUpdate
from app.schemas.doctor import (
    AssignPatientRequest,
    CreateDoctorNoteRequest,
    CreatePrescriptionRequest,
    DoctorCompleteProfileRequest,
)
from app.schemas.patient import PatientProfileCreate, PatientProfileRead, PatientProfileUpdate
from app.schemas.patient import PatientCompleteProfileRequest, PatientProfileResponse
from app.schemas.patient import PatientMeUpdateRequest
from app.schemas.monitoring import PatientMonitoringResponse, TrendPoint
from app.schemas.notification import NotificationRead
from app.schemas.report import (
    DoctorSummaryReportResponse,
    GenericReportResponse,
    HospitalReportResponse,
    PatientWeeklyReportResponse,
)
from app.schemas.postpartum import PostpartumProfileCreate, PostpartumProfileRead, PostpartumProfileUpdate
from app.schemas.user import UserCreate, UserRead, UserUpdate
