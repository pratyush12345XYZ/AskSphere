import os
import sys
from pathlib import Path

# Add backend directory to path
sys.path.append(str(Path(__file__).resolve().parent.parent.parent))

from sqlalchemy.orm import Session
from backend.database.db import SessionLocal, Base, engine
from backend.models import Company, User, Document, DocumentChunk, Settings, ChatMessage
from backend.utils.security import get_password_hash, verify_password
from backend.rag.chunker import DocumentChunker
from backend.rag.embedder import DocumentEmbedder
from backend.rag.retriever import FaissRetriever
from backend.rag.generator import RagGenerator

def test_database_and_models():
    print("--- 1. Testing Database Connection & Schema ---")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Create clean test records
        # Clean existing test org if present
        existing_org = db.query(Company).filter(Company.name == "Test Org").first()
        if existing_org:
            db.delete(existing_org)
            db.commit()
            print("Cleaned existing Test Org.")

        # Create Company
        company = Company(name="Test Org", api_key="sk_live_testkey12345")
        db.add(company)
        db.commit()
        db.refresh(company)
        print(f"Created Company: {company.name} (ID: {company.id}, API Key: {company.api_key})")
        assert company.id is not None
        assert company.api_key == "sk_live_testkey12345"

        # Create User
        user = User(
            id="test-user-id-uuid-123",
            email="admin@testorg.com",
            hashed_password=get_password_hash("securepass123"),
            company_id=company.id
        )
        db.add(user)
        
        # Create default Settings
        settings_obj = Settings(
            company_id=company.id,
            chunk_size=500,
            chunk_overlap=50,
            top_k=3,
            similarity_threshold=0.3,
            gemini_temperature=0.7,
            max_tokens=512
        )
        db.add(settings_obj)
        db.commit()
        print(f"Created User: {user.email} and Default Settings.")
        
        # Verify passwords
        assert verify_password("securepass123", user.hashed_password)
        print("Password hashing verification: PASSED")

        # 2. Test Chunker
        print("\n--- 2. Testing Sentence-Aware Chunker ---")
        mock_text = (
            "AskSphere is an enterprise knowledge base. It uses vector embeddings to retrieve relevant details. "
            "This is a separate sentence that should not be truncated. We want to test the sliding window overlap. "
            "Another sentence goes here. Let's make sure it splitting properly based on periods. "
            "This final sentence concludes the mock text."
        )
        
        # Create a mock text file
        mock_file_path = Path("mock_doc.txt")
        with open(mock_file_path, "w", encoding="utf-8") as f:
            f.write(mock_text)
            
        chunks = DocumentChunker.chunk_document(mock_file_path, "txt", chunk_size=150, chunk_overlap=30)
        print(f"Created {len(chunks)} chunks from mock text.")
        assert len(chunks) > 0
        for c in chunks:
            print(f"  Chunk {c['chunk_index']} (Pg {c['page']}): \"{c['text']}\"")
            
        # 3. Test Embedder
        print("\n--- 3. Testing Embedding Generation (with Mock/Gemini) ---")
        texts = [c["text"] for c in chunks]
        embeddings = DocumentEmbedder.get_embeddings(texts)
        assert len(embeddings) == len(texts)
        print(f"Generated {len(embeddings)} embeddings successfully. Dimension: {len(embeddings[0])}")

        # 4. Test FAISS Vector Indexing & Retriever
        print("\n--- 4. Testing Multi-Tenant FAISS Indexing & Search ---")
        # Save mock documents metadata to DB
        doc = Document(
            company_id=company.id,
            filename="mock_doc.txt",
            file_path=str(mock_file_path.absolute()),
            file_type="txt",
            size_bytes=mock_file_path.stat().st_size,
            status="Indexing"
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)
        
        db_chunks = []
        for i, c in enumerate(chunks):
            db_chunk = DocumentChunk(
                document_id=doc.id,
                company_id=company.id,
                chunk_index=c["chunk_index"],
                page_number=c["page"],
                text=c["text"],
                embedding_id=0
            )
            db.add(db_chunk)
            db_chunks.append(db_chunk)
        db.commit()
        
        # Sync embedding IDs
        for chunk in db_chunks:
            chunk.embedding_id = chunk.id
        db.commit()
        
        # Add to FAISS index
        ids = [chunk.id for chunk in db_chunks]
        dim = len(embeddings[0])
        FaissRetriever.add_vectors(
            company_id=company.id,
            vectors=embeddings,
            ids=ids,
            dimension=dim
        )
        print("Vectors added to FAISS index successfully.")
        
        # Search FAISS
        query = "What is AskSphere?"
        query_vector = DocumentEmbedder.get_embedding(query, is_query=True)
        search_results = FaissRetriever.search_vectors(
            company_id=company.id,
            query_vector=query_vector,
            top_k=2,
            dimension=dim
        )
        print(f"FAISS search returned {len(search_results)} matched vectors.")
        assert len(search_results) > 0
        
        # 5. Testing RAG Generator Grounding
        print("\n--- 5. Testing RAG Answer Completions ---")
        retrieved_chunks_with_scores = []
        for res_id, score in search_results:
            chunk = db.query(DocumentChunk).filter(DocumentChunk.id == res_id).first()
            if chunk:
                retrieved_chunks_with_scores.append((chunk, score))
                
        answer, sources = RagGenerator.generate_answer(
            query=query,
            retrieved_chunks=retrieved_chunks_with_scores,
            company_settings=settings_obj
        )
        print(f"Generated Grounded Answer:\n{answer}\n")
        print(f"Sources cited: {sources}")
        assert len(answer) > 0

        # Clean up files
        if mock_file_path.exists():
            mock_file_path.unlink()
        
        # Clean FAISS files
        index_path = FaissRetriever.get_index_path(company.id)
        if index_path.exists():
            index_path.unlink()
            
        print("\n--- ALL BACKEND TEST PHASES: PASSED ---")

    finally:
        db.close()

if __name__ == "__main__":
    test_database_and_models()
