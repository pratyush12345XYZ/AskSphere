import React, { useState } from "react";
import { Search, Upload, Edit, Trash2, File, HelpCircle, FileText, Scale, Building2, ChevronRight, ArrowLeft } from "lucide-react";
import { useDocuments } from "../hooks/useDocuments";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Badge } from "../components/ui/Badge";
import { Modal } from "../components/ui/Modal";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { FileUploadZone } from "../components/ui/FileUploadZone";
import { formatBytes, formatDate } from "../utils/formatters";
import type { Document } from "../types";

// ─── Document type options ─────────────────────────────────────────────────
const DOC_TYPES = [
  { value: "pdf",  label: "PDF",      ext: ".pdf",  icon: "📄" },
  { value: "docx", label: "DOCX",     ext: ".docx", icon: "📝" },
  { value: "txt",  label: "TXT",      ext: ".txt",  icon: "📃" },
  { value: "md",   label: "Markdown", ext: ".md",   icon: "🗒️" },
];

// ─── Document category options ─────────────────────────────────────────────
const DOC_CATEGORIES = [
  {
    value: "legal",
    label: "Legal Document",
    description: "Contracts, NDAs, terms, compliance, court filings",
    Icon: Scale,
    color: "text-amber-400",
    bg: "bg-amber-400/10 border-amber-400/30",
    activeBg: "bg-amber-400/20 border-amber-400/60",
  },
  {
    value: "company",
    label: "Company Document",
    description: "HR policies, SOPs, meeting notes, internal memos",
    Icon: Building2,
    color: "text-violet-400",
    bg: "bg-violet-400/10 border-violet-400/30",
    activeBg: "bg-violet-400/20 border-violet-400/60",
  },
];

// ─── Upload wizard state ───────────────────────────────────────────────────
type UploadStep = "pick" | "meta" | "uploading";

interface UploadMeta {
  displayName: string;
  docType: string;
  category: string;
}

// ─── Upload progress bar (inline) ─────────────────────────────────────────
const ProgressBar: React.FC<{ progress: number; filename: string }> = ({
  progress,
  filename,
}) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex items-center justify-between text-xs font-medium">
      <span className="text-text-primary truncate max-w-[240px] flex items-center gap-1.5">
        <File size={12} className="text-text-secondary shrink-0" />
        {filename}
      </span>
      <span className="text-text-secondary shrink-0">{progress}%</span>
    </div>
    <div className="w-full h-1 bg-bg-elevated rounded-full overflow-hidden">
      <div
        className="h-full bg-accent transition-all duration-150 ease-out rounded-full"
        style={{ width: `${progress}%` }}
      />
    </div>
  </div>
);

