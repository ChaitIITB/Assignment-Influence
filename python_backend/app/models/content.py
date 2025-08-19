"""
Content model and schemas
Pydantic models for content data validation and serialization
"""

from pydantic import BaseModel, Field, validator
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum
from bson import ObjectId
from app.models.user import PyObjectId


# Enums
class ContentStatus(str, Enum):
    DRAFT = "draft"
    SCHEDULED = "scheduled"
    PUBLISHED = "published"
    FAILED = "failed"
    ARCHIVED = "archived"


class ContentType(str, Enum):
    POST = "post"
    ARTICLE = "article"
    IMAGE = "image"
    VIDEO = "video"
    POLL = "poll"


class AIModelUsed(str, Enum):
    GPT_4 = "gpt-4"
    GPT_35_TURBO = "gpt-3.5-turbo"
    CLAUDE_3_HAIKU = "claude-3-haiku"
    CLAUDE_3_SONNET = "claude-3-sonnet"


# Nested models
class ContentAnalytics(BaseModel):
    impressions: int = 0
    likes: int = 0
    comments: int = 0
    shares: int = 0
    clicks: int = 0
    engagement_rate: float = 0.0
    reach: int = 0
    last_updated: Optional[datetime] = None


class AIGenerationMetadata(BaseModel):
    model_used: AIModelUsed
    prompt: str
    tone: str
    length_target: int
    include_hashtags: bool = False
    include_emojis: bool = False
    generation_time: float  # Time taken to generate in seconds
    quality_score: Optional[float] = None


class MediaAttachment(BaseModel):
    type: str  # "image", "video", "document"
    url: str
    filename: str
    size: int  # Size in bytes
    mime_type: str
    alt_text: Optional[str] = None


class SchedulingOptions(BaseModel):
    scheduled_for: datetime
    timezone: str = "UTC"
    recurring: bool = False
    recurring_pattern: Optional[str] = None  # "daily", "weekly", "monthly"
    recurring_end_date: Optional[datetime] = None


# Base Content model
class ContentBase(BaseModel):
    title: Optional[str] = Field(None, max_length=200)
    text: str = Field(..., min_length=1, max_length=3000)
    content_type: ContentType = ContentType.POST
    hashtags: List[str] = []
    mentions: List[str] = []


# Content creation model
class ContentCreate(ContentBase):
    scheduled_for: Optional[datetime] = None
    media_attachments: List[MediaAttachment] = []
    ai_generated: bool = False
    ai_metadata: Optional[AIGenerationMetadata] = None


# Content update model
class ContentUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=200)
    text: Optional[str] = Field(None, min_length=1, max_length=3000)
    hashtags: Optional[List[str]] = None
    mentions: Optional[List[str]] = None
    scheduled_for: Optional[datetime] = None
    status: Optional[ContentStatus] = None
    media_attachments: Optional[List[MediaAttachment]] = None


# Content response model
class ContentResponse(ContentBase):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    user_id: PyObjectId
    status: ContentStatus = ContentStatus.DRAFT
    linkedin_post_id: Optional[str] = None
    scheduled_for: Optional[datetime] = None
    published_at: Optional[datetime] = None
    failed_at: Optional[datetime] = None
    failure_reason: Optional[str] = None
    media_attachments: List[MediaAttachment] = []
    analytics: Optional[ContentAnalytics] = None
    ai_generated: bool = False
    ai_metadata: Optional[AIGenerationMetadata] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}


# AI Generation models
class AIContentRequest(BaseModel):
    prompt: str = Field(..., min_length=10, max_length=500)
    model: AIModelUsed = AIModelUsed.GPT_4
    tone: str = "professional"
    length: int = Field(default=200, ge=50, le=3000)
    include_hashtags: bool = True
    include_emojis: bool = False
    industry: Optional[str] = None
    target_audience: Optional[str] = None


class AIContentResponse(BaseModel):
    content: str
    suggestions: List[str] = []
    metadata: AIGenerationMetadata
    quality_score: float


# Content scheduling models
class BulkScheduleRequest(BaseModel):
    content_ids: List[PyObjectId]
    scheduling_options: SchedulingOptions


class ScheduleContentRequest(BaseModel):
    content_id: PyObjectId
    scheduled_for: datetime
    timezone: str = "UTC"


# Content filtering and search
class ContentFilter(BaseModel):
    status: Optional[ContentStatus] = None
    content_type: Optional[ContentType] = None
    ai_generated: Optional[bool] = None
    created_after: Optional[datetime] = None
    created_before: Optional[datetime] = None
    scheduled_after: Optional[datetime] = None
    scheduled_before: Optional[datetime] = None
    published_after: Optional[datetime] = None
    published_before: Optional[datetime] = None


class ContentSearchResult(BaseModel):
    content: List[ContentResponse]
    total: int
    page: int
    per_page: int
    total_pages: int


# Publishing models
class PublishRequest(BaseModel):
    content_id: PyObjectId
    publish_now: bool = True
    scheduled_for: Optional[datetime] = None


class PublishResponse(BaseModel):
    content_id: PyObjectId
    linkedin_post_id: Optional[str] = None
    published_at: Optional[datetime] = None
    status: ContentStatus
    message: str


# Content analytics models
class ContentPerformanceMetrics(BaseModel):
    content_id: PyObjectId
    title: Optional[str] = None
    published_at: Optional[datetime] = None
    analytics: ContentAnalytics
    engagement_breakdown: Dict[str, Any] = {}
    audience_demographics: Dict[str, Any] = {}


class ContentAnalyticsRequest(BaseModel):
    content_ids: Optional[List[PyObjectId]] = None
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None
    content_type: Optional[ContentType] = None


# Draft management
class SaveDraftRequest(BaseModel):
    title: Optional[str] = None
    text: str
    hashtags: List[str] = []
    mentions: List[str] = []
    auto_save: bool = False


# Content templates
class ContentTemplate(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = Field(None, max_length=500)
    template_text: str = Field(..., min_length=1, max_length=3000)
    variables: List[str] = []  # Variables that can be replaced in template
    category: str = "general"
    is_public: bool = False
    created_by: PyObjectId
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}


class UseTemplateRequest(BaseModel):
    template_id: PyObjectId
    variables: Dict[str, str] = {}  # Variable replacements
