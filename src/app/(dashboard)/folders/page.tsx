"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  FolderOpen,
  FolderPlus,
  ChevronRight,
  ArrowLeft,
  Loader2,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  _count: { children: number; assets: number };
}

export default function FoldersPage() {
  const queryClient = useQueryClient();
  const [currentParentId, setCurrentParentId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<{ id: string | null; name: string }[]>([
    { id: null, name: "Raiz" },
  ]);
  const [newFolderName, setNewFolderName] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: folders, isLoading } = useQuery<Folder[]>({
    queryKey: ["folders", currentParentId],
    queryFn: async () => {
      const params = currentParentId ? `?parentId=${currentParentId}` : "";
      const res = await fetch(`/api/folders${params}`);
      if (!res.ok) throw new Error("Failed to fetch folders");
      return res.json();
    },
  });

  const createFolder = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newFolderName,
          parentId: currentParentId,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["folders"] });
      setNewFolderName("");
      setDialogOpen(false);
      toast.success("Pasta criada");
    },
    onError: () => toast.error("Erro ao criar pasta"),
  });

  const deleteFolder = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/folders/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["folders"] });
      toast.success("Pasta excluída");
    },
    onError: () => toast.error("Erro ao excluir pasta"),
  });

  const navigateToFolder = (folder: Folder) => {
    setCurrentParentId(folder.id);
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const navigateToBreadcrumb = (index: number) => {
    const crumb = breadcrumbs[index];
    setCurrentParentId(crumb.id);
    setBreadcrumbs((prev) => prev.slice(0, index + 1));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Pastas</h1>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            {breadcrumbs.map((crumb, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="h-3 w-3" />}
                <button
                  onClick={() => navigateToBreadcrumb(i)}
                  className="hover:text-foreground hover:underline"
                >
                  {crumb.name}
                </button>
              </span>
            ))}
          </div>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <FolderPlus className="mr-2 h-4 w-4" />
              Nova Pasta
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Nova Pasta</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createFolder.mutate();
              }}
              className="space-y-4"
            >
              <Input
                placeholder="Nome da pasta"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                required
              />
              <Button type="submit" disabled={createFolder.isPending} className="w-full">
                {createFolder.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Criar
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {currentParentId && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigateToBreadcrumb(breadcrumbs.length - 2)}
        >
          <ArrowLeft className="mr-1 h-4 w-4" />
          Voltar
        </Button>
      )}

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : folders && folders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <FolderOpen className="mb-4 h-16 w-16 text-muted-foreground" />
          <p className="text-muted-foreground">Nenhuma pasta aqui</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {folders?.map((folder) => (
            <Card key={folder.id} className="group cursor-pointer transition-colors hover:bg-muted/50">
              <CardContent className="flex items-center gap-3 p-4">
                <button
                  onClick={() => navigateToFolder(folder)}
                  className="flex flex-1 items-center gap-3"
                >
                  <FolderOpen className="h-8 w-8 text-amber-500" />
                  <div className="text-left">
                    <p className="font-medium">{folder.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {folder._count.assets} assets · {folder._count.children} subpastas
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-1">
                  <Link href={`/assets?folderId=${folder.id}`}>
                    <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 opacity-0 group-hover:opacity-100 text-destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm("Excluir esta pasta?")) {
                        deleteFolder.mutate(folder.id);
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
