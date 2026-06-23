import { useState, useEffect, useCallback } from "react";
import { apiService } from "../services/api";
import type { RAGSettings, SettingsUpdate } from "../types";
import { useToast } from "./useToast";

export const useSettings = () => {
  const [settings, setSettings] = useState<RAGSettings | null>(null);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiService.settings.get();
      setSettings(data);
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to load settings", "error");
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  const fetchApiKey = useCallback(async () => {
    try {
      const data = await apiService.settings.getApiKey();
      setApiKey(data.api_key);
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to load API key", "error");
    }
  }, [addToast]);

  const updateSettings = async (updates: SettingsUpdate) => {
    try {
      const data = await apiService.settings.update(updates);
      setSettings(data);
      addToast("Settings saved successfully", "success");
      return true;
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to save settings", "error");
      return false;
    }
  };

  const regenerateApiKey = async () => {
    try {
      const data = await apiService.settings.regenerateApiKey();
      setApiKey(data.api_key);
      addToast("API key regenerated successfully", "success");
      return data.api_key;
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to regenerate API key", "error");
      return null;
    }
  };

  const revokeApiKey = async () => {
    try {
      await apiService.settings.revokeApiKey();
      setApiKey(null);
      addToast("API key revoked successfully", "success");
    } catch (e: any) {
      addToast(e.response?.data?.detail || "Failed to revoke API key", "error");
    }
  };

  // Initial load
  useEffect(() => {
    fetchSettings();
    fetchApiKey();
  }, [fetchSettings, fetchApiKey]);

  return {
    settings,
    apiKey,
    loading,
    updateSettings,
    regenerateApiKey,
    revokeApiKey,
    fetchSettings,
    fetchApiKey,
  };
};
export default useSettings;
