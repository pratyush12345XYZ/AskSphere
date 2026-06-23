from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Dict, Any
from datetime import datetime

# --- Auth Schemas ---
class UserSignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    company_name: str = Field(..., min_length=2)

class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]

class UserResponse(BaseModel):
    id: str
    email: str
    company_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True

class CompanyResponse(BaseModel):
    id: int
    name: str
    api_key: Optional[str]
    created_at: datetime
    
    class Config:
        from_attributes = True

# --- Document Schemas ---
class DocumentResponse(BaseModel):
    id: int
    filename: str
    file_type: str
    size_bytes: int
    status: str
    error_message: Optional[str] = None
    category: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True

class DocumentRenameRequest(BaseModel):
    filename: str = Field(..., min_length=1)

# --- Settings Schemas ---
class SettingsResponse(BaseModel):
    company_id: int
    chunk_size: int
    chunk_overlap: int
    top_k: int
    similarity_threshold: float
    gemini_temperature: float
    max_tokens: int
    updated_at: datetime
    
    class Config:
        from_attributes = True

class SettingsUpdateRequest(BaseModel):
    chunk_size: Optional[int] = Field(None, ge=200, le=1000)
    chunk_overlap: Optional[int] = Field(None, ge=0, le=200)
    top_k: Optional[int] = Field(None, ge=1, le=10)
    similarity_threshold: Optional[float] = Field(None, ge=0.0, le=1.0)
    gemini_temperature: Optional[float] = Field(None, ge=0.0, le=1.0)
    max_tokens: Optional[int] = Field(None, ge=256, le=4096)

# --- Chat Schemas ---
class ChatQueryRequest(BaseModel):
    query: str = Field(..., min_length=1)
    document_ids: Optional[List[int]] = None

class SourceResponse(BaseModel):
    filename: str
    page: Optional[int] = None
    similarity: float

class ChatResponse(BaseModel):
    answer: str
    sources: List[SourceResponse]

class ChatHistoryResponse(BaseModel):
    id: int
    query: str
    answer: str
    response_time_ms: int
    sources: Optional[List[Dict[str, Any]]] = None
    created_at: datetime

    class Config:
        from_attributes = True

# --- Dashboard Schemas ---
class DashboardStatsResponse(BaseModel):
    doc_count: int
    processing_count: int
    questions_asked: int
    questions_today: int
    avg_response_time_ms: float
    storage_used_bytes: int
    most_queried_docs: List[Dict[str, Any]]
