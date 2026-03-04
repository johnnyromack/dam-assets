"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { cn } from "@/lib/utils";
import { Upload, Cloud } from "lucide-react";
import { MAX_FILE_SIZE } from "@/lib/upload";

interface DropzoneProps {
  onFilesAdded: (files: File[]) => void;
  disabled?: boolean;
  className?: string;
}

export function Dropzone({ onFilesAdded, disabled, className }: DropzoneProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      onFilesAdded(acceptedFiles);
    },
    [onFilesAdded]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    disabled,
    maxSize: MAX_FILE_SIZE,
    multiple: true,
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "relative flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 transition-colors",
        isDragActive
          ? "border-primary bg-primary/5"
          : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50",
        disabled && "cursor-not-allowed opacity-50",
        className
      )}
    >
      <input {...getInputProps()} />
      <div className="flex flex-col items-center gap-4 text-center">
        {isDragActive ? (
          <>
            <Cloud className="h-12 w-12 text-primary animate-bounce" />
            <p className="text-lg font-medium text-primary">
              Solte os arquivos aqui
            </p>
          </>
        ) : (
          <>
            <Upload className="h-12 w-12 text-muted-foreground" />
            <div>
              <p className="text-lg font-medium">
                Arraste arquivos ou clique para selecionar
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Suporta imagens, vídeos, documentos e áudios (até 500MB)
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
