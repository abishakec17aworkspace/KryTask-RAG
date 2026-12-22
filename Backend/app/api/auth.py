
import uuid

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

        # STEP 2: Get Auth user information
        user_id = uuid.UUID(str(response.user.id))
        user_email = response.user.email

        if not user_email:
            raise HTTPException(
                status_code=400,
                detail="User email is unavailable"
            )

        # STEP 3: Check whether profile already exists
        existing_profile = (
            db.query(UserProfile)
            .filter(UserProfile.id == user_id)
            .first()
        )

        # STEP 4: Create profile if it does not exist
        if existing_profile is None:

            new_profile = UserProfile(
                id=user_id,
                email=user_email,
                full_name=None
            )

            db.add(new_profile)
            db.commit()
            db.refresh(new_profile)

        # STEP 5: Return signup response
        session = response.session

        return {
            "message": "Registration successful",
            "user": {
                "id": str(response.user.id),
                "email": response.user.email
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

        print("Signup database error:", error)

        raise HTTPException(
            status_code=500,
            detail=(
                "Your Auth account may have been created, "
                "but profile storage failed. Please check the database."
            )
        )

    except Exception as error:
        db.rollback()

        error_message = str(error)
        print("Signup error:", error_message)

        # Handle Supabase email rate limit
        if "email rate limit exceeded" in error_message.lower():

            raise HTTPException(
                status_code=429,
                detail=(
                    "Email rate limit exceeded. "
                    "Please wait before trying again."
                )
            )

        # Handle duplicate email
        if (
            "user already registered" in error_message.lower()
            or "already registered" in error_message.lower()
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
        print("Login error:", error)

        raise HTTPException(
            status_code=401,
            detail=(
                "Login failed. Check your credentials "
                "or email confirmation."
            )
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
        print("AUTHENTICATED USER ID:", current_user.id)

        user_id = uuid.UUID(str(current_user.id))

        profile = (
            db.query(UserProfile)
            .filter(UserProfile.id == user_id)
            .first()
        )

        if profile is None:
            print("PROFILE NOT FOUND FOR:", user_id)

            raise HTTPException(
                status_code=404,
                detail="User profile not found"
            )

        print("USER PROFILE RETRIEVED SUCCESSFULLY")

        return {
            "message": "Authenticated successfully",
            "user": {
                "id": str(profile.id),
                "email": profile.email,
                "full_name": profile.full_name,
                "created_at": profile.created_at,
                "updated_at": profile.updated_at
            }
        }

    except HTTPException:
        raise

    except Exception as error:
        import traceback

        print("PROFILE RETRIEVAL ERROR:")
        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve user profile"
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
        print("Refresh token error:", error)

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

        # Sign out the current session
        supabase.auth.sign_out()

        return {
            "message": "Logout successful"
        }

    except Exception as error:
        print("Logout error:", error)

        raise HTTPException(
            status_code=401,
            detail="Unable to logout. Invalid session."
        )
