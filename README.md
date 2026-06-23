# AskSphere - Enterprise RAG Platform

AskSphere is a production-quality, multi-tenant Retrieval-Augmented Generation (RAG) SaaS platform designed for organizational knowledge bases. With AskSphere, organizations can securely ingest internal document corpora—such as HR handbooks, SOP manuals, and engineering guidelines—and allow employees to query them via a grounded conversational interface. The platform ensures strict tenant data isolation, computes comprehensive search metrics, provides programmatically accessible developer API keys, and hosts copy-pasteable chat widget embeds.

The stack utilizes a high-performance FastAPI backend connected to PostgreSQL for relational settings and transaction logs, and local company-specific FAISS vector stores for sub-millisecond similarity lookups. The frontend is built as a highly optimized React SPA scaffolded with Vite and Tailwind CSS v4, delivering a restrained, premium theme that adheres to strict 4px spacing grids, typography, and motion curves reminiscent of Vercel and Linear.

---

## System Architecture

```mermaid
graph TD
    subgraph Client Application
        UI[React SPA / Tailwind v4]
        Widget[JS Embeddable Chat Widget]
    end

    subgraph Backend FastAPI
        API[FastAPI Gateway]
        Ingest[Asynchronous Document Worker]
        Retrieval[RAG Search Engine]
    end

    subgraph Relational Database
        DB[(PostgreSQL / SQLite fallback)]
    end

    subgraph Vector Database
        FAISS[FAISS Vector Indexes - Isolated per Company]
    end

    subgraph LLM Provider
        Gemini[Google Gemini API]
    end

    UI -->|Bearer JWT Token| API
    Widget -->|X-API-Key| API
    API --> DB
    API -->|Bg Task| Ingest
    
    Ingest -->|sentence-aware chunking| Ingest
    Ingest -->|Gemini text-embedding-004| Gemini
    Ingest -->|write index| FAISS
    Ingest -->|write chunk metadata| DB
    
    API --> Retrieval
    Retrieval -->|query embedding| Gemini
    Retrieval -->|cosine similarity flat search| FAISS
    Retrieval -->|filter by threshold| Retrieval
    Retrieval -->|pull metadata chunks| DB
    Retrieval -->|strict grounding prompt| Gemini
    Retrieval -->|returns answer + citations| API
```

---

## Prerequisites

- **Python**: 3.10 or 3.11
- **Node.js**: 18.x or above (with npm 10.x+)
- **PostgreSQL**: (Optional) Supabase connection or local instance. The backend automatically falls back to SQLite (`./asksphere.db`) if a PostgreSQL server is unavailable on boot.
- **Gemini API Key**: A valid Google AI Studio key (`GEMINI_API_KEY`) is required for AI chat generation and embeddings.

---

## Local Setup

### 1. Clone & Initialize Workspace
Navigate to the root directory `AskSphere/`.

### 2. Backend Installation
```bash
# Move to backend workspace
cd backend

# Create virtual environment if not already created
python -m venv .venv

# Activate virtual environment
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Configure Backend Environment
Create a `.env` file in the `backend/` folder:
```env
GEMINI_API_KEY=your_gemini_api_key_here
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/asksphere
EMBEDDING_PROVIDER=gemini
```

### 4. Run Backend Server
```bash
# Run server (with reload on port 8000)
python main.py
```
The API Swagger documentation will be available at `http://localhost:8000/docs`.

### 5. Frontend Installation
In a new terminal window:
```bash
# Move to frontend workspace
cd frontend

# Install packages
npm install

# Run the local development server
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Environment Variables

| Name | Description | Required | Default |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Google AI Studio Key for Chat and Embeddings | Yes | `""` |
| `DATABASE_URL` | PostgreSQL connection string | No | `postgresql://postgres:postgres@localhost:5432/asksphere` (Falls back to local SQLite on connection failure) |
| `EMBEDDING_PROVIDER` | Vectorizer model: `gemini` (text-embedding-004) or `local` (sentence-transformers) | No | `gemini` |
| `JWT_SECRET` | Secret key used to sign session tokens | No | `super-secret-jwt-signing-key...` |

---

## API Documentation

### Authentication
- `POST /auth/signup` - Register a new organization and administrator.
  - Body: `{"email": "...", "password": "...", "company_name": "..."}`
- `POST /auth/login` - Authenticate admin credentials and retrieve JWT.
  - Body: `{"email": "...", "password": "..."}`
- `POST /auth/logout` - Invalidate session.

### Documents Management (Multi-Tenant)
- `GET /documents` - Returns file metadata list.
- `POST /documents/upload` - Upload PDF, DOCX, TXT, or MD files (Multipart form). Launches background indexing.
- `PATCH /documents/{id}` - Renames document title.
- `DELETE /documents/{id}` - Removes document chunks, files from disk, and vectors from FAISS.

### Chat Completions
- `POST /chat` - Grounded RAG completions.
  - Body: `{"query": "...", "document_ids": [1, 2]}`
- `GET /chat/history` - Returns chat logs.
- `DELETE /chat/history` - Clears logs.

### Public Chat Widget & Keys
- `POST /chat/public/chat` - Widget-facing completions. Authenticates via `X-API-Key` header.
- `GET /settings/api-key` - Retrieves current workspace API key.
- `POST /settings/api-key/regenerate` - Regenerates workspace API key.
- `POST /settings/api-key/revoke` - Revokes API key.

---

## How to Extend the Platform

### Adding a New AI Provider (e.g., OpenAI)
1. Add necessary SDKs to `backend/requirements.txt`.
2. Update `backend/utils/config.py` to add API key settings (e.g. `OPENAI_API_KEY`).
3. Modify `backend/rag/generator.py` to add an OpenAI client:
   ```python
   # Inside RagGenerator
   if provider == "openai":
       # Call openai.chat.completions.create(...)
   ```

### Swapping the Vector Database (e.g., pgvector)
1. Since we utilize PostgreSQL as our database, `pgvector` can be enabled directly.
2. In `backend/rag/retriever.py`, replace `FaissRetriever` methods:
   - Instead of writing `index.faiss` files, store chunk embeddings directly as vector columns in the `document_chunks` table:
     ```python
     # SQLAlchemy vector column
     # Column(Vector(384))
     ```
   - Execute similarity queries using SQL queries with `<=>` (cosine distance) operators.

---

## Deployment (Docker + Docker Compose)

Create a `docker-compose.yml` in the root:
```yaml
version: '3.8'

services:
  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: asksphere
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql://postgres:password@db:5432/asksphere
      - GEMINI_API_KEY=${GEMINI_API_KEY}
    depends_on:
      - db
    volumes:
      - ./backend/uploads:/app/backend/uploads
      - ./backend/vector_store:/app/backend/vector_store

volumes:
  pgdata:
```

---

## Limitations & Roadmap

### Known Limitations
1. **Local FAISS scaling**: Flat indexes reside in memory. While highly efficient for millions of vectors, massive document scaling (tens of millions of chunks) requires transition to `pgvector` or Qdrant.
2. **Text Extraction boundaries**: PyMuPDF extracts text elements cleanly, but scanned/handwritten documents require an OCR pipeline.

### Roadmap
- [ ] Add OCR pre-processing for image-based PDFs.
- [ ] Implement chunk visualization in document details.
- [ ] Support source text highlighting inside the PDF viewer.
