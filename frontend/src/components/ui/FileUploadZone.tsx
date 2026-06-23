import React, { useRef, useState } from "react";
import { Upload, File, AlertCircle } from "lucide-react";

interface FileUploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  isUploading?: boolean;
  uploadProgress?: Record<string, number>;
  /** If true the zone only emits files but does NOT trigger upload (controlled mode) */
  pickOnly?: boolean;
}

const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"];
const MAX_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

export const FileUploadZone: React.FC<FileUploadZoneProps> = ({
  onFilesSelected,
  isUploading = false,
  uploadProgress = {},
  pickOnly = false,
}) => {
  const [isDragActive, setIsDragActive] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateAndFilterFiles = (fileList: FileList | null): File[] => {
    setValidationError(null);
    if (!fileList) return [];

    const validFiles: File[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();

      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        setValidationError(
          `Invalid file format: "${file.name}". Only PDF, DOCX, TXT, and MD are supported.`
        );
        return [];
      }

      if (file.size > MAX_SIZE_BYTES) {
        setValidationError(
          `File size limit exceeded: "${file.name}" is over 50MB.`
        );
        return [];
      }

      validFiles.push(file);
    }
    return validFiles;
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    const files = validateAndFilterFiles(e.dataTransfer.files);
    if (files.length > 0) onFilesSelected(files);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = validateAndFilterFiles(e.target.files);
    if (files.length > 0) onFilesSelected(files);
    // Reset so the same file can be re-selected
    e.target.value = "";
  };

  const triggerFileInput = () => fileInputRef.current?.click();

  return (
    <div className="flex flex-col gap-4">
      {/* Drop Zone Area */}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={triggerFileInput}
        className={`
          border-2 border-dashed rounded-lg p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-interactive
          ${isDragActive ? "border-accent bg-accent-subtle/30" : "border-border-default hover:border-border-strong hover:bg-bg-elevated/40"}
          ${isUploading ? "pointer-events-none opacity-60" : ""}
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          onChange={handleFileChange}
          disabled={isUploading}
        />
        <div className="p-3 rounded-full bg-bg-elevated text-text-secondary border border-border-default">
          <Upload size={20} />
        </div>
        <div className="flex flex-col items-center text-center">
          <p className="text-base font-medium text-text-primary">
            Drag &amp; drop files here, or click to browse
          </p>
          <p className="text-xs text-text-secondary mt-1">
            Accepts PDF, DOCX, TXT, and Markdown (Max 50MB per file)
          </p>
        </div>
      </div>

      {/* Validation Errors */}
      {validationError && (
        <div className="flex items-center gap-2 p-3 text-xs font-medium bg-danger/10 text-danger border border-danger/20 rounded-xs">
          <AlertCircle size={14} className="shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Active Uploading Status Lists — only shown when NOT in pickOnly mode */}
      {!pickOnly && isUploading && Object.keys(uploadProgress).length > 0 && (
        <div className="flex flex-col gap-2.5 p-4 border border-border-default rounded-xs bg-bg-surface">
          <h4 className="text-xs font-semibold text-text-primary uppercase tracking-wider">
            Uploading Files
          </h4>
          <div className="flex flex-col gap-3">
            {Object.entries(uploadProgress).map(([filename, progress]) => (
              <div key={filename} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-text-primary truncate max-w-[200px] flex items-center gap-1.5">
                    <File size={12} className="text-text-secondary shrink-0" />
                    {filename}
                  </span>
                  <span className="text-text-secondary shrink-0">{progress}%</span>
                </div>
                <div className="w-full h-0.5 bg-bg-elevated rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent transition-all duration-150 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
export default FileUploadZone;
