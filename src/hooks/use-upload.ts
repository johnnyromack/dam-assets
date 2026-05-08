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

function detectMimeType(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  const mimeMap: Record<string, string> = {
    svg: "image/svg+xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    pdf: "application/pdf",
    mp4: "video/mp4",
    mp3: "audio/mpeg",
    mov: "video/quicktime",
    webm: "video/webm",
    ogg: "audio/ogg",
    wav: "audio/wav",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    tiff: "image/tiff",
    tif: "image/tiff",
    bmp: "image/bmp",
  };
  return mimeMap[ext || ""] || "application/octet-stream";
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
        const contentType = detectMimeType(uploadFile.file);
        const presignRes = await fetch("/api/upload/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filename: uploadFile.file.name,
            contentType,
            fileSize: uploadFile.file.size,
            folderId,
          }),
        });

        if (!presignRes.ok) {
          const err = await presignRes.json().catch(() => ({}));
          throw new Error(err.error || `Presign failed: ${presignRes.status}`);
        }

        const { presignedUrl, assetId, s3Key } = await presignRes.json();

        // 2. Upload directly to S3 using fetch (simpler, better CORS)
        updateFile(uploadFile.id, { progress: 10 });

        const uploadResponse = await fetch(presignedUrl, {
          method: "PUT",
          headers: { "Content-Type": contentType },
          body: uploadFile.file,
        });

        if (!uploadResponse.ok) {
          throw new Error(`Upload para S3 falhou: ${uploadResponse.status}`);
        }

        // 3. Confirm upload
        updateFile(uploadFile.id, { status: "processing", progress: 90 });

        const confirmRes = await fetch("/api/upload/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assetId }),
        });

        if (!confirmRes.ok) {
          const err = await confirmRes.json().catch(() => ({}));
          throw new Error(err.error || `Confirm failed: ${confirmRes.status}`);
        }

        updateFile(uploadFile.id, {
          status: "done",
          progress: 100,
          assetId,
        });
      } catch (error) {
        console.error("Upload error:", error);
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
