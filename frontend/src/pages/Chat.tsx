import React, { useState, useEffect, useRef } from "react";
import { 
  Send, 
  Trash2, 
  Copy, 
  Check, 
  FileText, 
  PanelRightClose, 
  PanelRight, 
  Sparkles, 
  X, 
  Layers 
} from "lucide-react";
import { useChat } from "../hooks/useChat";
import type { UIMessage } from "../hooks/useChat";
import { apiService } from "../services/api";
import type { Document, Citation } from "../types";
import { Button } from "../components/ui/Button";
import { Tooltip } from "../components/ui/Tooltip";
import { Badge } from "../components/ui/Badge";
import { MarkdownText } from "../components/chat/MarkdownText";
import { useToast } from "../hooks/useToast";
import { formatDate } from "../utils/formatters";

export const Chat: React.FC = () => {
  const {
    messages,
    isTyping,
    sendMessage,
    clearChat,
  } = useChat();

  const [input, setInput] = useState("");
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<number[]>([]);
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [copiedId, setCopiedId] = useState<string | number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { addToast } = useToast();

  // Load available documents for filtering
  useEffect(() => {
    const loadDocs = async () => {
      try {
        const docs = await apiService.documents.list();
        // Only allow filtering by Ready status documents
        setDocuments(docs.filter((doc: Document) => doc.status === "Ready"));
      } catch (e) {
        // Ignored
      }
    };
    loadDocs();
  }, []);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isTyping) return;
    
    const query = input;
    setInput("");
    await sendMessage(query, selectedDocIds.length > 0 ? selectedDocIds : undefined);
  };

  const handleCopy = (id: string | number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    addToast("Copied to clipboard", "success");
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  };

  const toggleDocSelection = (id: number) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((dId) => dId !== id) : [...prev, id]
    );
  };

  const clearDocSelection = () => {
    setSelectedDocIds([]);
  };

  const suggestedQuestions = [
    "What are the code of conduct guidelines?",
    "Explain the employee PTO and leave policies.",
    "How do I submit an IT support ticket?",
    "What is the company expense reimbursement limit?"
  ];

  return (
    <div className="flex-1 flex gap-6 relative h-[calc(100vh-100px)] overflow-hidden">
      
      {/* Left Chat Area (~65% default or 100% if panel collapsed) */}
      <div className="flex-1 flex flex-col h-full bg-bg-surface border border-border-default rounded-lg overflow-hidden">
        
        {/* Chat Header */}
        <div className="h-12 border-b border-border-default flex items-center justify-between px-4 bg-bg-elevated/20 select-none">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-text-primary">Assistant chat</span>
            {selectedDocIds.length > 0 && (
              <Badge variant="info" size="sm">
                Searching {selectedDocIds.length} select files
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Tooltip content="Clear chat history">
              <button
                onClick={clearChat}
                className="p-1 rounded-xs hover:bg-bg-hover text-text-secondary hover:text-danger transition-interactive cursor-pointer"
                disabled={messages.length === 0}
              >
                <Trash2 size={15} />
              </button>
            </Tooltip>
            <button
              onClick={() => setIsPanelOpen(!isPanelOpen)}
              className="p-1 rounded-xs hover:bg-bg-hover text-text-secondary hover:text-text-primary transition-interactive cursor-pointer"
              title={isPanelOpen ? "Hide documents panel" : "Show documents panel"}
            >
              {isPanelOpen ? <PanelRightClose size={16} /> : <PanelRight size={16} />}
            </button>
          </div>
        </div>

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 flex flex-col gap-5">
          {messages.length === 0 ? (
            // Empty State
            <div className="flex-grow flex flex-col items-center justify-center text-center max-w-md mx-auto py-12">
              <div className="p-3 rounded-full bg-accent-subtle text-accent-text border border-accent/15 mb-4 select-none">
                <Sparkles size={24} />
              </div>
              <h2 className="text-base font-semibold text-text-primary mb-2">
                Ask your knowledge base
              </h2>
              <p className="text-xs text-text-secondary leading-relaxed mb-6">
                Submit questions regarding your uploaded policies, documents, or logs. Answers are fully grounded in your documentation.
              </p>

              {/* Suggested Questions */}
              <div className="flex flex-col gap-2 w-full text-left">
                {suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    onClick={() => {
                      setInput(q);
                    }}
                    className="p-2.5 bg-bg-elevated hover:bg-bg-hover text-xs font-medium text-text-secondary hover:text-text-primary border border-border-default rounded-xs text-left transition-interactive cursor-pointer truncate"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg: UIMessage) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col max-w-[85%] ${isUser ? "self-end items-end" : "self-start items-start"}`}
                >
                  {/* Chat bubble */}
                  <div
                    className={`
                      relative group p-4 rounded-md text-sm border
                      ${isUser 
                        ? "bg-accent-subtle/55 text-text-primary border-accent/15" 
                        : "bg-bg-elevated/40 text-text-primary border-border-default"}
                    `}
                  >
                    {/* Floating copy button on hover for assistant messages */}
                    {!isUser && (
                      <button
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="absolute top-2 right-2 p-1 rounded-xs bg-bg-surface border border-border-default text-text-secondary hover:text-text-primary opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-sm"
                        title="Copy message"
                      >
                        {copiedId === msg.id ? <Check size={12} className="text-success" /> : <Copy size={12} />}
                      </button>
                    )}
                    
                    <MarkdownText text={msg.text} />

                    {/* Sources citations list */}
                    {!isUser && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-border-default flex flex-col gap-1.5 select-none">
                        <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider">
                          Sources cited:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.sources.map((src: Citation, i: number) => (
                            <Badge key={i} variant="neutral" className="flex items-center gap-1 max-w-[180px] truncate text-[10px]">
                              <FileText size={10} className="shrink-0" />
                              <span className="truncate">{src.filename}</span>
                              {src.page && <span className="text-text-muted shrink-0">(Pg {src.page})</span>}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* Timestamp */}
                  <span className="text-[10px] text-text-muted mt-1 px-1">
                    {formatDate(msg.timestamp)}
                  </span>
                </div>
              );
            })
          )}

          {/* Typing indicator bubble */}
          {isTyping && (
            <div className="self-start max-w-[85%] flex flex-col items-start select-none">
              <div className="p-4 bg-bg-elevated/40 border border-border-default rounded-md flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-text-muted typing-dot" />
                <span className="w-1.5 h-1.5 rounded-full bg-text-muted typing-dot" />
                <span className="w-1.5 h-1.5 rounded-full bg-text-muted typing-dot" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input box pinned bottom */}
        <form onSubmit={handleSend} className="p-4 border-t border-border-default flex gap-3 bg-bg-surface">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
            placeholder="Type your question here (Press Enter to send)..."
            rows={1}
            disabled={isTyping}
            className="flex-1 min-h-[36px] max-h-[120px] py-2 px-3 text-base bg-bg-base text-text-primary border border-border-default focus:border-border-strong focus:ring-2 focus:ring-accent/15 rounded-sm outline-none resize-none transition-interactive leading-normal"
          />
          <Button
            type="submit"
            disabled={!input.trim() || isTyping}
            className="h-9 shrink-0 flex items-center justify-center gap-1.5 px-4"
          >
            <Send size={14} />
            <span>Send</span>
          </Button>
        </form>

      </div>

      {/* Right Collapsible Documents Panel (~35%) */}
      {isPanelOpen && (
        <div className="w-80 h-full border border-border-default bg-bg-surface rounded-lg flex flex-col overflow-hidden shrink-0 page-fade-enter">
          {/* Header */}
          <div className="h-12 border-b border-border-default flex items-center justify-between px-4 bg-bg-elevated/20 select-none">
            <span className="text-xs font-semibold text-text-primary flex items-center gap-1.5">
              <Layers size={14} />
              Filter by Document
            </span>
            {selectedDocIds.length > 0 && (
              <button
                onClick={clearDocSelection}
                className="text-[10px] font-semibold text-accent hover:text-accent-hover flex items-center gap-0.5 cursor-pointer"
              >
                Clear
                <X size={10} />
              </button>
            )}
          </div>

          {/* List items */}
          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
            {documents.length === 0 ? (
              <div className="p-8 text-center text-xs text-text-secondary select-none">
                No active knowledge bases found. Upload files first.
              </div>
            ) : (
              <>
                <p className="text-[11px] text-text-secondary leading-normal mb-2 px-1 select-none">
                  By default, all documents are searched. Click specific files below to isolate your queries.
                </p>
                {documents.map((doc: Document) => {
                  const isSelected = selectedDocIds.includes(doc.id);
                  return (
                    <button
                      key={doc.id}
                      onClick={() => toggleDocSelection(doc.id)}
                      className={`
                        w-full p-2.5 border rounded-xs text-left flex items-start gap-3 transition-interactive cursor-pointer select-none
                        ${isSelected 
                          ? "border-accent bg-accent-subtle/30 text-text-primary" 
                          : "border-border-default hover:bg-bg-hover hover:border-border-strong text-text-secondary hover:text-text-primary"}
                      `}
                    >
                      <FileText size={16} className={`mt-0.5 shrink-0 ${isSelected ? "text-accent" : "text-text-secondary"}`} />
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-semibold truncate leading-tight">
                          {doc.filename}
                        </span>
                        <span className="text-[10px] text-text-muted mt-1 uppercase">
                          {doc.file_type}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
export default Chat;
