"use client";

import { Dropzone } from "@/components/upload/dropzone";
import { UploadProgress } from "@/components/upload/upload-progress";
import { useUpload } from "@/hooks/use-upload";

export default function UploadPage() {
  const { files, addFiles, removeFile, clearCompleted, isUploading } =
    useUpload();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Upload de Assets</h1>
        <p className="text-muted-foreground">
          Arraste seus arquivos ou clique para selecionar
        </p>
      </div>

      <Dropzone onFilesAdded={addFiles} disabled={isUploading} />

      <UploadProgress
        files={files}
        onRemove={removeFile}
        onClearCompleted={clearCompleted}
      />
    </div>
  );
}
