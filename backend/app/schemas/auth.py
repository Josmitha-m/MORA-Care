import re
import uuid

from pydantic import AliasChoices, BaseModel, Field, field_validator, model_validator

PHONE_REGEX = r"^\+[1-9]\d{7,14}$"
ALLOWED_OTP_PURPOSES = frozenset({"login", "signup", "registration", "password_reset"})


def normalize_phone_e164(value: str) -> str:
    raw = (value or "").strip().replace(" ", "").replace("-", "")
    if not raw:
        raise ValueError("Phone number is required")
    if raw.startswith("+"):
        normalized = "+" + re.sub(r"\D", "", raw[1:])
    else:
        digits = re.sub(r"\D", "", raw)
        if len(digits) == 10 and digits[0] in "6789":
            normalized = "+91" + digits
        elif len(digits) == 11 and digits.startswith("0") and digits[1] in "6789":
            normalized = "+91" + digits[1:]
        elif len(digits) == 12 and digits.startswith("91") and digits[2] in "6789":
            normalized = "+" + digits
        elif len(digits) == 13 and digits.startswith("091") and digits[3] in "6789":
            normalized = "+91" + digits[3:]
        elif digits:
            normalized = "+" + digits
        else:
            raise ValueError("Phone number is required")
    if not re.fullmatch(PHONE_REGEX, normalized):
        raise ValueError("Enter a valid mobile number (e.g. 9043710638), or include country code with +.")
    return normalized


class SendOTPRequest(BaseModel):
    phone_number: str = Field(..., validation_alias=AliasChoices("phone_number", "phone"), examples=["+919999999999"])
    purpose: str = Field(default="login", description="login | signup | password_reset")

    @field_validator("phone_number")
    @classmethod
    def validate_phone_number(cls, value: str) -> str:
        return normalize_phone_e164(value)

    @field_validator("purpose")
    @classmethod
    def validate_purpose(cls, value: str) -> str:
        if value == "registration":
            return "signup"
        if value not in ALLOWED_OTP_PURPOSES:
            raise ValueError(f"purpose must be one of: {', '.join(sorted(ALLOWED_OTP_PURPOSES))}")
        return value


class VerifyOTPRequest(BaseModel):
    phone_number: str = Field(validation_alias=AliasChoices("phone_number", "phone"))
    otp: str = Field(min_length=4, max_length=10)
    purpose: str = Field(default="login", description="login | signup | password_reset")

    @field_validator("phone_number")
    @classmethod
    def validate_phone_number(cls, value: str) -> str:
        return normalize_phone_e164(value)

    @field_validator("purpose")
    @classmethod
    def validate_purpose(cls, value: str) -> str:
        if value == "registration":
            return "signup"
        if value not in ALLOWED_OTP_PURPOSES:
            raise ValueError(f"purpose must be one of: {', '.join(sorted(ALLOWED_OTP_PURPOSES))}")
        return value


class SignupVerifyResponse(BaseModel):
    verification_token: str
    token_type: str = "signup_verify"


class SignupRequest(BaseModel):
    verification_token: str
    full_name: str = Field(min_length=2, max_length=150)
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)
    role: str

    @field_validator("role")
    @classmethod
    def normalize_role(cls, value: str) -> str:
        allowed = {"patient", "doctor", "postpartum", "admin", "phc"}
        v = value.lower().strip()
        if v not in allowed:
            raise ValueError(f"role must be one of: {', '.join(sorted(allowed))}")
        return v

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class LoginRequest(BaseModel):
    phone_number: str = Field(validation_alias=AliasChoices("phone_number", "phone"))
    password: str = Field(min_length=1, max_length=128)
    role: str | None = None

    @field_validator("phone_number")
    @classmethod
    def validate_phone_number(cls, value: str) -> str:
        return normalize_phone_e164(value)

    @field_validator("role")
    @classmethod
    def normalize_role(cls, value: str | None) -> str | None:
        if value is None:
            return None
        allowed = {"patient", "doctor", "postpartum", "admin", "phc"}
        v = value.lower().strip()
        if v not in allowed:
            raise ValueError(f"role must be one of: {', '.join(sorted(allowed))}")
        return v


class ForgotPasswordRequest(BaseModel):
    phone_number: str = Field(validation_alias=AliasChoices("phone_number", "phone"))

    @field_validator("phone_number")
    @classmethod
    def validate_phone_number(cls, value: str) -> str:
        return normalize_phone_e164(value)


class ResetPasswordRequest(BaseModel):
    phone_number: str = Field(validation_alias=AliasChoices("phone_number", "phone"))
    otp: str = Field(min_length=4, max_length=10)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)

    @field_validator("phone_number")
    @classmethod
    def validate_phone_number(cls, value: str) -> str:
        return normalize_phone_e164(value)

    @model_validator(mode="after")
    def passwords_match(self):
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: str


class AuthUserInfo(BaseModel):
    id: uuid.UUID
    full_name: str
    role: str
    unique_id: str | None = None
    is_new_user: bool


class VerifyOTPResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: AuthUserInfo


class RefreshTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class MeResponse(BaseModel):
    id: uuid.UUID
    full_name: str
    phone_number: str
    email: str | None = None
    role: str
    unique_id: str | None = None
    is_active: bool
    is_verified: bool
    created_at: str | None = None
