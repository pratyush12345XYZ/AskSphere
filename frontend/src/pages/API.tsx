import React, { useState } from "react";
import { useSettings } from "../hooks/useSettings";
import { Key, Copy, Check, RefreshCw, Trash2, Eye, EyeOff, Terminal, BookOpen } from "lucide-react";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { Badge } from "../components/ui/Badge";
import { useToast } from "../hooks/useToast";

export const API: React.FC = () => {
  const { apiKey, regenerateApiKey, revokeApiKey } = useSettings();
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [isRegenOpen, setIsRegenOpen] = useState(false);
  const [isRevokeOpen, setIsRevokeOpen] = useState(false);
  const { addToast } = useToast();

  const handleCopyKey = () => {
    if (!apiKey) return;
    navigator.clipboard.writeText(apiKey);
    setCopiedKey(true);
    addToast("API Key copied to clipboard", "success");
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const getWidgetSnippet = () => {
    const key = apiKey || "YOUR_API_KEY";
    return `<!-- AskSphere Embed Chat Widget -->\n<script\n  src="http://localhost:8000/static/widget.js"\n  data-api-key="${key}"\n  defer\n></script>`;
  };

  const handleCopySnippet = () => {
    navigator.clipboard.writeText(getWidgetSnippet());
    setCopiedSnippet(true);
    addToast("Widget script copied to clipboard", "success");
    setTimeout(() => setCopiedSnippet(false), 2000);
  };

  const handleRegenConfirm = async () => {
    await regenerateApiKey();
    setIsRegenOpen(false);
  };

  const handleRevokeConfirm = async () => {
    await revokeApiKey();
    setIsRevokeOpen(false);
  };

  return (
    <div className="flex flex-col gap-8 max-w-4xl">
      {/* Title */}
      <div className="flex flex-col gap-1 select-none">
        <h1 className="text-xl font-semibold text-text-primary">Developer API</h1>
        <p className="text-xs text-text-secondary">
          Access your RAG system programmatically or embed a chat widget into your websites
        </p>
      </div>

      {/* API Key management Card */}
      <div className="p-6 bg-bg-surface border border-border-default rounded-md flex flex-col gap-6">
        <div className="flex items-center gap-3 select-none">
          <div className="p-2 rounded-full bg-accent-subtle text-accent-text border border-accent/10">
            <Key size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-text-primary">Workspace API Key</h2>
            <p className="text-xs text-text-secondary">
              Use this key in the Authorization header to authenticate requests from your apps
            </p>
          </div>
        </div>

        {apiKey ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="flex-1 relative">
                <input
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  readOnly
                  className="w-full h-9 px-3 text-sm font-mono bg-bg-base text-text-primary border border-border-default rounded-sm outline-none focus:border-border-strong select-all pr-10"
                />
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary cursor-pointer transition-interactive"
                >
                  {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>

              <Button variant="secondary" onClick={handleCopyKey} className="shrink-0 flex items-center gap-1.5 h-9">
                {copiedKey ? <Check size={14} className="text-success" /> : <Copy size={14} />}
                Copy
              </Button>
            </div>

            <div className="flex items-center gap-3 select-none">
              <Button 
                variant="secondary" 
                onClick={() => setIsRegenOpen(true)}
                className="flex items-center gap-1.5 text-xs text-text-secondary"
              >
                <RefreshCw size={12} />
                Regenerate key
              </Button>
              <Button 
                variant="ghost" 
                onClick={() => setIsRevokeOpen(true)}
                className="flex items-center gap-1.5 text-xs text-danger hover:bg-danger/5"
              >
                <Trash2 size={12} />
                Revoke key
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-6 border border-dashed border-border-default rounded-sm select-none gap-3">
            <p className="text-xs text-text-secondary">
              No API Key generated for this workspace yet.
            </p>
            <Button variant="primary" onClick={regenerateApiKey} className="h-8 text-xs font-semibold">
              Generate API Key
            </Button>
          </div>
        )}
      </div>

      {/* Embed Widget Instructions */}
      <div className="p-6 bg-bg-surface border border-border-default rounded-md flex flex-col gap-6">
        <div className="flex items-center gap-3 select-none">
          <div className="p-2 rounded-full bg-accent-subtle text-accent-text border border-accent/10">
            <Terminal size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-text-primary">Embeddable Chat Widget</h2>
            <p className="text-xs text-text-secondary">
              Add the following code block to the bottom of your HTML pages to mount a chat widget
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="relative rounded-sm overflow-hidden border border-border-default">
            <div className="bg-bg-elevated px-4 py-2 border-b border-border-default flex items-center justify-between text-xs text-text-secondary select-none">
              <span className="font-mono">HTML Snippet</span>
              <button
                onClick={handleCopySnippet}
                className="hover:text-text-primary flex items-center gap-1 cursor-pointer transition-interactive"
              >
                {copiedSnippet ? <Check size={12} className="text-success" /> : <Copy size={12} />}
                {copiedSnippet ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="p-4 bg-bg-base text-xs font-mono overflow-x-auto text-text-primary leading-relaxed select-all">
              {getWidgetSnippet()}
            </pre>
          </div>
          <p className="text-[11px] text-text-muted select-none leading-normal">
            *Ensure CORS settings permit requests from your website domain. The widget script will inject a floating drawer into the bottom-right corner of your pages.
          </p>
        </div>
      </div>

      {/* API Reference Guide */}
      <div className="p-6 bg-bg-surface border border-border-default rounded-md flex flex-col gap-4">
        <div className="flex items-center gap-3 select-none">
          <div className="p-2 rounded-full bg-accent-subtle text-accent-text border border-accent/10">
            <BookOpen size={18} />
          </div>
          <h2 className="text-base font-semibold text-text-primary">API Endpoint Reference</h2>
        </div>
        
        <div className="flex flex-col gap-4 mt-2">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3 select-none">
              <Badge variant="success" size="sm" className="font-bold shrink-0">POST</Badge>
              <code className="text-xs font-mono text-text-primary">/chat/public/chat</code>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed pl-16">
              Query the RAG engine. Requires the <code className="font-mono px-1 bg-bg-elevated text-[11px] rounded-xs border border-border-default">X-API-Key</code> request header.
            </p>
          </div>

          <div className="rounded-sm bg-bg-base p-4 border border-border-default overflow-x-auto">
            <div className="text-[10px] font-semibold text-text-muted uppercase mb-2 select-none">Request Headers</div>
            <pre className="text-xs font-mono text-text-primary leading-relaxed mb-4">
{`X-API-Key: sk_live_...
Content-Type: application/json`}
            </pre>
            <div className="text-[10px] font-semibold text-text-muted uppercase mb-2 select-none">Request Body</div>
            <pre className="text-xs font-mono text-text-primary leading-relaxed">
{`{
  "query": "What is the holiday list?",
  "document_ids": [12, 15] // Optional document filter array
}`}
            </pre>
          </div>
        </div>
      </div>

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        isOpen={isRegenOpen}
        onClose={() => setIsRegenOpen(false)}
        onConfirm={handleRegenConfirm}
        title="Regenerate API Key"
        description="Are you sure you want to regenerate your API key? The current API key will be revoked immediately and any application using it will fail to authenticate."
      />

      <ConfirmDialog
        isOpen={isRevokeOpen}
        onClose={() => setIsRevokeOpen(false)}
        onConfirm={handleRevokeConfirm}
        title="Revoke API Key"
        description="Are you sure you want to revoke your API key? Any application using this key will immediately lose access to the chat completions API."
      />
    </div>
  );
};
export default API;
