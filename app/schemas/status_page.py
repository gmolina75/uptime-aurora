from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.incident import IncidentResponse

class StatusPageBase(BaseModel):
    slug: str = Field(..., min_length=1, max_length=80)
    title: str = Field(default="Status Page", max_length=150)
    description: Optional[str] = None
    icon: Optional[str] = None
    theme: str = Field(default="dark")  # dark, light, auto
    published: bool = True
    custom_css: Optional[str] = None
    show_tags: bool = False
    show_certificate: bool = True
    monitors_json: str = "[]"  # JSON list of monitor IDs

class StatusPageCreate(StatusPageBase):
    pass

class StatusPageUpdate(BaseModel):
    slug: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    theme: Optional[str] = None
    published: Optional[bool] = None
    custom_css: Optional[str] = None
    show_tags: Optional[bool] = None
    show_certificate: Optional[bool] = None
    monitors_json: Optional[str] = None

class StatusPageResponse(StatusPageBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class PublicStatusPageData(BaseModel):
    page: StatusPageResponse
    monitors: List[Dict[str, Any]]
    incidents: List[IncidentResponse]
    all_up: bool
    language: str = "es"
