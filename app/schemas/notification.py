from datetime import datetime
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field, ConfigDict

class NotificationBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    type: str = Field(...)  # webhook, discord, telegram, slack, smtp
    config: str = Field(...)  # JSON string
    is_default: bool = True
    active: bool = True

class NotificationCreate(NotificationBase):
    pass

class NotificationUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    config: Optional[str] = None
    is_default: Optional[bool] = None
    active: Optional[bool] = None

class NotificationResponse(NotificationBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: Optional[datetime] = None

class NotificationTestRequest(BaseModel):
    id: Optional[int] = None
    type: Optional[str] = None
    config: Optional[str] = None
