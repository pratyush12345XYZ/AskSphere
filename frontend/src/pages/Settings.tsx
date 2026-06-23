import React, { useState, useEffect } from "react";
import { useSettings } from "../hooks/useSettings";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Sliders, Cpu, Sun, Moon, Laptop, Check, Search, Scale, FileText } from "lucide-react";
import { useToast } from "../hooks/useToast";

type ThemeMode = "light" | "dark" | "system";

export const Settings: React.FC = () => {
  const { settings, updateSettings, loading } = useSettings();
  const { addToast } = useToast();

  // Local state for RAG Settings inputs
  const [chunkSize, setChunkSize] = useState(500);
  const [chunkOverlap, setChunkOverlap] = useState(50);
  const [topK, setTopK] = useState(5);
  const [similarityThreshold, setSimilarityThreshold] = useState(0.3);
  
  // Local state for LLM inputs
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(1024);

  // Local state for Theme
  const [theme, setTheme] = useState<ThemeMode>("system");

  // Save feedback state
  const [isSaved, setIsSaved] = useState(false);

  // Workspace Settings Tabs
  const [activeTab, setActiveTab] = useState<"general" | "legal" | "about">("general");

  // Legal Search & Policy Selection
  const [legalSearch, setLegalSearch] = useState("");
  const [selectedPolicy, setSelectedPolicy] = useState("terms");

  // Sync state when settings are loaded from backend
  useEffect(() => {
    if (settings) {
      setChunkSize(settings.chunk_size);
      setChunkOverlap(settings.chunk_overlap);
      setTopK(settings.top_k);
      setSimilarityThreshold(settings.similarity_threshold);
      setTemperature(settings.gemini_temperature);
      setMaxTokens(settings.max_tokens);
    }
  }, [settings]);

  // Load theme on mount
  useEffect(() => {
    const savedTheme = (localStorage.getItem("asksphere_theme") as ThemeMode) || "system";
    setTheme(savedTheme);
  }, []);

  const handleThemeChange = (newTheme: ThemeMode) => {
    setTheme(newTheme);
    localStorage.setItem("asksphere_theme", newTheme);
    
    // Apply theme
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");
    
    if (newTheme === "system") {
      const systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      root.classList.add(systemTheme);
    } else {
      root.classList.add(newTheme);
    }
    
    addToast(`Theme switched to ${newTheme} mode`, "success");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validations
    if (chunkOverlap >= chunkSize) {
      addToast("Chunk overlap must be less than chunk size.", "error");
      return;
    }

    const success = await updateSettings({
      chunk_size: chunkSize,
      chunk_overlap: chunkOverlap,
      top_k: topK,
      similarity_threshold: similarityThreshold,
      gemini_temperature: temperature,
      max_tokens: maxTokens,
    });

    if (success) {
      setIsSaved(true);
      setTimeout(() => {
        setIsSaved(false);
      }, 2000);
    }
  };

  const policies = [
    { id: "terms", title: "Terms of Service" },
    { id: "privacy", title: "Privacy Policy" },
    { id: "cookie", title: "Cookie Policy" },
    { id: "acceptable", title: "Acceptable Use Policy" },
    { id: "ai", title: "AI Usage & Disclaimer" },
    { id: "security", title: "Data Security" },
    { id: "copyright", title: "Copyright & Intellectual Property" },
    { id: "contact", title: "Contact & Legal Information" },
  ];

  const filteredPolicies = policies.filter((p) =>
    p.title.toLowerCase().includes(legalSearch.toLowerCase())
  );

  const renderPolicyContent = (id: string) => {
    switch (id) {
      case "terms":
        return (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-bold text-text-primary border-b border-border-default pb-2">Terms of Service</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              Welcome to AskSphere. These Terms of Service ("Terms") govern your access to and use of the AskSphere platform and related services provided by <strong>The Unemployed Corporation</strong> ("we", "our", or "us").
            </p>
            <div className="flex flex-col gap-3 mt-2">
              <h3 className="text-sm font-semibold text-text-primary">1. Service Description</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                AskSphere is an enterprise-grade, multi-tenant Artificial Intelligence platform utilizing Retrieval-Augmented Generation (RAG). It enables customer organizations to upload internal documents (e.g., PDF, DOCX, TXT, Markdown) and query those documents securely via an AI-powered conversational assistant.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">2. User Content Responsibility</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                You retain all rights, title, and interest in and to the files, texts, and documents you upload to the platform. You are solely responsible for any content uploaded, stored, or processed, including its legality, reliability, and appropriateness.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">3. Authority to Upload</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                By uploading documents to AskSphere, you represent and warrant that you possess all necessary permissions, licenses, rights, and consents to distribute and process such materials.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">4. Ownership & Intellectual Property</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                The Unemployed Corporation claims no ownership rights over the customer's uploaded documents. Our software, algorithms, designs, branding, and interfaces remain our sole intellectual property.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">5. Restricted Conduct</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Users may not upload illegal, copyrighted, malicious, or highly confidential information without proper authorization. Additionally, users are strictly prohibited from reverse engineering, scraping, launching denial-of-service attacks, overloading, exploiting vulnerabilities, or misusing the platform APIs.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">6. Termination & Suspension</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                We reserve the absolute right to suspend, limit, or terminate user accounts that violate these Terms or are suspected of unauthorized system exploits.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">7. Modifications to Terms</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                These Terms may be revised periodically. Continued use of AskSphere after modifications have been posted indicates your agreement to be bound by the updated Terms.
              </p>
            </div>
          </div>
        );
      case "privacy":
        return (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-bold text-text-primary border-b border-border-default pb-2">Privacy Policy</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              At AskSphere, we respect your privacy. This Privacy Policy details how <strong>The Unemployed Corporation</strong> collects, uses, processes, and protects your information.
            </p>
            <div className="flex flex-col gap-3 mt-2">
              <h3 className="text-sm font-semibold text-text-primary">1. Information Collection</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                We collect only the information necessary to provide and secure our services. Collected information may include:
              </p>
              <ul className="list-disc pl-5 text-xs text-text-secondary flex flex-col gap-1.5">
                <li>Name & Email Address</li>
                <li>Company Name & Tenant Details</li>
                <li>Authentication Credentials</li>
                <li>Uploaded Documents (PDF, DOCX, TXT, MD)</li>
                <li>Chat History & Conversational Logs</li>
                <li>Usage Analytics & Performance Metrics</li>
                <li>Device, Browser, & IP Address Information</li>
              </ul>
              <h3 className="text-sm font-semibold text-text-primary">2. Data Ownership & Usage</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Uploaded documents remain the sole property of the customer. Documents are processed exclusively for extracting text, segmenting content into chunks, generating vector embeddings, executing search retrievals, and answering queries.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">3. Third-Party Sharing</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                The Unemployed Corporation does not sell, rent, or trade customer data. User information is never shared with third parties except where legally required or necessary to provide the service (e.g. secure LLM backend processing).
              </p>
              <h3 className="text-sm font-semibold text-text-primary">4. Data Deletion</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Users hold complete control over their workspace information and can request permanent deletion of their account, organization, and all associated indexed documents at any time.
              </p>
            </div>
          </div>
        );
      case "cookie":
        return (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-bold text-text-primary border-b border-border-default pb-2">Cookie Policy</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              This Cookie Policy describes how <strong>The Unemployed Corporation</strong> uses cookies and similar technologies on the AskSphere platform.
            </p>
            <div className="flex flex-col gap-3 mt-2">
              <h3 className="text-sm font-semibold text-text-primary">1. How We Use Cookies</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Cookies are small text files stored on your device that help keep the application functional, secure, and user-friendly. We use cookies for the following purposes:
              </p>
              <ul className="list-disc pl-5 text-xs text-text-secondary flex flex-col gap-1.5">
                <li><strong>Session & Authentication</strong>: Keeping you securely logged in to your workspace.</li>
                <li><strong>Preferences</strong>: Storing custom interface choices (e.g. Light or Dark mode).</li>
                <li><strong>Security</strong>: Protecting against potential security exploits and cross-site scripting vulnerabilities.</li>
                <li><strong>Performance & Analytics</strong>: Gauging page load latencies to improve platform response times.</li>
              </ul>
              <h3 className="text-sm font-semibold text-text-primary">2. Managing Cookies</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                You can configure your browser to disable or block cookies. However, disabling cookies will prevent you from logging in and limit major functionalities of the AskSphere platform.
              </p>
            </div>
          </div>
        );
      case "acceptable":
        return (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-bold text-text-primary border-b border-border-default pb-2">Acceptable Use Policy</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              This Acceptable Use Policy defines the rules and behavioral guidelines for using the AskSphere platform provided by <strong>The Unemployed Corporation</strong>.
            </p>
            <div className="flex flex-col gap-3 mt-2">
              <h3 className="text-sm font-semibold text-text-primary">1. Prohibited Actions</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Users are strictly prohibited from using the platform to:
              </p>
              <ul className="list-disc pl-5 text-xs text-text-secondary flex flex-col gap-1.5">
                <li>Upload malware, ransomware, spyware, or viruses.</li>
                <li>Upload copyrighted material without legal authorization.</li>
                <li>Process illegal, offensive, or harmful content.</li>
                <li>Attempt jailbreak or prompt injection attacks to manipulate LLM behaviors.</li>
                <li>Upload phishing content or perform social engineering scams.</li>
                <li>Launch denial-of-service (DoS) or distributed denial-of-service (DDoS) attacks.</li>
                <li>Abuse platform APIs or exceed system rate limits intentionally.</li>
                <li>Generate automated spam or coordinate unlawful activities.</li>
              </ul>
              <h3 className="text-sm font-semibold text-text-primary">2. Violations & Enforcement</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Failure to comply with this policy constitutes a material breach of our Terms and may result in immediate suspension, termination, or legal actions depending on severity.
              </p>
            </div>
          </div>
        );
      case "ai":
        return (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-bold text-text-primary border-b border-border-default pb-2">AI Usage & Disclaimer</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              AskSphere integrates advanced generative language models with Retrieval-Augmented Generation (RAG). This section explains how AI is used and the limitations involved.
            </p>
            <div className="flex flex-col gap-3 mt-2">
              <h3 className="text-sm font-semibold text-text-primary">1. RAG Architecture</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                To minimize misinformation, AskSphere uses RAG. When you ask a question, the system retrieves only the specific document segments related to your query and passes them to the AI to construct an answer based exclusively on that data.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">2. Accuracy & Hallucinations</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                Although our RAG system enforces strict boundaries, AI models can occasionally produce incomplete, inaccurate, or hallucinated responses. Users must verify critical details before acting upon AI-generated answers.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">3. No Accuracy Guarantees</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                <strong>The Unemployed Corporation</strong> makes no warranties or representations regarding the absolute correctness of AI outputs. The uploaded documents remain the ultimate and primary source of truth.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">4. Missing Information</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                If the query cannot be answered using the uploaded documents, the AI is instructed to clearly state that it cannot find the answer, rather than speculating.
              </p>
            </div>
          </div>
        );
      case "security":
        return (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-bold text-text-primary border-b border-border-default pb-2">Data Security</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              Security is at the core of AskSphere. We employ rigorous protocols to safeguard customer data.
            </p>
            <div className="flex flex-col gap-3 mt-2">
              <h3 className="text-sm font-semibold text-text-primary">1. Security Architecture</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                AskSphere incorporates multiple security layers, including:
              </p>
              <ul className="list-disc pl-5 text-xs text-text-secondary flex flex-col gap-1.5">
                <li><strong>Encrypted Transport</strong>: SSL/TLS encryption for all api communications.</li>
                <li><strong>Authentication</strong>: Secure JSON Web Tokens (JWT) for session management.</li>
                <li><strong>Role-Based Access Control</strong>: Granular permissions for workspace administrators and users.</li>
                <li><strong>Multi-Tenant Data Isolation</strong>: Physical/logical isolation of uploads, text chunks, and FAISS indices per company.</li>
                <li><strong>Secure Storage</strong>: Isolated directories on disk and localized vector databases.</li>
                <li><strong>Logs</strong>: Comprehensive access logs to monitor tenant operations.</li>
              </ul>
              <h3 className="text-sm font-semibold text-text-primary">2. Limitations & Best Practices</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                No web platform can guarantee absolute security. We urge all users to employ robust password practices and tightly secure their developer API keys to prevent unauthorized credentials access.
              </p>
            </div>
          </div>
        );
      case "copyright":
        return (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-bold text-text-primary border-b border-border-default pb-2">Copyright & Intellectual Property</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              This policy outlines the intellectual property rights associated with AskSphere.
            </p>
            <div className="flex flex-col gap-3 mt-2">
              <h3 className="text-sm font-semibold text-text-primary">1. Platform Ownership</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                The AskSphere logo, designs, branding, source code, backend algorithms, user interfaces, and technical documentation are the exclusive intellectual property of <strong>The Unemployed Corporation</strong> and are protected by applicable intellectual property laws.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">2. Customer Ownership</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                You retain complete ownership, copyright, and control of all files and text uploaded to your workspace. The Unemployed Corporation is granted only the limited processing rights necessary to parse, chunk, index, and query the files on your behalf.
              </p>
              <h3 className="text-sm font-semibold text-text-primary">3. No AI Model Training</h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                None of the customer's uploaded files, chats, or document text chunks are used to train public generative model checkpoints. Your data remains strictly isolated.
              </p>
            </div>
          </div>
        );
      case "contact":
        return (
          <div className="flex flex-col gap-4">
            <h2 className="text-lg font-bold text-text-primary border-b border-border-default pb-2">Contact & Legal Information</h2>
            <p className="text-xs text-text-secondary leading-relaxed">
              For any questions regarding legal terms, copyright concerns, or privacy policy details, please contact our team.
            </p>
            <div className="grid grid-cols-2 gap-4 mt-2 bg-bg-elevated/20 p-4 border border-border-default rounded-md text-xs">
              <div>
                <span className="font-semibold text-text-primary block">Company</span>
                <span className="text-text-secondary">The Unemployed Corporation</span>
              </div>
              <div>
                <span className="font-semibold text-text-primary block">Product</span>
                <span className="text-text-secondary">AskSphere (v1.0)</span>
              </div>
              <div>
                <span className="font-semibold text-text-primary block">Support Email</span>
                <a href="mailto:support@theunemployedcorporation.com" className="text-accent hover:underline">support@theunemployedcorporation.com</a>
              </div>
              <div>
                <span className="font-semibold text-text-primary block">Legal Email</span>
                <a href="mailto:legal@theunemployedcorporation.com" className="text-accent hover:underline">legal@theunemployedcorporation.com</a>
              </div>
              <div className="col-span-2">
                <span className="font-semibold text-text-primary block">Website</span>
                <a href="https://theunemployedcorporation.com" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">https://theunemployedcorporation.com</a>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      {/* Title */}
      <div className="flex flex-col gap-1 select-none">
        <h1 className="text-xl font-semibold text-text-primary">Settings</h1>
        <p className="text-xs text-text-secondary">Configure workspace-wide RAG models, legal terms, and appearance</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border-default select-none gap-6 text-xs font-semibold mb-2">
        <button
          type="button"
          onClick={() => setActiveTab("general")}
          className={`pb-3 border-b-2 cursor-pointer transition-interactive
            ${activeTab === "general" ? "border-accent text-accent-text" : "border-transparent text-text-secondary hover:text-text-primary"}`}
        >
          General Settings
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("legal")}
          className={`pb-3 border-b-2 cursor-pointer transition-interactive
            ${activeTab === "legal" ? "border-accent text-accent-text" : "border-transparent text-text-secondary hover:text-text-primary"}`}
        >
          Legal & Compliance
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("about")}
          className={`pb-3 border-b-2 cursor-pointer transition-interactive
            ${activeTab === "about" ? "border-accent text-accent-text" : "border-transparent text-text-secondary hover:text-text-primary"}`}
        >
          About Us
        </button>
      </div>

      {/* Active Tab rendering */}
      {activeTab === "general" && (
        <form onSubmit={handleSave} className="flex flex-col gap-8 max-w-2xl">
          {/* RAG Configuration Section */}
          <div className="p-6 bg-bg-surface border border-border-default rounded-md flex flex-col gap-5">
            <div className="flex items-center gap-3 select-none">
              <div className="p-2 rounded-full bg-accent-subtle text-accent-text border border-accent/10">
                <Sliders size={18} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-text-primary">RAG Configuration</h2>
                <p className="text-xs text-text-secondary">Tune document splitting and vector search retrieval parameters</p>
              </div>
            </div>

            <div className="flex flex-col gap-6 mt-2">
              {/* Chunk Size */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-text-primary select-none">
                  <span>Chunk Size</span>
                  <span className="font-mono text-accent">{chunkSize} chars</span>
                </div>
                <input
                  type="range"
                  min="200"
                  max="1000"
                  step="50"
                  value={chunkSize}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setChunkSize(parseInt(e.target.value))}
                  className="w-full accent-accent h-1 bg-bg-elevated rounded-lg cursor-pointer"
                />
                <p className="text-[10px] text-text-muted select-none">Maximum character length for each document chunk segment.</p>
              </div>

              {/* Chunk Overlap */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-text-primary select-none">
                  <span>Chunk Overlap</span>
                  <span className="font-mono text-accent">{chunkOverlap} chars</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="200"
                  step="25"
                  value={chunkOverlap}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setChunkOverlap(parseInt(e.target.value))}
                  className="w-full accent-accent h-1 bg-bg-elevated rounded-lg cursor-pointer"
                />
                <p className="text-[10px] text-text-muted select-none">Number of characters repeated between consecutive chunks to preserve contextual bounds.</p>
              </div>

              {/* Top K */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-text-primary select-none">
                  <span>Top K Results</span>
                  <span className="font-mono text-accent">{topK} document chunks</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={topK}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTopK(parseInt(e.target.value))}
                  className="w-full accent-accent h-1 bg-bg-elevated rounded-lg cursor-pointer"
                />
                <p className="text-[10px] text-text-muted select-none">Number of vector-matched chunks sent to the LLM to formulate answers.</p>
              </div>

              {/* Similarity Threshold */}
              <div className="flex flex-col gap-2">
                <div className="flex justify-between select-none">
                  <label htmlFor="similarity" className="text-xs font-semibold text-text-primary">
                    Cosine Similarity Threshold
                  </label>
                  <span className="text-xs font-mono text-accent select-none">{similarityThreshold}</span>
                </div>
                <input
                  id="similarity"
                  type="number"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={similarityThreshold}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSimilarityThreshold(parseFloat(e.target.value))}
                  className="w-full h-9 px-3 text-sm bg-bg-base text-text-primary border border-border-default rounded-sm outline-none focus:border-border-strong"
                />
                <p className="text-[10px] text-text-muted select-none">Minimum similarity score (0.0 to 1.0) needed for a document segment to be cited in the query context.</p>
              </div>
            </div>
          </div>

          {/* LLM Configuration Section */}
          <div className="p-6 bg-bg-surface border border-border-default rounded-md flex flex-col gap-5">
            <div className="flex items-center gap-3 select-none">
              <div className="p-2 rounded-full bg-accent-subtle text-accent-text border border-accent/10">
                <Cpu size={18} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-text-primary">LLM Configuration</h2>
                <p className="text-xs text-text-secondary">Tune generative completion parameters for Gemini 2.5 Flash</p>
              </div>
            </div>

            <div className="flex flex-col gap-6 mt-2">
              {/* Temperature */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-text-primary select-none">
                  <span>Gemini Temperature</span>
                  <span className="font-mono text-accent">{temperature}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.1"
                  value={temperature}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTemperature(parseFloat(e.target.value))}
                  className="w-full accent-accent h-1 bg-bg-elevated rounded-lg cursor-pointer"
                />
                <p className="text-[10px] text-text-muted select-none">Lower values are focused and deterministic; higher values are creative.</p>
              </div>

              {/* Max Output Tokens */}
              <Input
                id="maxTokens"
                label="Max Output Tokens"
                type="number"
                min="256"
                max="4096"
                value={maxTokens}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMaxTokens(parseInt(e.target.value))}
                helperText="Maximum length of tokens returned in the assistant's answer."
              />
            </div>
          </div>

          {/* Theme Appearance Section */}
          <div className="p-6 bg-bg-surface border border-border-default rounded-md flex flex-col gap-5">
            <div className="flex items-center gap-3 select-none">
              <div className="p-2 rounded-full bg-accent-subtle text-accent-text border border-accent/10">
                <Sun size={18} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-text-primary">Appearance</h2>
                <p className="text-xs text-text-secondary">Choose your interface display theme</p>
              </div>
            </div>

            <div className="flex items-center gap-3 select-none mt-2">
              <button
                type="button"
                onClick={() => handleThemeChange("light")}
                className={`
                  flex-1 flex items-center justify-center gap-2 py-3 px-4 border rounded-sm text-xs font-semibold transition-interactive cursor-pointer
                  ${theme === "light" 
                    ? "border-accent bg-accent-subtle/30 text-accent-text font-bold" 
                    : "border-border-default hover:bg-bg-hover hover:border-border-strong text-text-secondary"}
                `}
              >
                <Sun size={14} />
                Light
              </button>
              
              <button
                type="button"
                onClick={() => handleThemeChange("dark")}
                className={`
                  flex-1 flex items-center justify-center gap-2 py-3 px-4 border rounded-sm text-xs font-semibold transition-interactive cursor-pointer
                  ${theme === "dark" 
                    ? "border-accent bg-accent-subtle/30 text-accent-text font-bold" 
                    : "border-border-default hover:bg-bg-hover hover:border-border-strong text-text-secondary"}
                `}
              >
                <Moon size={14} />
                Dark
              </button>

              <button
                type="button"
                onClick={() => handleThemeChange("system")}
                className={`
                  flex-1 flex items-center justify-center gap-2 py-3 px-4 border rounded-sm text-xs font-semibold transition-interactive cursor-pointer
                  ${theme === "system" 
                    ? "border-accent bg-accent-subtle/30 text-accent-text font-bold" 
                    : "border-border-default hover:bg-bg-hover hover:border-border-strong text-text-secondary"}
                `}
              >
                <Laptop size={14} />
                System
              </button>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex items-center gap-4 select-none">
            <Button type="submit" loading={loading} className="w-40">
              {isSaved ? (
                <span className="flex items-center gap-1">
                  <Check size={14} />
                  Saved ✓
                </span>
              ) : (
                "Save Settings"
              )}
            </Button>
            <span className="text-xs text-text-muted leading-none">
              Changes apply to new queries only.
            </span>
          </div>
        </form>
      )}

      {activeTab === "legal" && (
        <div className="flex flex-col md:flex-row gap-6 bg-bg-surface border border-border-default rounded-md overflow-hidden min-h-[500px]">
          {/* Left Policy Selection Sidebar */}
          <div className="w-full md:w-64 border-r border-border-default bg-bg-elevated/20 p-4 flex flex-col gap-3 shrink-0 select-none">
            <Input
              id="legal-search"
              placeholder="Search documents..."
              value={legalSearch}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setLegalSearch(e.target.value)}
              prefixIcon={<Search size={13} />}
              className="text-xs"
            />
            <div className="flex flex-col gap-1 overflow-y-auto max-h-[400px]">
              {filteredPolicies.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPolicy(p.id)}
                  className={`text-left text-xs font-semibold py-2.5 px-3 rounded-xs cursor-pointer transition-interactive flex items-center gap-2
                    ${selectedPolicy === p.id 
                      ? "bg-accent text-white" 
                      : "text-text-secondary hover:bg-bg-hover hover:text-text-primary"}`}
                >
                  <FileText size={13} />
                  <span className="truncate">{p.title}</span>
                </button>
              ))}
              {filteredPolicies.length === 0 && (
                <span className="text-[10px] text-text-muted text-center py-4">No results match search</span>
              )}
            </div>
          </div>

          {/* Right Reading Layout pane */}
          <div className="flex-1 p-6 overflow-y-auto max-h-[600px] prose prose-sm text-text-primary">
            {/* Last Updated header */}
            <div className="flex items-center justify-between border-b border-border-default pb-4 mb-5 select-none">
              <button
                type="button"
                onClick={() => setActiveTab("general")}
                className="text-xs text-accent hover:underline flex items-center gap-1 cursor-pointer font-semibold"
              >
                ← Back to Settings
              </button>
              <span className="text-[10px] text-text-muted">Last Updated: June 23, 2026</span>
            </div>

            {/* Document contents renderer */}
            <div className="scroll-smooth">
              {renderPolicyContent(selectedPolicy)}
            </div>
          </div>
        </div>
      )}

      {activeTab === "about" && (
        <div className="p-6 bg-bg-surface border border-border-default rounded-md flex flex-col gap-6 items-center justify-center text-center min-h-[400px] relative select-none">
          <div className="flex flex-col gap-2">
            <h2 className="text-xl font-bold text-text-primary">The Unemployed Corporation</h2>
            <p className="text-xs text-accent font-semibold">AskSphere v1.0</p>
          </div>
          <p className="text-xs text-text-secondary max-w-md leading-relaxed">
            AskSphere is built to solve internal document fragmentation. Designed by The Unemployed Corporation, it serves as a secure, company-isolated AI workspace providing instant, grounded retrieval queries and interactive widget integrations for modern organizations.
          </p>
          <div className="flex items-center gap-4 text-[10px] font-semibold text-text-muted mt-4">
            <span>Build: Production Stable</span>
            <span>•</span>
            <span>Date: June 2026</span>
          </div>
          <div className="absolute bottom-4 left-0 right-0 flex justify-center text-xs text-text-muted">
            29.04 ❤️
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
