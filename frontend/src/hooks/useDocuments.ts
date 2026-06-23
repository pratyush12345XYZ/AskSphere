import { useState, useEffect, useCallback, useRef } from "react";
import { apiService } from "../services/api";
import type { Document } from "../types";
import { useToast } from "./useToast";

export const useDocuments = () => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const { addToast } = useToast();
  
  // Use a ref for polling interval to prevent multiple triggers
  const pollingRef = useRef<number | null>(null);

  const fetchDocuments = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const docs = await apiService.documents.list();
      setDocuments(docs);
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to load documents", "error");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [addToast]);

  const uploadDocuments = async (files: File[], category?: string) => {
    setIsUploading(true);
    
    // Initialize progress for each file to 0
    const initialProgress: Record<string, number> = {};
    files.forEach((file) => {
      initialProgress[file.name] = 0;
    });
    setUploadProgress(initialProgress);

    try {
      await apiService.documents.upload(files, category, (progressEvent) => {
        const percent = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
        const updatedProgress: Record<string, number> = {};
        files.forEach((file) => {
          updatedProgress[file.name] = percent;
        });
        setUploadProgress(updatedProgress);
      });

      addToast("Files uploaded and processing started.", "success");
      await fetchDocuments(true);
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Document upload failed", "error");
    } finally {
      setIsUploading(false);
      setUploadProgress({});
    }
  };

  const renameDocument = async (id: number, newName: string) => {
    try {
      await apiService.documents.rename(id, newName);
      addToast("Document renamed successfully", "success");
      setDocuments((prev) =>
        prev.map((doc) => (doc.id === id ? { ...doc, filename: newName } : doc))
      );
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to rename document", "error");
    }
  };

  const deleteDocument = async (id: number) => {
    try {
      await apiService.documents.delete(id);
      addToast("Document deleted successfully", "success");
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to delete document", "error");
    }
  };

  // Setup automatic status polling if any document is processing
  useEffect(() => {
    const hasProcessing = documents.some(
      (doc) => doc.status === "Processing" || doc.status === "Indexing"
    );

    if (hasProcessing) {
      if (pollingRef.current === null) {
        console.log("Starting document status polling...");
        pollingRef.current = window.setInterval(() => {
          fetchDocuments(true);
        }, 5000);
      }
    } else {
      if (pollingRef.current !== null) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    }

    return () => {
      if (pollingRef.current !== null) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, [documents, fetchDocuments]);

  // Initial load
  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  return {
    documents,
    loading,
    isUploading,
    uploadProgress,
    fetchDocuments,
    uploadDocuments,
    renameDocument,
    deleteDocument,
  };
};
export default useDocuments;
