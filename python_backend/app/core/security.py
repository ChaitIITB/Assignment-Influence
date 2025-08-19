"""
Security utilities for authentication and authorization
JWT token handling, password hashing, etc.
"""

from datetime import datetime, timedelta
from typing import Optional, Union
from passlib.context import CryptContext
from jose import JWTError, jwt
from fastapi import HTTPException, status
from app.core.config import settings

# Password hashing context
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class SecurityUtils:
    """Security utility functions"""
    
    @staticmethod
    def verify_password(plain_password: str, hashed_password: str) -> bool:
        """Verify a plaintext password against its hash"""
        return pwd_context.verify(plain_password, hashed_password)
    
    @staticmethod
    def get_password_hash(password: str) -> str:
        """Generate password hash"""
        return pwd_context.hash(password)
    
    @staticmethod
    def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
        """Create JWT access token"""
        to_encode = data.copy()
        
        if expires_delta:
            expire = datetime.utcnow() + expires_delta
        else:
            expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        
        to_encode.update({"exp": expire, "type": "access"})
        encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
        return encoded_jwt
    
    @staticmethod
    def create_refresh_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
        """Create JWT refresh token"""
        to_encode = data.copy()
        
        if expires_delta:
            expire = datetime.utcnow() + expires_delta
        else:
            expire = datetime.utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        
        to_encode.update({"exp": expire, "type": "refresh"})
        encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
        return encoded_jwt
    
    @staticmethod
    def verify_token(token: str, token_type: str = "access") -> dict:
        """Verify and decode JWT token"""
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            
            # Check token type
            if payload.get("type") != token_type:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid token type",
                    headers={"WWW-Authenticate": "Bearer"},
                )
            
            # Check expiration
            exp = payload.get("exp")
            if exp is None or datetime.fromtimestamp(exp) < datetime.utcnow():
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Token expired",
                    headers={"WWW-Authenticate": "Bearer"},
                )
            
            return payload
            
        except JWTError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Could not validate credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )
    
    @staticmethod
    def create_reset_token(email: str) -> str:
        """Create password reset token"""
        expire = datetime.utcnow() + timedelta(hours=1)  # Reset token expires in 1 hour
        to_encode = {"email": email, "exp": expire, "type": "reset"}
        encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
        return encoded_jwt
    
    @staticmethod
    def verify_reset_token(token: str) -> str:
        """Verify password reset token and return email"""
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            
            # Check token type
            if payload.get("type") != "reset":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid reset token"
                )
            
            email = payload.get("email")
            if email is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid reset token"
                )
            
            return email
            
        except JWTError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired reset token"
            )


# OAuth2 utilities for LinkedIn
class LinkedInOAuth:
    """LinkedIn OAuth2 utilities"""
    
    BASE_URL = "https://www.linkedin.com/oauth/v2"
    API_BASE_URL = "https://api.linkedin.com/v2"
    
    @staticmethod
    def get_authorization_url(state: Optional[str] = None) -> str:
        """Generate LinkedIn authorization URL"""
        if not settings.LINKEDIN_CLIENT_ID:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="LinkedIn OAuth not configured"
            )
        
        scope = "r_liteprofile r_emailaddress w_member_social"
        
        params = {
            "response_type": "code",
            "client_id": settings.LINKEDIN_CLIENT_ID,
            "redirect_uri": settings.LINKEDIN_REDIRECT_URI,
            "scope": scope
        }
        
        if state:
            params["state"] = state
        
        query_string = "&".join([f"{k}={v}" for k, v in params.items()])
        return f"{LinkedInOAuth.BASE_URL}/authorization?{query_string}"
    
    @staticmethod
    async def exchange_code_for_token(code: str) -> dict:
        """Exchange authorization code for access token"""
        import httpx
        
        if not settings.LINKEDIN_CLIENT_ID or not settings.LINKEDIN_CLIENT_SECRET:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="LinkedIn OAuth not configured"
            )
        
        data = {
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": settings.LINKEDIN_REDIRECT_URI,
            "client_id": settings.LINKEDIN_CLIENT_ID,
            "client_secret": settings.LINKEDIN_CLIENT_SECRET
        }
        
        headers = {"Content-Type": "application/x-www-form-urlencoded"}
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{LinkedInOAuth.BASE_URL}/accessToken",
                data=data,
                headers=headers
            )
            
            if response.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Failed to exchange code for token"
                )
            
            return response.json()
    
    @staticmethod
    async def get_user_profile(access_token: str) -> dict:
        """Get LinkedIn user profile"""
        import httpx
        
        headers = {"Authorization": f"Bearer {access_token}"}
        
        async with httpx.AsyncClient() as client:
            # Get basic profile
            profile_response = await client.get(
                f"{LinkedInOAuth.API_BASE_URL}/people/~",
                headers=headers
            )
            
            if profile_response.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Failed to get LinkedIn profile"
                )
            
            # Get email
            email_response = await client.get(
                f"{LinkedInOAuth.API_BASE_URL}/emailAddress?q=members&projection=(elements*(handle~))",
                headers=headers
            )
            
            profile_data = profile_response.json()
            
            if email_response.status_code == 200:
                email_data = email_response.json()
                email = email_data.get("elements", [{}])[0].get("handle~", {}).get("emailAddress")
                profile_data["email"] = email
            
            return profile_data


# API Key validation
class APIKeyValidator:
    """Validate API keys for external services"""
    
    @staticmethod
    async def validate_openai_key(api_key: str) -> bool:
        """Validate OpenAI API key"""
        try:
            import openai
            openai.api_key = api_key
            
            # Try to list models to validate key
            response = await openai.Model.alist()
            return True
            
        except Exception:
            return False
    
    @staticmethod
    async def validate_anthropic_key(api_key: str) -> bool:
        """Validate Anthropic API key"""
        try:
            import anthropic
            client = anthropic.Anthropic(api_key=api_key)
            
            # Try to make a simple request to validate key
            # This is a placeholder - actual validation would depend on Anthropic's API
            return True
            
        except Exception:
            return False


# Rate limiting utilities
class RateLimitUtils:
    """Rate limiting utilities"""
    
    @staticmethod
    def generate_rate_limit_key(identifier: str, endpoint: str) -> str:
        """Generate rate limit cache key"""
        return f"rate_limit:{identifier}:{endpoint}"
    
    @staticmethod
    def calculate_reset_time(window_seconds: int) -> datetime:
        """Calculate when rate limit resets"""
        return datetime.utcnow() + timedelta(seconds=window_seconds)
