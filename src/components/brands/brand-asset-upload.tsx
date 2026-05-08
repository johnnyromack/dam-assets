"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { useUploadBrandAsset, useDeleteBrandAsset } from "@/hooks/use-brand-assets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Upload, Loader2, Trash2, ImageIcon } from "lucide-react";
import { toast } from "sonner";

interface BrandAssetItem {
  id: string;
  type: string;
  label: string | null;
  s3Key: string;
  mimeType: string;
  sortOrder: number;
}

interface BrandAssetUploadProps {
  brandId: string;
  assetType: string;
  existingAssets: BrandAssetItem[];
  maxFiles?: number;
  onUploaded: () => void;
}

export function BrandAssetUpload({
  brandId,
  assetType,
  existingAssets,
  maxFiles = 1,
  onUploaded,
}: BrandAssetUploadProps) {
  const uploadAsset = useUploadBrandAsset();
  const deleteAsset = useDeleteBrandAsset();

  const onDrop = useCallback(
    async (files: File[]) => {
      for (const file of files) {
        try {
          await uploadAsset.mutateAsync({
            brandId,
            file,
            type: assetType,
            sortOrder: existingAssets.length,
          });
          toast.success("Imagem enviada!");
        } catch (err: any) {
          toast.error(err.message || "Erro ao enviar imagem");
        }
      }
      onUploaded();
    },
    [brandId, assetType, existingAssets.length, uploadAsset, onUploaded]
  );

  const handleDelete = async (assetId: string) => {
    try {
      await deleteAsset.mutateAsync({ brandId, assetId });
      toast.success("Imagem removida");
      onUploaded();
    } catch {
      toast.error("Erro ao remover imagem");
    }
  };

  const canUploadMore = existingAssets.length < maxFiles;

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/png": [".png"],
      "image/jpeg": [".jpg", ".jpeg"],
      "image/svg+xml": [".svg"],
      "image/webp": [".webp"],
    },
    maxFiles: maxFiles - existingAssets.length,
    disabled: uploadAsset.isPending || !canUploadMore,
  });

  return (
    <div className="space-y-3">
      {/* Existing assets grid */}
      {existingAssets.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {existingAssets.map((asset) => (
            <div
              key={asset.id}
              className="group relative overflow-hidden rounded-lg border bg-muted"
            >
              <img
                src={`/api/brands/${brandId}/assets/${asset.id}`}
                alt={asset.label || assetType}
                className="h-32 w-full object-contain p-2"
              />
              <Button
                variant="destructive"
                size="icon"
                className="absolute right-1 top-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => handleDelete(asset.id)}
                disabled={deleteAsset.isPending}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
              {asset.label && (
                <p className="px-2 pb-1 text-[10px] text-muted-foreground truncate">
                  {asset.label}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Upload dropzone */}
      {canUploadMore && (
        <div
          {...getRootProps()}
          className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 cursor-pointer transition-colors ${
            isDragActive
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/25 hover:border-primary/50"
          }`}
        >
          <input {...getInputProps()} />
          {uploadAsset.isPending ? (
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          ) : (
            <>
              <ImageIcon className="mb-1 h-6 w-6 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">
                {existingAssets.length === 0
                  ? "Arraste ou clique para enviar"
                  : "Arraste ou clique para adicionar mais"}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                PNG, JPG, SVG ou WebP
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
