"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { formatFileSize } from "@/lib/upload";
import {
  Image,
  FileVideo,
  FileText,
  Music,
  File,
} from "lucide-react";

const typeIcons = {
  IMAGE: Image,
  VIDEO: FileVideo,
  DOCUMENT: FileText,
  AUDIO: Music,
  OTHER: File,
};

interface AssetCardProps {
  asset: {
    id: string;
    name: string;
    type: keyof typeof typeIcons;
    mimeType: string;
    fileSize: number;
    s3ThumbnailKey: string | null;
    uploader: { name: string | null };
    tags: Array<{ tag: { id: string; name: string; color: string } }>;
  };
  selected?: boolean;
  onSelect?: (id: string) => void;
  selectable?: boolean;
}

export function AssetCard({
  asset,
  selected,
  onSelect,
  selectable,
}: AssetCardProps) {
  const Icon = typeIcons[asset.type] || File;

  return (
    <div className="group relative">
      {selectable && (
        <div className="absolute left-2 top-2 z-10">
          <Checkbox
            checked={selected}
            onCheckedChange={() => onSelect?.(asset.id)}
            className="border-white bg-black/20 data-[state=checked]:bg-primary"
          />
        </div>
      )}

      <Link href={`/assets/${asset.id}`}>
        <Card className="overflow-hidden transition-all hover:shadow-md">
          <div className="aspect-square bg-muted flex items-center justify-center overflow-hidden">
            {asset.s3ThumbnailKey ? (
              <img
                src={`/api/assets/${asset.id}/thumbnail`}
                alt={asset.name}
                className="h-full w-full object-cover transition-transform group-hover:scale-105"
                loading="lazy"
              />
            ) : (
              <Icon className="h-16 w-16 text-muted-foreground" />
            )}
          </div>
          <CardContent className="p-3">
            <p className="truncate text-sm font-medium">{asset.name}</p>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                {formatFileSize(asset.fileSize)}
              </span>
              <Badge variant="secondary" className="text-[10px]">
                {asset.type}
              </Badge>
            </div>
            {asset.tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {asset.tags.slice(0, 3).map(({ tag }) => (
                  <Badge
                    key={tag.id}
                    variant="outline"
                    className="text-[10px]"
                    style={{ borderColor: tag.color, color: tag.color }}
                  >
                    {tag.name}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </Link>
    </div>
  );
}
