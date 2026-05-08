"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileType, Loader2 } from "lucide-react";
import { useUploadSvg } from "@/hooks/use-templates";
import { toast } from "sonner";

interface SvgUploadProps {
  onUploaded: (data: { s3SvgKey: string; svgContent: string }) => void;
}

export function SvgUpload({ onUploaded }: SvgUploadProps) {
  const uploadSvg = useUploadSvg();

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;

      if (!file.name.endsWith(".svg") && file.type !== "image/svg+xml") {
        toast.error("Apenas arquivos SVG são permitidos");
        return;
      }

      try {
        const result = await uploadSvg.mutateAsync(file);
        onUploaded(result);
        toast.success("SVG carregado com sucesso");
      } catch {
        toast.error("Erro ao carregar SVG");
      }
    },
    [uploadSvg, onUploaded]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/svg+xml": [".svg"] },
    maxFiles: 1,
    disabled: uploadSvg.isPending,
  });

  return (
    <div
      {...getRootProps()}
      className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 cursor-pointer transition-colors ${
        isDragActive
          ? "border-primary bg-primary/5"
          : "border-muted-foreground/25 hover:border-primary/50"
      }`}
    >
      <input {...getInputProps()} />
      {uploadSvg.isPending ? (
        <>
          <Loader2 className="mb-4 h-12 w-12 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Enviando SVG...</p>
        </>
      ) : (
        <>
          <FileType className="mb-4 h-12 w-12 text-muted-foreground" />
          <p className="mb-1 text-sm font-medium">
            {isDragActive ? "Solte o arquivo SVG aqui" : "Arraste um arquivo SVG ou clique para selecionar"}
          </p>
          <p className="text-xs text-muted-foreground">
            Apenas arquivos .svg
          </p>
        </>
      )}
    </div>
  );
}
