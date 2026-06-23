import os
from pathlib import Path
from pydantic_settings import BaseSettings
from pydantic import Field

BASE_DIR = Path(__file__).resolve().parent.parent

class Settings(BaseSettings):
    PROJECT_NAME: str = "AskSphere Enterprise RAG"
    
    # Database
    DATABASE_URL: str = Field(
        default="postgresql://postgres:postgres@localhost:5432/asksphere",
        description="PostgreSQL Database Connection URL"
    )
    
    # Auth
    JWT_SECRET: str = Field(
        default="super-secret-jwt-signing-key-for-asksphere-enterprise-rag",
        description="Secret key for signing JWTs (used if Supabase JWT Secret is not used/verified locally)"
    )
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Supabase Auth Integration
    SUPABASE_URL: str = Field(default="", description="Supabase project URL")
    SUPABASE_JWT_SECRET: str = Field(default="", description="Supabase JWT secret for local validation")
    
    # AI Providers
    GEMINI_API_KEY: str = Field(default="", description="Google Gemini API Key")
    EMBEDDING_PROVIDER: str = Field(
        default="gemini", 
        description="Embedding provider: 'gemini' or 'local' (sentence-transformers)"
    )
    
    # Storage
    UPLOAD_DIR: Path = BASE_DIR / "uploads"
    VECTOR_STORE_DIR: Path = BASE_DIR / "vector_store"
    
    class Config:
        env_file = str(BASE_DIR / ".env")   # absolute path → works from any CWD
        env_file_encoding = "utf-8"
        extra = "ignore"

# Ensure directories exist
settings = Settings()
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.VECTOR_STORE_DIR.mkdir(parents=True, exist_ok=True)
