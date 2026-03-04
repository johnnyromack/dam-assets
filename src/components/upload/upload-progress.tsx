"use client";

import { Button } from "@/components/ui/button";
import { formatFileSize } from "@/lib/upload";
import { CheckCircle2, XCircle, Loader2, X, FileIcon } from "lucide-react";

interface UploadFile {
  id: string;
  file: File;
  progress: number;
  status: "pending" | "uploading" | "processing" | "done" | "error";
  error?: string;
}

interface UploadProgressProps {
  files: UploadFile[];
  onRemove: (id: string) => void;
  onClearCompleted: () => void;
}

export function UploadProgress({
  files,
  onRemove,
  onClearCompleted,
}: UploadProgressProps) {
  if (files.length === 0) return null;

  const completedCount = files.filter((f) => f.status === "done").length;
  const hasCompleted = completedCount > 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">
          Uploads ({completedCount}/{files.length} completos)
        </h3>
        {hasCompleted && (
          <Button variant="ghost" size="sm" onClick={onClearCompleted}>
            Limpar completos
          </Button>
        )}
      </div>

      <div className="space-y-2">
        {files.map((file) => (
          <div
            key={file.id}
            className="flex items-center gap-3 rounded-md border p-3"
          >
            <FileIcon className="h-8 w-8 shrink-0 text-muted-foreground" />

            <div className="flex-1 min-w-0">
              <p className="truncate text-sm font-medium">{file.file.name}</p>
              <p className="text-xs text-muted-foreground">
                {formatFileSize(file.file.size)}
              </p>

              {(file.status === "uploading" || file.status === "processing") && (
                <div className="mt-1 h-1.5 w-full rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${file.progress}%` }}
                  />
                </div>
              )}

              {file.status === "error" && (
                <p className="mt-1 text-xs text-destructive">{file.error}</p>
              )}
            </div>

            <div className="shrink-0">
              {file.status === "uploading" && (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              )}
              {file.status === "processing" && (
                <Loader2 className="h-5 w-5 animate-spin text-amber-500" />
              )}
              {file.status === "done" && (
                <CheckCircle2 className="h-5 w-5 text-green-500" />
              )}
              {file.status === "error" && (
                <XCircle className="h-5 w-5 text-destructive" />
              )}
              {(file.status === "done" || file.status === "error") && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => onRemove(file.id)}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