// ─── Main Documents page ───────────────────────────────────────────────────
export const Documents: React.FC = () => {
  const {
    documents,
    loading,
    isUploading,
    uploadProgress,
    uploadDocuments,
    renameDocument,
    deleteDocument,
  } = useDocuments();

  const [searchQuery, setSearchQuery] = useState("");

  // Upload wizard
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadStep, setUploadStep] = useState<UploadStep>("pick");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadMeta, setUploadMeta] = useState<UploadMeta>({
    displayName: "",
    docType: "",
    category: "",
  });
  const [metaErrors, setMetaErrors] = useState<Partial<UploadMeta>>({});

  // Rename dialog
  const [renameDocId, setRenameDocId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);

  // Delete dialog
  const [deleteDocId, setDeleteDocId] = useState<number | null>(null);
  const [deleteDocName, setDeleteDocName] = useState("");
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // ── Filtered list ──────────────────────────────────────────────────────
  const filteredDocs = documents.filter((doc: Document) =>
    doc.filename.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getStatusVariant = (status: string) => {
    switch (status) {
      case "Ready":    return "success";
      case "Failed":   return "danger";
      case "Indexing": return "info";
      default:         return "warning";
    }
  };

  // ── Upload wizard helpers ───────────────────────────────────────────────
  const openUploadModal = () => {
    setUploadStep("pick");
    setPendingFiles([]);
    setUploadMeta({ displayName: "", docType: "", category: "" });
    setMetaErrors({});
    setIsUploadModalOpen(true);
  };

  const closeUploadModal = () => {
    if (isUploading) return;
    setIsUploadModalOpen(false);
  };

  /** Step 1 → Step 2: files selected */
  const handleFilePicked = (files: File[]) => {
    // Auto-fill display name from first file (strip extension)
    const firstName = files[0].name.replace(/\.[^/.]+$/, "");
    // Auto-detect doc type from extension
    const ext = files[0].name.substring(files[0].name.lastIndexOf(".")).toLowerCase();
    const matchedType = DOC_TYPES.find((t) => t.ext === ext)?.value ?? "";

    setPendingFiles(files);
    setUploadMeta({
      displayName: firstName,
      docType: matchedType,
      category: "",
    });
    setMetaErrors({});
    setUploadStep("meta");
  };

  /** Validate the meta form */
  const validateMeta = (): boolean => {
    const errors: Partial<UploadMeta> = {};
    if (!uploadMeta.displayName.trim()) errors.displayName = "Name is required";
    if (!uploadMeta.docType) errors.docType = "Please select a file type";
    if (!uploadMeta.category) errors.category = "Please select a category";
    setMetaErrors(errors);
    return Object.keys(errors).length === 0;
  };

  /** Step 2 → upload */
  const handleConfirmUpload = async () => {
    if (!validateMeta()) return;
    setUploadStep("uploading");
    // Rename the File objects' names if a custom display name was provided
    const renamedFiles = pendingFiles.map((file) => {
      const ext = file.name.substring(file.name.lastIndexOf("."));
      const newName = uploadMeta.displayName.trim()
        ? `${uploadMeta.displayName.trim()}${ext}`
        : file.name;
      return newName === file.name ? file : new File([file], newName, { type: file.type });
    });
    await uploadDocuments(renamedFiles, uploadMeta.category);
    setIsUploadModalOpen(false);
  };

  // ── Rename helpers ─────────────────────────────────────────────────────
  const openRenameModal = (id: number, currentName: string) => {
    setRenameDocId(id);
    setRenameValue(currentName);
    setIsRenameModalOpen(true);
  };

  const handleRename = async () => {
    if (renameDocId && renameValue.trim()) {
      await renameDocument(renameDocId, renameValue.trim());
      setIsRenameModalOpen(false);
    }
  };

  // ── Delete helpers ─────────────────────────────────────────────────────
  const openDeleteDialog = (id: number, name: string) => {
    setDeleteDocId(id);
    setDeleteDocName(name);
    setIsDeleteOpen(true);
  };

  const handleDelete = async () => {
    if (deleteDocId) {
      await deleteDocument(deleteDocId);
      setIsDeleteOpen(false);
    }
  };

  // ── Modal title per step ───────────────────────────────────────────────
  const uploadModalTitle =
    uploadStep === "pick"
      ? "Upload Documents"
      : uploadStep === "meta"
      ? "Document Details"
      : "Uploading…";

  // ──────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-6">
      {/* Title block */}
      <div className="flex items-start justify-between select-none">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-text-primary">Documents</h1>
          <p className="text-xs text-text-secondary">Upload and manage files in your knowledge base</p>
        </div>
        <Button
          variant="primary"
          onClick={openUploadModal}
          className="flex items-center gap-2"
        >
          <Upload size={14} />
          Upload Documents
        </Button>
      </div>

      {/* Search toolbar */}
      <div className="flex items-center gap-4">
        <div className="max-w-md w-full">
          <Input
            id="search"
            placeholder="Search documents by name..."
            value={searchQuery}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
            prefixIcon={<Search size={14} />}
          />
        </div>
      </div>

      {/* Main Table Area */}
      <div className="bg-bg-surface border border-border-default rounded-md overflow-hidden">
        {loading && documents.length === 0 ? (
          <div className="p-8 text-center text-xs text-text-secondary select-none">
            Loading your files...
          </div>
        ) : filteredDocs.length === 0 ? (
          // Empty State
          <div className="py-16 px-4 flex flex-col items-center justify-center text-center gap-4 select-none">
            <svg
              className="w-16 h-16 text-text-muted"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 13h6m-3-3v6m-9 1V4a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"
              />
            </svg>
            <div className="flex flex-col items-center">
              <h3 className="text-base font-medium text-text-primary">
                {searchQuery ? "No matching documents" : "No documents uploaded yet"}
              </h3>
              <p className="text-xs text-text-secondary max-w-[280px] mt-1 leading-relaxed">
                {searchQuery
                  ? "Try checking your spelling or search for another file name."
                  : "Upload PDF, DOCX, TXT, or Markdown files to populate your knowledge base."}
              </p>
            </div>
            {!searchQuery && (
              <Button variant="secondary" onClick={openUploadModal} className="mt-2">
                Upload your first file
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-default bg-bg-elevated/40 text-text-secondary text-xs select-none">
                  <th className="p-3 font-medium">Name</th>
                  <th className="p-3 font-medium">Category</th>
                  <th className="p-3 font-medium">Size</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Uploaded</th>
                  <th className="p-3 font-medium text-right pr-6">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.map((doc: Document) => (
                  <tr
                    key={doc.id}
                    className="border-b border-border-default last:border-0 hover:bg-bg-hover/10 text-xs"
                  >
                    <td className="p-3 font-medium text-text-primary flex items-center gap-2 truncate max-w-[300px]">
                      <File size={14} className="text-text-secondary shrink-0" />
                      <span className="truncate">{doc.filename}</span>
                    </td>
                    <td className="p-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold
                        ${doc.category === "legal" 
                          ? "bg-amber-400/10 text-amber-400 border border-amber-400/20" 
                          : "bg-violet-400/10 text-violet-400 border border-violet-400/20"
                        }`}
                      >
                        {doc.category === "legal" ? "Legal" : "Company"}
                      </span>
                    </td>
                    <td className="p-3 text-text-secondary">{formatBytes(doc.size_bytes)}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        <Badge variant={getStatusVariant(doc.status)}>{doc.status}</Badge>
                        {doc.status === "Failed" && doc.error_message && (
                          <div className="group relative">
                            <HelpCircle size={12} className="text-danger cursor-help" />
                            <div className="absolute left-1/2 -translate-x-1/2 bottom-5 hidden group-hover:block z-50 bg-black text-white text-[10px] p-2 rounded-xs max-w-xs shadow-md border border-border-strong select-none">
                              {doc.error_message}
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-text-secondary">{formatDate(doc.created_at)}</td>
                    <td className="p-3 text-right pr-6">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => openRenameModal(doc.id, doc.filename)}
                          className="p-1 rounded-xs hover:bg-bg-hover text-text-secondary hover:text-text-primary transition-interactive cursor-pointer"
                          title="Rename file"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => openDeleteDialog(doc.id, doc.filename)}
                          className="p-1 rounded-xs hover:bg-bg-hover text-text-secondary hover:text-danger transition-interactive cursor-pointer"
                          title="Delete file"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Upload Modal (3-step wizard) ───────────────────────────────── */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={closeUploadModal}
        title={uploadModalTitle}
        maxWidth="md"
      >
        {/* ── Step indicator ── */}
        {uploadStep !== "uploading" && (
          <div className="flex items-center gap-2 mb-5 select-none">
            {["pick", "meta"].map((step, idx) => (
              <React.Fragment key={step}>
                <div className="flex items-center gap-1.5">
                  <div
                    className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center transition-colors
                      ${uploadStep === step || (step === "pick" && uploadStep === "meta")
                        ? "bg-accent text-white"
                        : "bg-bg-elevated text-text-muted border border-border-default"
                      }`}
                  >
                    {idx + 1}
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      uploadStep === step ? "text-text-primary" : "text-text-muted"
                    }`}
                  >
                    {step === "pick" ? "Select File" : "Document Details"}
                  </span>
                </div>
                {idx < 1 && (
                  <ChevronRight size={12} className="text-text-muted shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        )}

        {/* ── STEP 1: File picker ── */}
        {uploadStep === "pick" && (
          <FileUploadZone
            onFilesSelected={handleFilePicked}
            pickOnly
          />
        )}

        {/* ── STEP 2: Metadata form ── */}
        {uploadStep === "meta" && (
          <div className="flex flex-col gap-5">
            {/* Selected file preview */}
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-md bg-bg-elevated border border-border-default text-xs">
              <FileText size={13} className="text-accent shrink-0" />
              <span className="text-text-primary font-medium truncate">{pendingFiles[0]?.name}</span>
              <span className="text-text-muted ml-auto shrink-0">{formatBytes(pendingFiles[0]?.size ?? 0)}</span>
            </div>

            {/* Document display name */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-primary" htmlFor="upload-name">
                Document Name <span className="text-danger">*</span>
              </label>
              <input
                id="upload-name"
                type="text"
                value={uploadMeta.displayName}
                onChange={(e) =>
                  setUploadMeta((m) => ({ ...m, displayName: e.target.value }))
                }
                placeholder="e.g. Employee Handbook 2026"
                className={`w-full bg-bg-elevated border rounded-md px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-accent transition-colors
                  ${metaErrors.displayName ? "border-danger" : "border-border-default focus:border-accent"}`}
              />
              {metaErrors.displayName && (
                <p className="text-[11px] text-danger">{metaErrors.displayName}</p>
              )}
            </div>

            {/* Document file type */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-primary">
                File Type <span className="text-danger">*</span>
              </label>
              <div className="grid grid-cols-4 gap-2">
                {DOC_TYPES.map((type) => (
                  <button
                    key={type.value}
                    type="button"
                    onClick={() =>
                      setUploadMeta((m) => ({ ...m, docType: type.value }))
                    }
                    className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-md border text-center transition-all cursor-pointer
                      ${uploadMeta.docType === type.value
                        ? "border-accent bg-accent/10 text-accent"
                        : "border-border-default bg-bg-elevated text-text-secondary hover:border-border-strong hover:bg-bg-hover/30"
                      }`}
                  >
                    <span className="text-lg leading-none">{type.icon}</span>
                    <span className="text-[11px] font-semibold">{type.label}</span>
                  </button>
                ))}
              </div>
              {metaErrors.docType && (
                <p className="text-[11px] text-danger">{metaErrors.docType}</p>
              )}
            </div>

            {/* Document category */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-text-primary">
                Document Category <span className="text-danger">*</span>
              </label>
              <div className="flex flex-col gap-2">
                {DOC_CATEGORIES.map((cat) => {
                  const isActive = uploadMeta.category === cat.value;
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() =>
                        setUploadMeta((m) => ({ ...m, category: cat.value }))
                      }
                      className={`flex items-center gap-3 px-4 py-3 rounded-md border text-left transition-all cursor-pointer w-full
                        ${isActive ? cat.activeBg : cat.bg}
                        hover:opacity-90`}
                    >
                      <cat.Icon
                        size={18}
                        className={`${cat.color} shrink-0`}
                      />
                      <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                        <span className={`text-xs font-semibold ${isActive ? cat.color : "text-text-primary"}`}>
                          {cat.label}
                        </span>
                        <span className="text-[11px] text-text-secondary leading-relaxed truncate">
                          {cat.description}
                        </span>
                      </div>
                      {/* Indicator dot */}
                      <div
                        className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 transition-all
                          ${isActive ? `border-current ${cat.color} bg-current/30` : "border-border-strong bg-transparent"}`}
                      />
                    </button>
                  );
                })}
              </div>
              {metaErrors.category && (
                <p className="text-[11px] text-danger">{metaErrors.category}</p>
              )}
            </div>

            {/* Actions */}
            <div className="flex justify-between gap-3 pt-1">
              <Button
                variant="secondary"
                onClick={() => setUploadStep("pick")}
                className="flex items-center gap-1.5"
              >
                <ArrowLeft size={13} />
                Back
              </Button>
              <Button
                variant="primary"
                onClick={handleConfirmUpload}
                className="flex items-center gap-2"
              >
                Upload Document
                <Upload size={13} />
              </Button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Uploading progress ── */}
        {uploadStep === "uploading" && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 p-4 border border-border-default rounded-md bg-bg-surface">
              <h4 className="text-xs font-semibold text-text-primary uppercase tracking-wider">
                Uploading &amp; Processing
              </h4>
              <div className="flex flex-col gap-3">
                {Object.entries(uploadProgress).length > 0 ? (
                  Object.entries(uploadProgress).map(([filename, progress]) => (
                    <ProgressBar key={filename} filename={filename} progress={progress} />
                  ))
                ) : (
                  pendingFiles.map((f) => (
                    <ProgressBar key={f.name} filename={f.name} progress={0} />
                  ))
                )}
              </div>
            </div>
            <p className="text-xs text-text-muted text-center select-none">
              Please wait — the document is being uploaded and indexed. This may take up to 30 seconds.
            </p>
          </div>
        )}
      </Modal>

      {/* ── Rename Modal ──────────────────────────────────────────────────── */}
      <Modal
        isOpen={isRenameModalOpen}
        onClose={() => setIsRenameModalOpen(false)}
        title="Rename Document"
        maxWidth="sm"
      >
        <div className="flex flex-col gap-4">
          <Input
            id="rename"
            label="Document Name"
            value={renameValue}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRenameValue(e.target.value)}
            required
          />
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setIsRenameModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleRename} disabled={!renameValue.trim()}>
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>

      {/* ── Delete Confirmation ───────────────────────────────────────────── */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete Document"
        description={`Are you sure you want to delete "${deleteDocName}"? This action is permanent and will remove all associated vectors from the search index.`}
      />
    </div>
  );
};
export default Documents;
