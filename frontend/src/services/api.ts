import axios from "axios";
import type { 
  AuthResponse, 
  Document, 
  ChatMessage, 
  RAGSettings, 
  SettingsUpdate, 
  DashboardStats 
} from "../types";

// Base API configuration
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor to append JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("asksphere_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to catch authentication issues
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("asksphere_token");
      localStorage.removeItem("asksphere_user");
      if (typeof window !== "undefined" && !window.location.pathname.includes("/login") && !window.location.pathname.includes("/signup") && window.location.pathname !== "/") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export const apiService = {
  // --- Auth Endpoints ---
  auth: {
    signup: async (email: string, password: string, companyName: string): Promise<any> => {
      const response = await api.post("/auth/signup", {
        email,
        password,
        company_name: companyName,
      });
      return response.data;
    },
    login: async (email: string, password: string): Promise<AuthResponse> => {
      const response = await api.post("/auth/login", { email, password });
      return response.data;
    },
    logout: async (): Promise<void> => {
      try {
        await api.post("/auth/logout");
      } catch (e) {
        // Ignored
      }
      localStorage.removeItem("asksphere_token");
      localStorage.removeItem("asksphere_user");
    },
  },

  // --- Documents Endpoints ---
  documents: {
    list: async (): Promise<Document[]> => {
      const response = await api.get("/documents");
      return response.data;
    },
    upload: async (files: File[], category?: string, onUploadProgress?: (progressEvent: any) => void): Promise<Document[]> => {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      if (category) {
        formData.append("category", category);
      }
      
      const response = await api.post("/documents/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress,
      });
      return response.data;
    },
    rename: async (documentId: number, filename: string): Promise<Document> => {
      const response = await api.patch(`/documents/${documentId}`, { filename });
      return response.data;
    },
    delete: async (documentId: number): Promise<void> => {
      await api.delete(`/documents/${documentId}`);
    },
  },

  // --- Chat Endpoints ---
  chat: {
    query: async (query: string, documentIds?: number[]): Promise<{ answer: string; sources: any[] }> => {
      const response = await api.post("/chat", { query, document_ids: documentIds });
      return response.data;
    },
    history: async (): Promise<ChatMessage[]> => {
      const response = await api.get("/chat/history");
      return response.data;
    },
    clear: async (): Promise<void> => {
      await api.delete("/chat/history");
    },
    queryPublic: async (apiKey: string, query: string, documentIds?: number[]): Promise<{ answer: string; sources: any[] }> => {
      const response = await axios.post(`${API_URL}/chat/public/chat`, {
        query,
        document_ids: documentIds,
      }, {
        headers: {
          "X-API-Key": apiKey,
          "Content-Type": "application/json",
        }
      });
      return response.data;
    }
  },

  // --- Settings Endpoints ---
  settings: {
    get: async (): Promise<RAGSettings> => {
      const response = await api.get("/settings");
      return response.data;
    },
    update: async (settings: SettingsUpdate): Promise<RAGSettings> => {
      const response = await api.post("/settings", settings);
      return response.data;
    },
    getApiKey: async (): Promise<{ api_key: string | null }> => {
      const response = await api.get("/settings/api-key");
      return response.data;
    },
    regenerateApiKey: async (): Promise<{ api_key: string }> => {
      const response = await api.post("/settings/api-key/regenerate");
      return response.data;
    },
    revokeApiKey: async (): Promise<void> => {
      await api.post("/settings/api-key/revoke");
    },
  },

  // --- Dashboard Endpoints ---
  dashboard: {
    stats: async (): Promise<DashboardStats> => {
      const response = await api.get("/dashboard/stats");
      return response.data;
    },
  },
};
export default apiService;
