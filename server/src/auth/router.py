from datetime import timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import EmailStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth.models import User, UserCreate, UserModel, UserUpdate
from ..config import settings
from ..database import get_session
from .dependencies import get_current_user
from .models import AvailabilityResponse, LoginCredentials, Token, UserPrivate
from .security import create_access_token, get_password_hash, verify_password

router = APIRouter(
    prefix="/auth",
    tags=["authentication"],
    responses={401: {"description": "Unauthorized"}},
)
    
async def check_username_exists(username: str, db: AsyncSession) -> bool:
    query = select(UserModel).where(UserModel.username == username)
    result = await db.execute(query)
    existing_user = result.scalars().first()
    return existing_user is not None

async def check_email_exists(email: str, db: AsyncSession) -> bool:
    query = select(UserModel).where(UserModel.email == email)
    result = await db.execute(query)
    existing_email = result.scalars().first()
    return existing_email is not None

async def authenticate_user(username: str, password: str, db: AsyncSession) -> UserModel | None:
    query = select(UserModel).where(UserModel.username == username)
    result = await db.execute(query)
    user = result.scalars().first()
    if not user or not verify_password(password, str(user.password_hash)):
        return None
    return user

async def create_token_for_user(user: UserModel) -> Token:
    access_token_expires = timedelta(minutes=30)
    access_token = create_access_token(
        data={"sub": user.username, "id": str(user.id)},
        expires_delta=access_token_expires,
    )
    return Token(access_token=access_token)

def user_model_to_dict(user: UserModel) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "firstname": user.firstname,
        "lastname": user.lastname,
        "profile_picture": user.profile_picture,
        "bio": user.bio,
        "youtube_url": user.youtube_url,
        "country": user.country,
        "created_at": user.created_at,
        "updated_at": user.updated_at,
    }

async def create_user_from_registration(user_data: UserCreate, db: AsyncSession) -> UserModel:
    hashed_password = get_password_hash(user_data.password)
    db_user = UserModel(
        username=user_data.username,
        email=user_data.email,
        firstname=user_data.firstname,
        lastname=user_data.lastname,
        password_hash=hashed_password,
        profile_picture=user_data.profile_picture,
        bio=user_data.bio,
        country=user_data.country,
    )
    db.add(db_user)
    await db.commit()
    await db.refresh(db_user)
    return db_user

def raise_auth_error(is_oauth=False):
    headers = {"WWW-Authenticate": "Bearer"} if is_oauth else {}
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Incorrect username or password",
        headers=headers,
    )

async def validate_registration_data(user_data: UserCreate, db: AsyncSession):
    if await check_username_exists(user_data.username, db):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered",
        )
    if await check_email_exists(user_data.email, db):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

@router.get("/check-username", response_model=AvailabilityResponse)
async def check_username_availability(
    username: str,
    db: AsyncSession = Depends(get_session),
) -> AvailabilityResponse:
    is_taken = await check_username_exists(username, db)
    return AvailabilityResponse(available=not is_taken)

@router.get("/check-email", response_model=AvailabilityResponse)
async def check_email_availability(
    email: EmailStr,
    db: AsyncSession = Depends(get_session),
) -> AvailabilityResponse:
    is_taken = await check_email_exists(email, db)
    return AvailabilityResponse(available=not is_taken)

@router.post("/token", response_model=Token)
async def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_session),
) -> Token:
    user = await authenticate_user(form_data.username, form_data.password, db)
    if not user:
        raise_auth_error(is_oauth=True)
    return await create_token_for_user(user)


@router.post("/login", response_model=Token)
async def login(
    credentials: LoginCredentials,
    db: AsyncSession = Depends(get_session),
) -> Token:
    user = await authenticate_user(credentials.username, credentials.password, db)
    if not user:
        raise_auth_error()
    return await create_token_for_user(user)


@router.post("/register", response_model=User, status_code=status.HTTP_201_CREATED)
async def register_user(
    user_data: UserCreate,
    db: AsyncSession = Depends(get_session),
) -> User:
    await validate_registration_data(user_data, db)
    db_user = await create_user_from_registration(user_data, db)
    return User.model_validate(user_model_to_dict(db_user))


@router.get("/me", response_model=User)
async def read_users_me(
    current_user: UserModel = Depends(get_current_user),
) -> User:
    return User.model_validate(user_model_to_dict(current_user))


@router.get("/users/{user_id}", response_model=UserPrivate)
async def get_user_profile(
    user_id: UUID,
    db: AsyncSession = Depends(get_session),
) -> UserPrivate:
    result = await db.execute(select(UserModel).where(UserModel.id == user_id))
    user = result.scalars().first()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    return UserPrivate.model_validate(user_model_to_dict(user))

@router.get("/users", response_model=list[UserPrivate])
async def get_users(
    db: AsyncSession = Depends(get_session),
) -> list[UserPrivate]:
    result = await db.execute(select(UserModel))
    users = result.scalars().all()
    return [UserPrivate.model_validate(user_model_to_dict(user)) for user in users]

@router.patch("/me", response_model=User)
async def update_user_profile(
    profile_data: UserUpdate,
    current_user: UserModel = Depends(get_current_user),
    db: AsyncSession = Depends(get_session),
) -> User:
    print(f"Updating profile for user: {current_user.username}")
    
    # Handle password change if new_password is provided
    if profile_data.new_password is not None:
        # Verify current password is provided
        if profile_data.current_password is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="current_password is required to change password"
            )
        
        # Verify current password is correct
        if not verify_password(profile_data.current_password, str(current_user.password_hash)):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Current password is incorrect"
            )
        
        # Update password
        setattr(current_user, "password_hash", get_password_hash(profile_data.new_password))
    
    # Update profile fields (exclude password fields)
    for field, value in profile_data.model_dump(exclude_unset=True, exclude={"new_password", "current_password"}).items():
        setattr(current_user, field, value)
    
    await db.commit()
    await db.refresh(current_user)
    return User.model_validate(user_model_to_dict(current_user))
