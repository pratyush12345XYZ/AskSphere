from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text, JSON, BigInteger
from sqlalchemy.orm import relationship
from datetime import datetime
from backend.database.db import Base

class Company(Base):
    __tablename__ = "companies"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    api_key = Column(String, unique=True, index=True, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    users = relationship("User", back_populates="company", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="company", cascade="all, delete-orphan")
    chat_messages = relationship("ChatMessage", back_populates="company", cascade="all, delete-orphan")
    settings = relationship("Settings", back_populates="company", uselist=False, cascade="all, delete-orphan")

class User(Base):
    __tablename__ = "users"
    
    id = Column(String, primary_key=True, index=True)  # Can be UUID from Supabase or custom string
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=True)  # Used for local auth fallback
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    company = relationship("Company", back_populates="users")
    chat_messages = relationship("ChatMessage", back_populates="user")

class Document(Base):
    __tablename__ = "documents"
    
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String, nullable=False)
    file_path = Column(String, nullable=False)
    file_type = Column(String, nullable=False)  # pdf, docx, txt, md
    size_bytes = Column(BigInteger, nullable=False)
    status = Column(String, default="Processing")  # Processing, Indexing, Ready, Failed
    error_message = Column(Text, nullable=True)
    category = Column(String, default="company", nullable=True)  # legal, company
    created_at = Column(DateTime, default=datetime.utcnow)
    
    company = relationship("Company", back_populates="documents")
    chunks = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")

class DocumentChunk(Base):
    __tablename__ = "document_chunks"
    
    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    chunk_index = Column(Integer, nullable=False)
    page_number = Column(Integer, nullable=True)
    text = Column(Text, nullable=False)
    embedding_id = Column(Integer, nullable=False)  # Maps to the index row in the FAISS index
    
    document = relationship("Document", back_populates="chunks")

class ChatMessage(Base):
    __tablename__ = "chat_messages"
    
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(String, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)  # Null if widget chat
    query = Column(Text, nullable=False)
    answer = Column(Text, nullable=False)
    response_time_ms = Column(Integer, nullable=False)
    sources = Column(JSON, nullable=True)  # List of dicts: [{"filename": "doc.pdf", "page": 1, "similarity": 0.85}]
    created_at = Column(DateTime, default=datetime.utcnow)
    
    company = relationship("Company", back_populates="chat_messages")
    user = relationship("User", back_populates="chat_messages")

class Settings(Base):
    __tablename__ = "settings"
    
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), primary_key=True)
    chunk_size = Column(Integer, default=500)
    chunk_overlap = Column(Integer, default=50)
    top_k = Column(Integer, default=5)
    similarity_threshold = Column(Float, default=0.0)
    gemini_temperature = Column(Float, default=0.7)
    max_tokens = Column(Integer, default=1024)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    company = relationship("Company", back_populates="settings")
