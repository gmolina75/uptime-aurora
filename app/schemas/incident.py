from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict

class IncidentBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(...)
    style: str = Field(default="warning")  # info, warning, danger, primary
    pin: bool = True
    status_page_id: Optional[int] = None

class IncidentCreate(IncidentBase):
    pass

class IncidentUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    style: Optional[str] = None
    pin: Optional[bool] = None
    status_page_id: Optional[int] = None

class IncidentResponse(IncidentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
