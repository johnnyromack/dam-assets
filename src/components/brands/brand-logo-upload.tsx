"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Button } from "@/components/ui/button";
import { Upload, Loader2, Trash2, ImageIcon } from "lucide-react";
import { toast } from "sonner";

interface BrandLogoUploadProps {
  brandId: string;
  currentLogoKey: string | null;
  onUploaded: () => void;
}

export function BrandLogoUpload({ brandId, currentLogoKey, onUploaded }: BrandLogoUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const onDrop = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;

      setUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch(`/api/brands/${brandId}/logo`, {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Erro no upload");
        }

        toast.success("Logo atualizado!");
        onUploaded();
      } catch (err: any) {
        toast.error(err.message || "Erro ao enviar logo");
      } finally {
        setUploading(false);
      }
    },
    [brandId, onUploaded]
  );

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/brands/${brandId}/logo`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erro");
      toast.success("Logo removido");
      onUploaded();
    } catch {
      toast.error("Erro ao remover logo");
    } finally {
      setDeleting(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/png": [".png"],
      "image/jpeg": [".jpg", ".jpeg"],
      "image/svg+xml": [".svg"],
      "image/webp": [".webp"],
    },
    maxFiles: 1,
    disabled: uploading,
  });

  return (
    <div className="space-y-3">
      {currentLogoKey ? (
        <div className="flex items-start gap-4">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg border bg-muted">
            <img
              src={`/api/brands/${brandId}/logo?t=${Date.now()}`}
              alt="Logo da marca"
              className="h-full w-full object-contain p-2"
            />
          </div>
          <div className="space-y-2">
            <div
              {...getRootProps()}
              className={`cursor-pointer rounded-md border border-dashed px-4 py-3 text-center transition-colors ${
                isDragActive ? "border-primary bg-primary/5" : "hover:border-primary/50"
              }`}
            >
              <input {...getInputProps()} />
              {uploading ? (
                <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
              ) : (
                <p className="text-xs text-muted-foreground">
                  Arraste ou clique para substituir
                </p>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDelete}
              disabled={deleting}
              className="text-destructive"
            >
              {deleting ? (
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
              ) : (
                <Trash2 className="mr-1 h-3 w-3" />
              )}
              Remover logo
            </Button>
          </div>
        </div>
      ) : (
        <div
          {...getRootProps()}
          className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 cursor-pointer transition-colors ${
            isDragActive
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/25 hover:border-primary/50"
          }`}
        >
          <input {...getInputProps()} />
          {uploading ? (
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          ) : (
            <>
              <ImageIcon className="mb-2 h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">Enviar logo</p>
              <p className="text-xs text-muted-foreground">PNG, JPG, SVG ou WebP</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
