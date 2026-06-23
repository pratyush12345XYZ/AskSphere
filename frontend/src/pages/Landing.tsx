import React from "react";
import { Link } from "react-router-dom";
import { Shield, Zap, Cpu, Sparkles, ArrowRight } from "lucide-react";

export const Landing: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-bg-base text-text-primary">
      {/* Navigation */}
      <header className="h-16 flex items-center justify-between px-6 md:px-12 border-b border-border-default bg-bg-surface/50 backdrop-blur-sm fixed top-0 left-0 right-0 z-40 select-none">
        <span className="text-lg font-bold tracking-tight text-text-primary">
          AskSphere
        </span>
        <div className="flex items-center gap-4">
          <Link 
            to="/login" 
            className="text-sm font-medium text-text-secondary hover:text-text-primary transition-interactive"
          >
            Login
          </Link>
          <Link 
            to="/signup" 
            className="px-3.5 py-1.5 text-xs font-semibold bg-accent hover:bg-accent-hover text-white rounded-sm transition-interactive border border-accent"
          >
            Sign Up
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center px-6 pt-32 pb-16 text-center max-w-4xl mx-auto">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-accent-subtle text-accent-text rounded-xs border border-accent/10 mb-6 select-none animate-pulse">
          <Sparkles size={12} />
          <span>Enterprise-Grade RAG Platform</span>
        </div>
        
        <h1 className="text-3xl md:text-5xl font-semibold tracking-tight leading-tight text-text-primary mb-6">
          Your company's knowledge base,<br/>
          powered by secure AI.
        </h1>
        
        <p className="text-base md:text-lg text-text-secondary max-w-2xl leading-relaxed mb-8">
          Upload manuals, SOPs, policy guidelines, or HR documents. Instantly query your files with verifiable source citations, isolated per workspace.
        </p>

        <div className="flex items-center gap-4 mb-16">
          <Link
            to="/signup"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-base font-semibold bg-accent hover:bg-accent-hover text-white rounded-sm transition-interactive border border-accent"
          >
            Get Started
            <ArrowRight size={16} />
          </Link>
          <Link
            to="/login"
            className="px-5 py-2.5 text-base font-semibold bg-bg-surface text-text-primary border border-border-default hover:bg-bg-hover hover:border-border-strong rounded-sm transition-interactive"
          >
            Access Workspace
          </Link>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-left">
          {/* Feature 1 */}
          <div className="p-6 bg-bg-surface border border-border-default rounded-md">
            <h3 className="text-base font-semibold text-text-primary mb-2">
              Multi-Tenant Security
            </h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              Every organization gets a dedicated workspace. Documents, chats, FAISS vector stores, and settings are strictly isolated.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="p-6 bg-bg-surface border border-border-default rounded-md">
            <h3 className="text-base font-semibold text-text-primary mb-2">
              Async Document Ingestion
            </h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              Upload PDF, DOCX, TXT, or MD documents. Our sentence-aware background worker indexes, embeds, and publishes files seamlessly.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="p-6 bg-bg-surface border border-border-default rounded-md">
            <h3 className="text-base font-semibold text-text-primary mb-2">
              Widget Embed & API Keys
            </h3>
            <p className="text-xs text-text-secondary leading-relaxed">
              Generate developer API keys to query the RAG system externally, or copy-paste our JS widget script to add chat capabilities to your internal websites.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="h-16 flex items-center justify-between px-6 md:px-12 border-t border-border-default text-xs text-text-muted select-none">
        <span>© 2026 AskSphere Inc. All rights reserved.</span>
        <span>Secure Enterprise RAG</span>
      </footer>
    </div>
  );
};
export default Landing;
