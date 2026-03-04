"use client";

import { AssetCard } from "./asset-card";
import { Image } from "lucide-react";

interface Asset {
  id: string;
  name: string;
  type: "IMAGE" | "VIDEO" | "DOCUMENT" | "AUDIO" | "OTHER";
  mimeType: string;
  fileSize: number;
  s3ThumbnailKey: string | null;
  uploader: { name: string | null };
  tags: Array<{ tag: { id: string; name: string; color: string } }>;
}

interface AssetGridProps {
  assets: Asset[];
  selectedIds?: Set<string>;
  onSelect?: (id: string) => void;
  selectable?: boolean;
}

export function AssetGrid({
  assets,
  selectedIds,
  onSelect,
  selectable,
}: AssetGridProps) {
  if (assets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Image className="mb-4 h-16 w-16 text-muted-foreground" />
        <h3 className="text-lg font-medium">Nenhum asset encontrado</h3>
        <p className="text-sm text-muted-foreground">
          Tente ajustar os filtros ou faça um novo upload
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {assets.map((asset) => (
        <AssetCard
          key={asset.id}
          asset={asset}
          selected={selectedIds?.has(asset.id)}
          onSelect={onSelect}
          selectable={selectable}
        />
      ))}
    </div>
  );
}
