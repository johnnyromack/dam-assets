"use client";

import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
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

interface Asset {
  id: string;
  name: string;
  type: "IMAGE" | "VIDEO" | "DOCUMENT" | "AUDIO" | "OTHER";
  mimeType: string;
  fileSize: number;
  s3ThumbnailKey: string | null;
  uploader: { name: string | null };
  folder: { name: string } | null;
  tags: Array<{ tag: { id: string; name: string; color: string } }>;
  createdAt: string;
}

interface AssetTableProps {
  assets: Asset[];
  selectedIds?: Set<string>;
  onSelect?: (id: string) => void;
  selectable?: boolean;
}

export function AssetTable({
  assets,
  selectedIds,
  onSelect,
  selectable,
}: AssetTableProps) {
  if (assets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Image className="mb-4 h-16 w-16 text-muted-foreground" />
        <h3 className="text-lg font-medium">Nenhum asset encontrado</h3>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {selectable && <TableHead className="w-10" />}
          <TableHead className="w-10" />
          <TableHead>Nome</TableHead>
          <TableHead>Tipo</TableHead>
          <TableHead>Tamanho</TableHead>
          <TableHead>Pasta</TableHead>
          <TableHead>Tags</TableHead>
          <TableHead>Enviado por</TableHead>
          <TableHead>Data</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {assets.map((asset) => {
          const Icon = typeIcons[asset.type] || File;
          return (
            <TableRow key={asset.id} className="cursor-pointer">
              {selectable && (
                <TableCell>
                  <Checkbox
                    checked={selectedIds?.has(asset.id)}
                    onCheckedChange={() => onSelect?.(asset.id)}
                  />
                </TableCell>
              )}
              <TableCell>
                <div className="flex h-8 w-8 items-center justify-center rounded bg-muted overflow-hidden">
                  {asset.s3ThumbnailKey ? (
                    <img
                      src={`/api/assets/${asset.id}/thumbnail`}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Icon className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Link
                  href={`/assets/${asset.id}`}
                  className="font-medium hover:underline"
                >
                  {asset.name}
                </Link>
              </TableCell>
              <TableCell>
                <Badge variant="secondary" className="text-[10px]">
                  {asset.type}
                </Badge>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatFileSize(asset.fileSize)}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {asset.folder?.name || "—"}
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {asset.tags.slice(0, 2).map(({ tag }) => (
                    <Badge
                      key={tag.id}
                      variant="outline"
                      className="text-[10px]"
                      style={{ borderColor: tag.color, color: tag.color }}
                    >
                      {tag.name}
                    </Badge>
                  ))}
                  {asset.tags.length > 2 && (
                    <Badge variant="outline" className="text-[10px]">
                      +{asset.tags.length - 2}
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {asset.uploader?.name || "—"}
              </TableCell>
              <TableCell className="text-muted-foreground whitespace-nowrap">
                {new Date(asset.createdAt).toLocaleDateString("pt-BR")}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
