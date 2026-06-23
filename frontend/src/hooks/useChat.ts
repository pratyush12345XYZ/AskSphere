import { useState, useEffect, useCallback } from "react";
import { apiService } from "../services/api";
import type { Citation } from "../types";
import { useToast } from "./useToast";

export interface UIMessage {
  id: string | number;
  role: "user" | "assistant";
  text: string;
  sources?: Citation[];
  timestamp: string;
}

export const useChat = () => {
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const history = await apiService.chat.history();
      
      // Transform backend Q&A pairs to sequential UI message bubbles
      const uiMsgs: UIMessage[] = [];
      // Traverse history in reverse (oldest first) to show messages chronologically
      [...history].reverse().forEach((msg) => {
        uiMsgs.push({
          id: `u-${msg.id}`,
          role: "user",
          text: msg.query,
          timestamp: msg.created_at
        });
        uiMsgs.push({
          id: `a-${msg.id}`,
          role: "assistant",
          text: msg.answer,
          sources: msg.sources || [],
          timestamp: msg.created_at
        });
      });
      
      setMessages(uiMsgs);
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to load chat history", "error");
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  const sendMessage = async (query: string, documentIds?: number[]) => {
    if (!query.trim()) return;

    const userMsgId = `temp-u-${Date.now()}`;
    const assistantMsgId = `temp-a-${Date.now()}`;
    const timestamp = new Date().toISOString();

    // 1. Add User message bubble immediately for instant UI feedback
    const userUIMsg: UIMessage = {
      id: userMsgId,
      role: "user",
      text: query,
      timestamp
    };
    setMessages((prev) => [...prev, userUIMsg]);
    setIsTyping(true);

    try {
      // 2. Fetch answer from backend
      const result = await apiService.chat.query(query, documentIds);
      
      // 3. Add Assistant response bubble
      const assistantUIMsg: UIMessage = {
        id: assistantMsgId,
        role: "assistant",
        text: result.answer,
        sources: result.sources,
        timestamp: new Date().toISOString()
      };
      
      setMessages((prev) => [...prev, assistantUIMsg]);
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to send message", "error");
      // Remove the user message if it failed completely (or keep it and mark error)
      setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
    } finally {
      setIsTyping(false);
    }
  };

  const clearChat = async () => {
    try {
      await apiService.chat.clear();
      setMessages([]);
      addToast("Chat history cleared", "success");
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to clear chat history", "error");
    }
  };

  // Initial load
  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return {
    messages,
    isTyping,
    loading,
    sendMessage,
    clearChat,
    fetchHistory
  };
};
export default useChat;
