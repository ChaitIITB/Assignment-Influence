"""
User model and schemas
Pydantic models for user data validation and serialization
"""

from pydantic import BaseModel, EmailStr, Field, validator
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum
from bson import ObjectId


class PyObjectId(ObjectId):
    """Custom ObjectId type for Pydantic"""
    
    @classmethod
    def __get_validators__(cls):
        yield cls.validate
    
    @classmethod
    def validate(cls, v):
        if not ObjectId.is_valid(v):
            raise ValueError("Invalid ObjectId")
        return ObjectId(v)
    
    @classmethod
    def __modify_schema__(cls, field_schema):
        field_schema.update(type="string")


# Enums
class PostingFrequency(str, Enum):
    DAILY = "daily"
    WEEKLY = "weekly"
    BI_WEEKLY = "bi-weekly"
    MONTHLY = "monthly"


class ContentTone(str, Enum):
    PROFESSIONAL = "professional"
    CASUAL = "casual"
    THOUGHT_LEADERSHIP = "thought-leadership"
    EDUCATIONAL = "educational"
    PROMOTIONAL = "promotional"


class AIModel(str, Enum):
    GPT_4 = "gpt-4"
    GPT_35_TURBO = "gpt-3.5-turbo"
    CLAUDE_3 = "claude-3"


class SubscriptionPlan(str, Enum):
    FREE = "free"
    BASIC = "basic"
    PREMIUM = "premium"
    ENTERPRISE = "enterprise"


class DayOfWeek(str, Enum):
    MONDAY = "monday"
    TUESDAY = "tuesday"
    WEDNESDAY = "wednesday"
    THURSDAY = "thursday"
    FRIDAY = "friday"
    SATURDAY = "saturday"
    SUNDAY = "sunday"


# Nested models
class BestPostingTime(BaseModel):
    day: DayOfWeek
    time: str = Field(..., regex=r"^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$")  # HH:MM format


class TargetAudience(BaseModel):
    industries: List[str] = []
    job_titles: List[str] = []
    company_sizes: List[str] = []
    locations: List[str] = []


class LinkedInProfile(BaseModel):
    profile_id: Optional[str] = None
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    token_expiry: Optional[datetime] = None
    profile_url: Optional[str] = None
    profile_picture: Optional[str] = None
    headline: Optional[str] = None
    summary: Optional[str] = None
    connections: Optional[int] = None
    followers: Optional[int] = None


class UserPreferences(BaseModel):
    content_types: List[str] = ["post", "article"]
    posting_frequency: PostingFrequency = PostingFrequency.WEEKLY
    best_posting_times: List[BestPostingTime] = []
    target_audience: TargetAudience = TargetAudience()
    content_tone: ContentTone = ContentTone.PROFESSIONAL
    ai_model: AIModel = AIModel.GPT_4


class Subscription(BaseModel):
    plan: SubscriptionPlan = SubscriptionPlan.FREE
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    is_active: bool = True


class UserAnalytics(BaseModel):
    total_posts: int = 0
    total_impressions: int = 0
    total_engagements: int = 0
    average_engagement_rate: float = 0.0
    last_analytics_update: Optional[datetime] = None


# Base User model
class UserBase(BaseModel):
    email: EmailStr
    first_name: str = Field(..., min_length=1, max_length=50)
    last_name: str = Field(..., min_length=1, max_length=50)
    company: Optional[str] = Field(None, max_length=100)
    industry: Optional[str] = Field(None, max_length=100)
    job_title: Optional[str] = Field(None, max_length=100)


# User creation model
class UserCreate(UserBase):
    password: str = Field(..., min_length=6, max_length=100)
    
    @validator('password')
    def validate_password(cls, v):
        if len(v) < 6:
            raise ValueError('Password must be at least 6 characters long')
        return v


# User update model
class UserUpdate(BaseModel):
    first_name: Optional[str] = Field(None, min_length=1, max_length=50)
    last_name: Optional[str] = Field(None, min_length=1, max_length=50)
    company: Optional[str] = Field(None, max_length=100)
    industry: Optional[str] = Field(None, max_length=100)
    job_title: Optional[str] = Field(None, max_length=100)
    preferences: Optional[UserPreferences] = None


# User response model
class UserResponse(UserBase):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    linkedin_profile: Optional[LinkedInProfile] = None
    preferences: UserPreferences = UserPreferences()
    subscription: Subscription = Subscription()
    analytics: UserAnalytics = UserAnalytics()
    is_active: bool = True
    last_login: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}


# User in database model
class UserInDB(UserResponse):
    hashed_password: str


# Login models
class UserLogin(BaseModel):
    email: EmailStr
    password: str


class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    email: Optional[str] = None


# Password models
class PasswordReset(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str = Field(..., min_length=6, max_length=100)


# User profile update models
class LinkedInConnect(BaseModel):
    code: str
    state: Optional[str] = None


class PreferencesUpdate(BaseModel):
    preferences: UserPreferences


# Search and filter models
class UserFilter(BaseModel):
    industry: Optional[str] = None
    company: Optional[str] = None
    subscription_plan: Optional[SubscriptionPlan] = None
    is_active: Optional[bool] = None
    created_after: Optional[datetime] = None
    created_before: Optional[datetime] = None


class UserSearchResult(BaseModel):
    users: List[UserResponse]
    total: int
    page: int
    per_page: int
    total_pages: int
