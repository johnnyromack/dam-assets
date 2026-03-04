"use client";

import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, Grid3X3, List, Upload, Trash2, FolderInput, SlidersHorizontal, Tag } from "lucide-react";
import Link from "next/link";

interface AssetFiltersProps {
  query: string;
  onQueryChange: (q: string) => void;
  type: string;
  onTypeChange: (t: string) => void;
  sortBy: string;
  onSortByChange: (s: string) => void;
  view: "grid" | "list";
  onViewChange: (v: "grid" | "list") => void;
  selectedCount: number;
  onBulkDelete?: () => void;
  onBulkMove?: () => void;
  categoryId?: string;
  onCategoryChange?: (c: string) => void;
  tagId?: string;
  onTagChange?: (t: string) => void;
}

export function AssetFilters({
  query,
  onQueryChange,
  type,
  onTypeChange,
  sortBy,
  onSortByChange,
  view,
  onViewChange,
  selectedCount,
  onBulkDelete,
  onBulkMove,
  categoryId = "all",
  onCategoryChange,
  tagId = "all",
  onTagChange,
}: AssetFiltersProps) {
  const { data: categories } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch("/api/categories");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const { data: tags } = useQuery<Array<{ id: string; name: string; color: string }>>({
    queryKey: ["tags"],
    queryFn: async () => {
      const res = await fetch("/api/tags");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar assets..."
            className="pl-9"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </div>

        <Select value={type} onValueChange={onTypeChange}>
          <SelectTrigger className="w-[140px]">
            <SlidersHorizontal className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            <SelectItem value="IMAGE">Imagens</SelectItem>
            <SelectItem value="VIDEO">Vídeos</SelectItem>
            <SelectItem value="DOCUMENT">Documentos</SelectItem>
            <SelectItem value="AUDIO">Áudio</SelectItem>
          </SelectContent>
        </Select>

        {categories && categories.length > 0 && onCategoryChange && (
          <Select value={categoryId} onValueChange={onCategoryChange}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas categorias</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {tags && tags.length > 0 && onTagChange && (
          <Select value={tagId} onValueChange={onTagChange}>
            <SelectTrigger className="w-[130px]">
              <Tag className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Tag" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas tags</SelectItem>
              {tags.map((tag) => (
                <SelectItem key={tag.id} value={tag.id}>
                  {tag.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select value={sortBy} onValueChange={onSortByChange}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Ordenar" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="createdAt-desc">Mais recentes</SelectItem>
            <SelectItem value="createdAt-asc">Mais antigos</SelectItem>
            <SelectItem value="name-asc">Nome A-Z</SelectItem>
            <SelectItem value="name-desc">Nome Z-A</SelectItem>
            <SelectItem value="fileSize-desc">Maior tamanho</SelectItem>
            <SelectItem value="fileSize-asc">Menor tamanho</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center border rounded-md">
          <Button
            variant={view === "grid" ? "secondary" : "ghost"}
            size="icon"
            className="h-9 w-9 rounded-r-none"
            onClick={() => onViewChange("grid")}
          >
            <Grid3X3 className="h-4 w-4" />
          </Button>
          <Button
            variant={view === "list" ? "secondary" : "ghost"}
            size="icon"
            className="h-9 w-9 rounded-l-none"
            onClick={() => onViewChange("list")}
          >
            <List className="h-4 w-4" />
          </Button>
        </div>

        <Link href="/assets/upload">
          <Button>
            <Upload className="mr-2 h-4 w-4" />
            Upload
          </Button>
        </Link>
      </div>

      {selectedCount > 0 && (
        <div className="flex items-center gap-2 rounded-md bg-muted p-2">
          <span className="text-sm font-medium">
            {selectedCount} selecionado(s)
          </span>
          <Button variant="outline" size="sm" onClick={onBulkMove}>
            <FolderInput className="mr-1 h-3 w-3" />
            Mover
          </Button>
          <Button variant="destructive" size="sm" onClick={onBulkDelete}>
            <Trash2 className="mr-1 h-3 w-3" />
            Excluir
          </Button>
        </div>
      )}
    </div>
  );
}
