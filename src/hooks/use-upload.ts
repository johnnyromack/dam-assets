"use client";

import { useState, useCallback } from "react";

interface UploadFile {
  id: string;
  file: File;
  progress: number;
  status: "pending" | "uploading" | "processing" | "done" | "error";
  error?: string;
  assetId?: string;
}

export function useUpload() {
  const [files, setFiles] = useState<UploadFile[]>([]);

  const updateFile = useCallback((id: string, updates: Partial<UploadFile>) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...updates } : f))
    );
  }, []);

  const uploadFile = useCallback(
    async (uploadFile: UploadFile, folderId?: string) => {
      try {
        updateFile(uploadFile.id, { status: "uploading", progress: 0 });

        // 1. Get presigned URL
        const presignRes = await fetch("/api/upload/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filename: uploadFile.file.name,
            contentType: uploadFile.file.type,
            fileSize: uploadFile.file.size,
            folderId,
          }),
        });

        if (!presignRes.ok) throw new Error("Falha ao obter URL de upload");

        const { presignedUrl, assetId } = await presignRes.json();

        // 2. Upload directly to S3
        const xhr = new XMLHttpRequest();

        await new Promise<void>((resolve, reject) => {
          xhr.upload.addEventListener("progress", (e) => {
            if (e.lengthComputable) {
              const progress = Math.round((e.loaded / e.total) * 100);
              updateFile(uploadFile.id, { progress });
            }
          });

          xhr.addEventListener("load", () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
            } else {
              reject(new Error(`Upload failed: ${xhr.status}`));
            }
          });

          xhr.addEventListener("error", () => reject(new Error("Upload failed")));

          xhr.open("PUT", presignedUrl);
          xhr.setRequestHeader("Content-Type", uploadFile.file.type);
          xhr.send(uploadFile.file);
        });

        // 3. Confirm upload
        updateFile(uploadFile.id, { status: "processing", progress: 100 });

        const confirmRes = await fetch("/api/upload/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assetId, s3Key: "" }),
        });

        if (!confirmRes.ok) throw new Error("Falha ao confirmar upload");

        updateFile(uploadFile.id, {
          status: "done",
          progress: 100,
          assetId,
        });
      } catch (error) {
        updateFile(uploadFile.id, {
          status: "error",
          error: error instanceof Error ? error.message : "Erro no upload",
        });
      }
    },
    [updateFile]
  );

  const addFiles = useCallback(
    (newFiles: File[], folderId?: string) => {
      const uploadFiles: UploadFile[] = newFiles.map((file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        progress: 0,
        status: "pending" as const,
      }));

      setFiles((prev) => [...prev, ...uploadFiles]);

      // Start uploads
      uploadFiles.forEach((f) => uploadFile(f, folderId));
    },
    [uploadFile]
  );

  const removeFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const clearCompleted = useCallback(() => {
    setFiles((prev) => prev.filter((f) => f.status !== "done"));
  }, []);

  return {
    files,
    addFiles,
    removeFile,
    clearCompleted,
    isUploading: files.some((f) => f.status === "uploading" || f.status === "processing"),
  };
}
