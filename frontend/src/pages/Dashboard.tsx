import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { apiService } from "../services/api";
import type { DashboardStats, Document, ChatMessage } from "../types";
import { Skeleton } from "../components/ui/Skeleton";
import { Badge } from "../components/ui/Badge";
import { useToast } from "../hooks/useToast";
import { formatBytes, formatDate } from "../utils/formatters";

export const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentDocs, setRecentDocs] = useState<Document[]>([]);
  const [recentChats, setRecentChats] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  
  const { addToast } = useToast();

  useEffect(() => {
    const loadDashboardData = async () => {
      setLoading(true);
      try {
        // Fetch stats, documents list, and chat logs in parallel
        const [statsData, docsList, chatsList] = await Promise.all([
          apiService.dashboard.stats(),
          apiService.documents.list(),
          apiService.chat.history(),
        ]);
        
        setStats(statsData);
        setRecentDocs(docsList.slice(0, 5));
        setRecentChats(chatsList.slice(0, 5));
      } catch (e: any) {
        addToast(e.response?.data?.detail || "Failed to load dashboard metrics", "error");
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, [addToast]);

  const getStatusVariant = (status: string) => {
    switch (status) {
      case "Ready": return "success";
      case "Failed": return "danger";
      default: return "warning";
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Title */}
      <div className="flex flex-col gap-1 select-none">
        <h1 className="text-xl font-semibold text-text-primary">Dashboard</h1>
        <p className="text-xs text-text-secondary">Your knowledge base overview and performance analytics</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-5 bg-bg-surface border border-border-default rounded-md flex flex-col gap-2">
              <Skeleton width="60%" height={14} />
              <Skeleton width="40%" height={28} />
            </div>
          ))
        ) : (
          <>
            <div className="p-5 bg-bg-surface border border-border-default rounded-md flex flex-col gap-1.5">
              <span className="text-xs font-medium text-text-secondary">Total Documents</span>
              <span className="text-[28px] font-semibold text-text-primary leading-tight">
                {stats?.doc_count || 0}
              </span>
            </div>
            
            <div className="p-5 bg-bg-surface border border-border-default rounded-md flex flex-col gap-1.5">
              <span className="text-xs font-medium text-text-secondary">Processing Queue</span>
              <span className="text-[28px] font-semibold text-text-primary leading-tight">
                {stats?.processing_count || 0}
              </span>
            </div>

            <div className="p-5 bg-bg-surface border border-border-default rounded-md flex flex-col gap-1.5">
              <span className="text-xs font-medium text-text-secondary">Questions Asked (All-time)</span>
              <span className="text-[28px] font-semibold text-text-primary leading-tight">
                {stats?.questions_asked || 0}
              </span>
            </div>

            <div className="p-5 bg-bg-surface border border-border-default rounded-md flex flex-col gap-1.5">
              <span className="text-xs font-medium text-text-secondary">Storage Used</span>
              <span className="text-[28px] font-semibold text-text-primary leading-tight">
                {formatBytes(stats?.storage_used_bytes || 0)}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Additional telemetry (Questions today + average latency) */}
      {!loading && stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 bg-bg-surface border border-border-default rounded-md flex justify-between items-center">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-text-secondary">Questions Asked Today</span>
              <span className="text-[20px] font-semibold text-text-primary">{stats.questions_today} queries</span>
            </div>
          </div>
          <div className="p-5 bg-bg-surface border border-border-default rounded-md flex justify-between items-center">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-text-secondary">Average Completion Latency</span>
              <span className="text-[20px] font-semibold text-text-primary">{(stats.avg_response_time_ms / 1000).toFixed(2)}s</span>
            </div>
          </div>
        </div>
      )}

      {/* Core Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Recent Documents */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-text-primary">Recent Documents</h2>
            <Link to="/documents" className="text-xs text-accent font-medium hover:text-accent-hover flex items-center gap-1">
              View all
              <ArrowRight size={12} />
            </Link>
          </div>
          
          <div className="bg-bg-surface border border-border-default rounded-md overflow-hidden">
            {loading ? (
              <div className="p-4 flex flex-col gap-2">
                <Skeleton width="100%" height={24} />
                <Skeleton width="100%" height={24} />
                <Skeleton width="100%" height={24} />
              </div>
            ) : recentDocs.length === 0 ? (
              <div className="p-8 text-center text-xs text-text-secondary select-none">
                No documents uploaded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border-default bg-bg-elevated/40 text-text-secondary text-xs select-none">
                      <th className="p-3 font-medium">Name</th>
                      <th className="p-3 font-medium">Size</th>
                      <th className="p-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentDocs.map((doc) => (
                      <tr key={doc.id} className="border-b border-border-default last:border-0 hover:bg-bg-hover/20 text-xs">
                        <td className="p-3 font-medium text-text-primary truncate max-w-[200px]">
                          {doc.filename}
                        </td>
                        <td className="p-3 text-text-secondary">
                          {formatBytes(doc.size_bytes)}
                        </td>
                        <td className="p-3">
                          <Badge variant={getStatusVariant(doc.status)}>
                            {doc.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Most Query Documents & Activity */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-text-primary">Recent Inquiries</h2>
            <Link to="/chat" className="text-xs text-accent font-medium hover:text-accent-hover flex items-center gap-1">
              Go to Chat
              <ArrowRight size={12} />
            </Link>
          </div>

          <div className="bg-bg-surface border border-border-default rounded-md overflow-hidden flex-1 flex flex-col justify-center">
            {loading ? (
              <div className="p-4 flex flex-col gap-3">
                <Skeleton width="80%" height={14} />
                <Skeleton width="50%" height={12} />
                <hr className="border-border-default" />
                <Skeleton width="70%" height={14} />
                <Skeleton width="40%" height={12} />
              </div>
            ) : recentChats.length === 0 ? (
              <div className="p-8 text-center text-xs text-text-secondary select-none">
                No queries recorded yet.
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-border-default">
                {recentChats.map((chat) => (
                  <div key={chat.id} className="p-4 hover:bg-bg-hover/20 flex flex-col gap-1 text-xs">
                    <span className="font-medium text-text-primary truncate">
                      "{chat.query}"
                    </span>
                    <div className="flex items-center justify-between text-text-secondary text-[11px]">
                      <span>{formatDate(chat.created_at)}</span>
                      <span>Latency: {(chat.response_time_ms / 1000).toFixed(2)}s</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Most Queried Files Telemetry */}
      {!loading && stats && stats.most_queried_docs.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-base font-semibold text-text-primary">Top Cited Documents</h2>
          <div className="bg-bg-surface border border-border-default rounded-md overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-default bg-bg-elevated/40 text-text-secondary text-xs select-none">
                  <th className="p-3 font-medium">Document Name</th>
                  <th className="p-3 font-medium">Type</th>
                  <th className="p-3 font-medium">File Size</th>
                  <th className="p-3 font-medium">Citations Frequency</th>
                </tr>
              </thead>
              <tbody>
                {stats.most_queried_docs.map((doc, idx) => (
                  <tr key={idx} className="border-b border-border-default last:border-0 text-xs">
                    <td className="p-3 font-medium text-text-primary">{doc.filename}</td>
                    <td className="p-3 text-text-secondary uppercase">{doc.file_type}</td>
                    <td className="p-3 text-text-secondary">{formatBytes(doc.size_bytes)}</td>
                    <td className="p-3 text-text-primary font-semibold">{doc.citations} times</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
export default Dashboard;
