from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.database import get_db
from app.models.user import User
from app.schemas.auth import SetupCheckResponse, UserCreate, UserLogin, UserResponse, TokenResponse, LanguageUpdate, PasswordChange
from app.core.security import verify_password, get_password_hash, create_access_token
from app.core.dependencies import get_current_user
from app.config import settings
from app.services.audit import log_action

router = APIRouter(prefix="/api/auth", tags=["auth"])

def _client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else None

@router.get("/setup-check", response_model=SetupCheckResponse)
async def check_setup_needed(db: AsyncSession = Depends(get_db)):
    """Check if the system requires initial admin setup."""
    count = await db.scalar(select(func.count(User.id)))
    return {
        "need_setup": (count == 0),
        "app_version": settings.app_version
    }

@router.post("/setup", response_model=TokenResponse)
async def setup_initial_admin(user_in: UserCreate, request: Request, db: AsyncSession = Depends(get_db)):
    """Create initial administrator user during setup wizard."""
    count = await db.scalar(select(func.count(User.id)))
    if count > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admin user already configured. Setup is complete."
        )

    user = User(
        username=user_in.username.strip(),
        password_hash=get_password_hash(user_in.password),
        is_active=True,
        is_admin=True
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    await log_action(user.username, "initial_setup", ip=_client_ip(request))

    token = create_access_token({"sub": user.username, "user_id": user.id})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
        "app_version": settings.app_version
    }

@router.post("/login", response_model=TokenResponse)
async def login(credentials: UserLogin, request: Request, db: AsyncSession = Depends(get_db)):
    """Authenticate with username and password."""
    result = await db.execute(select(User).where(User.username == credentials.username.strip()))
    user = result.scalar_one_or_none()

    if not user or not verify_password(credentials.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled"
        )

    token = create_access_token({"sub": user.username, "user_id": user.id})
    await log_action(user.username, "login", ip=_client_ip(request))
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
        "app_version": settings.app_version
    }

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    """Get current logged in user."""
    return current_user

@router.post("/language", response_model=UserResponse)
async def update_language(
    payload: LanguageUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Set the UI language for the current user (es | en)."""
    lang = payload.language.strip().lower()
    if lang not in ("es", "en"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Supported languages: es, en"
        )
    current_user.language = lang
    await db.commit()
    await db.refresh(current_user)
    return current_user

@router.post("/change-password", response_model=UserResponse)
async def change_password(
    payload: PasswordChange,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Change the current user's password after verifying the current one."""
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect"
        )
    current_user.password_hash = get_password_hash(payload.new_password)
    await db.commit()
    await db.refresh(current_user)
    await log_action(current_user.username, "change_password")
    return current_user
