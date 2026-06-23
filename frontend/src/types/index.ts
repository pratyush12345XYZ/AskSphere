export interface Company {
  id: number;
  name: string;
  api_key: string | null;
  created_at: string;
}

export interface User {
  id: string;
  email: string;
  company_id: number;
  company_name?: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: {
    id: string;
    email: string;
    company_id: number;
    company_name: string;
  };
}

export interface Document {
  id: number;
  filename: string;
  file_type: string;
  size_bytes: number;
  status: "Processing" | "Indexing" | "Ready" | "Failed";
  error_message: string | null;
  category?: string;
  created_at: string;
}

export interface Citation {
  filename: string;
  page: number | null;
  similarity: number;
}

export interface ChatMessage {
  id: number;
  query: string;
  answer: string;
  response_time_ms: number;
  sources: Citation[] | null;
  created_at: string;
}

export interface RAGSettings {
  company_id: number;
  chunk_size: number;
  chunk_overlap: number;
  top_k: number;
  similarity_threshold: number;
  gemini_temperature: number;
  max_tokens: number;
  updated_at: string;
}

export interface SettingsUpdate {
  chunk_size?: number;
  chunk_overlap?: number;
  top_k?: number;
  similarity_threshold?: number;
  gemini_temperature?: number;
  max_tokens?: number;
}

export interface DashboardStats {
  doc_count: number;
  processing_count: number;
  questions_asked: number;
  questions_today: number;
  avg_response_time_ms: number;
  storage_used_bytes: number;
  most_queried_docs: Array<{
    filename: string;
    citations: number;
    file_type: string;
    size_bytes: number;
  }>;
}
