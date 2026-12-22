
import uuid
import traceback

from fastapi import APIRouter, HTTPException, status, Depends
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.core.security import get_current_user
from app.core.supabase import get_supabase_client
from app.core.database import get_db

from app.model import UserProfile

from app.schemas.auth import (
    SignupRequest,
    SignupResponse,
    LoginRequest,
    LoginResponse,
    RefreshRequest,
    RefreshResponse,
    LogoutRequest,
    LogoutResponse,
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


# =====================================================
# DATABASE ERROR LOGGER
# =====================================================

def log_database_error(location: str, error: Exception):
    print("\n========== DATABASE ERROR ==========")
    print("LOCATION:", location)
    print("ERROR TYPE:", type(error).__name__)
    print("ERROR MESSAGE:", str(error))
    traceback.print_exc()
    print("====================================\n")


# =====================================================
# SIGNUP API
# =====================================================

@router.post(
    "/signup",
    response_model=SignupResponse,
    status_code=status.HTTP_201_CREATED
)
def signup(
    data: SignupRequest,
    db: Session = Depends(get_db)
):
    try:
        supabase = get_supabase_client()

        # STEP 1: Create user in Supabase Authentication
        response = supabase.auth.sign_up({
            "email": data.email,
            "password": data.password
        })

        if response.user is None:
            raise HTTPException(
                status_code=400,
                detail="Signup failed"
            )

        # STEP 2: Get Supabase user information
        user_id = uuid.UUID(str(response.user.id))
        user_email = response.user.email

        if not user_email:
            raise HTTPException(
                status_code=400,
                detail="User email is unavailable"
            )

        # STEP 3: Check existing profile
        existing_profile = (
            db.query(UserProfile)
            .filter(UserProfile.id == user_id)
            .first()
        )

        # STEP 4: Create profile if missing
        if existing_profile is None:

            new_profile = UserProfile(
                id=user_id,
                email=user_email,
                full_name=None
            )

            db.add(new_profile)
            db.commit()
            db.refresh(new_profile)

        session = response.session

        return {
            "message": "Registration successful",
            "user": {
                "id": str(response.user.id),
                "email": user_email
            },
            "requires_email_confirmation": session is None,
            "access_token": (
                session.access_token if session else None
            ),
            "refresh_token": (
                session.refresh_token if session else None
            )
        }

    except HTTPException:
        db.rollback()
        raise

    except SQLAlchemyError as error:
        db.rollback()

        log_database_error("SIGNUP", error)

        raise HTTPException(
            status_code=500,
            detail="User account may have been created, but profile storage failed."
        )

    except Exception as error:
        db.rollback()

        error_message = str(error).lower()

        print("SIGNUP ERROR:", repr(error))
        traceback.print_exc()

        if "email rate limit exceeded" in error_message:
            raise HTTPException(
                status_code=429,
                detail="Email rate limit exceeded. Please wait before trying again."
            )

        if (
            "user already registered" in error_message
            or "already registered" in error_message
        ):
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists."
            )

        raise HTTPException(
            status_code=400,
            detail="Signup failed. Please check your details and try again."
        )


# =====================================================
# LOGIN API
# =====================================================

@router.post(
    "/login",
    response_model=LoginResponse
)
def login(data: LoginRequest):

    try:
        supabase = get_supabase_client()

        response = supabase.auth.sign_in_with_password({
            "email": data.email,
            "password": data.password
        })

        if response.user is None or response.session is None:
            raise HTTPException(
                status_code=401,
                detail="Invalid login credentials"
            )

        return {
            "message": "Login successful",
            "user": {
                "id": str(response.user.id),
                "email": response.user.email
            },
            "access_token": response.session.access_token,
            "refresh_token": response.session.refresh_token
        }

    except HTTPException:
        raise

    except Exception as error:
        print("LOGIN ERROR:", repr(error))
        traceback.print_exc()

        raise HTTPException(
            status_code=401,
            detail="Login failed. Check your credentials or email confirmation."
        )


# =====================================================
# CURRENT USER API
# =====================================================

@router.get("/me")
def get_my_profile(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):

    try:
        print("\n========== AUTH PROFILE ==========")

        # STEP 1: Get authenticated Supabase user
        user_id = uuid.UUID(str(current_user.id))
        user_email = current_user.email

        print("AUTHENTICATED USER ID:", user_id)
        print("AUTHENTICATED USER EMAIL:", user_email)

        if not user_email:
            raise HTTPException(
                status_code=400,
                detail="Authenticated user email is unavailable."
            )

        # STEP 2: Find existing profile
        profile = (
            db.query(UserProfile)
            .filter(UserProfile.id == user_id)
            .first()
        )

        # STEP 3: Create profile if missing
        if profile is None:

            print("PROFILE NOT FOUND. CREATING PROFILE...")

            profile = UserProfile(
                id=user_id,
                email=user_email,
                full_name=None
            )

            db.add(profile)
            db.commit()
            db.refresh(profile)

            print("PROFILE CREATED SUCCESSFULLY")

        else:
            print("EXISTING PROFILE FOUND")

        # STEP 4: Return profile
        result = {
            "message": "Authenticated successfully",
            "user": {
                "id": str(profile.id),
                "email": profile.email,
                "full_name": profile.full_name,
                "created_at": profile.created_at,
                "updated_at": profile.updated_at
            }
        }

        print("AUTHENTICATION SUCCESSFUL")
        print("=================================\n")

        return result

    except HTTPException:
        db.rollback()
        raise

    except SQLAlchemyError as error:
        db.rollback()

        log_database_error("AUTH /ME PROFILE RETRIEVAL", error)

        raise HTTPException(
            status_code=500,
            detail="Database error while retrieving user profile."
        )

    except Exception as error:
        db.rollback()

        print("\n========== PROFILE RETRIEVAL ERROR ==========")
        print("ERROR TYPE:", type(error).__name__)
        print("ERROR MESSAGE:", str(error))
        traceback.print_exc()
        print("=============================================\n")

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve user profile."
        )


# =====================================================
# REFRESH TOKEN API
# =====================================================

@router.post(
    "/refresh",
    response_model=RefreshResponse
)
def refresh_access_token(data: RefreshRequest):

    try:
        supabase = get_supabase_client()

        response = supabase.auth.refresh_session(
            data.refresh_token
        )

        if response.session is None:
            raise HTTPException(
                status_code=401,
                detail="Invalid or expired refresh token"
            )

        return {
            "message": "Token refreshed successfully",
            "access_token": response.session.access_token,
            "refresh_token": response.session.refresh_token
        }

    except HTTPException:
        raise

    except Exception as error:
        print("REFRESH TOKEN ERROR:", repr(error))
        traceback.print_exc()

        raise HTTPException(
            status_code=401,
            detail="Unable to refresh session"
        )


# =====================================================
# LOGOUT API
# =====================================================

@router.post(
    "/logout",
    response_model=LogoutResponse
)
def logout(data: LogoutRequest):

    try:
        supabase = get_supabase_client()

        # Set the current user's session
        supabase.auth.set_session(
            data.access_token,
            data.refresh_token
        )

        # Sign out from Supabase
        supabase.auth.sign_out()

        return {
            "message": "Logout successful"
        }

    except Exception as error:
        print("LOGOUT ERROR:", repr(error))
        traceback.print_exc()

        raise HTTPException(
            status_code=401,
            detail="Unable to logout. Invalid session."
        )
