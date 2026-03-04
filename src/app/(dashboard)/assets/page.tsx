"use client";

import { Suspense, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAssets, useBulkAction } from "@/hooks/use-assets";
import { AssetGrid } from "@/components/assets/asset-grid";
import { AssetTable } from "@/components/assets/asset-table";
import { AssetFilters } from "@/components/assets/asset-filters";
import { Button } from "@/components/ui/button";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";

function AssetsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [type, setType] = useState("all");
  const [categoryId, setCategoryId] = useState("all");
  const [tagId, setTagId] = useState("all");
  const [sortBy, setSortBy] = useState("createdAt-desc");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const folderId = searchParams.get("folderId") || undefined;
  const [sortField, sortOrder] = sortBy.split("-");

  const { data, isLoading } = useAssets({
    page,
    q: query,
    type: type === "all" ? undefined : type,
    categoryId: categoryId === "all" ? undefined : categoryId,
    tagId: tagId === "all" ? undefined : tagId,
    folderId,
    sortBy: sortField,
    sortOrder,
  });

  const bulkAction = useBulkAction();

  const handleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Excluir ${selectedIds.size} asset(s)?`)) return;

    try {
      await bulkAction.mutateAsync({
        assetIds: Array.from(selectedIds),
        action: "delete",
      });
      setSelectedIds(new Set());
      toast.success("Assets excluídos com sucesso");
    } catch {
      toast.error("Erro ao excluir assets");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Biblioteca de Assets</h1>
        <p className="text-muted-foreground">
          {data?.pagination?.total || 0} assets encontrados
        </p>
      </div>

      <AssetFilters
        query={query}
        onQueryChange={(q) => {
          setQuery(q);
          setPage(1);
        }}
        type={type}
        onTypeChange={setType}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        view={view}
        onViewChange={setView}
        selectedCount={selectedIds.size}
        onBulkDelete={handleBulkDelete}
        categoryId={categoryId}
        onCategoryChange={(c) => { setCategoryId(c); setPage(1); }}
        tagId={tagId}
        onTagChange={(t) => { setTagId(t); setPage(1); }}
      />

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {view === "grid" ? (
            <AssetGrid
              assets={data?.assets || []}
              selectedIds={selectedIds}
              onSelect={handleSelect}
              selectable={true}
            />
          ) : (
            <AssetTable
              assets={data?.assets || []}
              selectedIds={selectedIds}
              onSelect={handleSelect}
              selectable={true}
            />
          )}

          {data?.pagination && data.pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                Página {page} de {data.pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function AssetsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <AssetsContent />
    </Suspense>
  );
}
