from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict

class SetupCheckResponse(BaseModel):
    need_setup: bool
    app_version: str

class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6, max_length=100)

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    is_active: bool
    is_admin: bool
    language: str = "es"
    timezone: str = "UTC"
    created_at: Optional[datetime] = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
    app_version: str

class LanguageUpdate(BaseModel):
    language: str = Field(..., min_length=2, max_length=2)

class TimezoneUpdate(BaseModel):
    timezone: str = Field(..., min_length=1, max_length=64)

class PasswordChange(BaseModel):
    current_password: str = Field(..., min_length=6, max_length=100)
    new_password: str = Field(..., min_length=6, max_length=100)

class AdminUserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6, max_length=100)
    is_admin: bool = False
    is_active: bool = True

class AdminUserUpdate(BaseModel):
    password: Optional[str] = Field(None, min_length=6, max_length=100)
    is_admin: Optional[bool] = None
    is_active: Optional[bool] = None
