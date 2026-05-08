"use client";

import { useState, useCallback, useMemo } from "react";
import { useAssets } from "@/hooks/use-assets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Search, Upload, Check } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";

interface ImageConstraints {
  acceptedFormats?: string[];
  maxFileSize?: number; // in MB
}

interface AssetPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (imageUrl: string, assetId?: string) => void;
  constraints?: ImageConstraints;
}

// Map format names to mime/extension pairs
const FORMAT_MAP: Record<string, { mime: string; exts: string[] }> = {
  JPG: { mime: "image/jpeg", exts: [".jpg", ".jpeg"] },
  PNG: { mime: "image/png", exts: [".png"] },
  WebP: { mime: "image/webp", exts: [".webp"] },
  SVG: { mime: "image/svg+xml", exts: [".svg"] },
  GIF: { mime: "image/gif", exts: [".gif"] },
};

export function AssetPickerDialog({
  open,
  onOpenChange,
  onSelect,
  constraints,
}: AssetPickerDialogProps) {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data, isLoading } = useAssets({ q: search, type: "IMAGE" });

  const assets = data?.assets || [];

  const maxFileSizeMB = constraints?.maxFileSize || 10;
  const acceptedFormats = constraints?.acceptedFormats || ["JPG", "PNG", "WebP"];

  // Build dropzone accept map from constraints
  const dropzoneAccept = useMemo(() => {
    const accept: Record<string, string[]> = {};
    for (const fmt of acceptedFormats) {
      const mapped = FORMAT_MAP[fmt];
      if (mapped) {
        accept[mapped.mime] = mapped.exts;
      }
    }
    // Fallback if empty
    if (Object.keys(accept).length === 0) {
      accept["image/*"] = [".png", ".jpg", ".jpeg", ".webp"];
    }
    return accept;
  }, [acceptedFormats]);

  // Friendly label for accepted formats
  const acceptedLabel = acceptedFormats.join(", ");

  const handleSelectAsset = async (assetId: string) => {
    try {
      const res = await fetch(`/api/assets/${assetId}/download`);
      const { url } = await res.json();
      if (url) {
        onSelect(url, assetId);
        onOpenChange(false);
      }
    } catch {
      toast.error("Erro ao carregar imagem");
    }
  };

  const onDrop = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;

      // Validate file size
      const fileSizeMB = file.size / (1024 * 1024);
      if (fileSizeMB > maxFileSizeMB) {
        toast.error(
          `Arquivo muito grande (${fileSizeMB.toFixed(1)} MB). Máximo: ${maxFileSizeMB} MB`
        );
        return;
      }

      // Validate format by extension
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      const allowedExts = Object.values(FORMAT_MAP)
        .filter((m) =>
          acceptedFormats.some((f) => FORMAT_MAP[f] === m)
        )
        .flatMap((m) => m.exts.map((e) => e.replace(".", "")));

      if (allowedExts.length > 0 && !allowedExts.includes(ext)) {
        toast.error(`Formato não aceito. Use: ${acceptedLabel}`);
        return;
      }

      // Convert to base64 data URI so it persists in canvas JSON
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUri = reader.result as string;
        onSelect(dataUri);
        onOpenChange(false);
        toast.success("Imagem carregada");
      };
      reader.onerror = () => {
        toast.error("Erro ao carregar imagem");
      };
      reader.readAsDataURL(file);
    },
    [onSelect, onOpenChange, maxFileSizeMB, acceptedFormats, acceptedLabel]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: dropzoneAccept,
    maxFiles: 1,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Selecionar Imagem</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="library">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="library">Banco de Imagens</TabsTrigger>
            <TabsTrigger value="upload">Upload</TabsTrigger>
          </TabsList>

          <TabsContent value="library" className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar imagens..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <ScrollArea className="h-[400px]">
              {isLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : assets.length === 0 ? (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  Nenhuma imagem encontrada
                </p>
              ) : (
                <div className="grid grid-cols-4 gap-2 p-1">
                  {assets.map((asset: any) => (
                    <div
                      key={asset.id}
                      className={`relative cursor-pointer overflow-hidden rounded-md border-2 transition-colors ${
                        selectedId === asset.id
                          ? "border-primary"
                          : "border-transparent hover:border-muted-foreground/30"
                      }`}
                      onClick={() => setSelectedId(asset.id)}
                      onDoubleClick={() => handleSelectAsset(asset.id)}
                    >
                      <div className="aspect-square bg-muted">
                        {asset.s3ThumbnailKey ? (
                          <img
                            src={`/api/assets/${asset.id}/thumbnail`}
                            alt={asset.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                            {asset.name}
                          </div>
                        )}
                      </div>
                      {selectedId === asset.id && (
                        <div className="absolute inset-0 flex items-center justify-center bg-primary/20">
                          <Check className="h-6 w-6 text-primary" />
                        </div>
                      )}
                      <p className="truncate p-1 text-[10px]">{asset.name}</p>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>

            {selectedId && (
              <div className="flex justify-end">
                <Button onClick={() => handleSelectAsset(selectedId)}>
                  Selecionar
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="upload">
            <div
              {...getRootProps()}
              className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-16 cursor-pointer transition-colors ${
                isDragActive
                  ? "border-primary bg-primary/5"
                  : "border-muted-foreground/25 hover:border-primary/50"
              }`}
            >
              <input {...getInputProps()} />
              <Upload className="mb-4 h-10 w-10 text-muted-foreground" />
              <p className="text-sm font-medium">
                {isDragActive
                  ? "Solte a imagem aqui"
                  : "Arraste uma imagem ou clique para selecionar"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {acceptedLabel} — Máximo {maxFileSizeMB} MB
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
