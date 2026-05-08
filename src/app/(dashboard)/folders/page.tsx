"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  Upload,
  FileImage,
  Layers,
  FileText,
  Film,
  Music,
  File,
  Users,
  ImageIcon,
  X,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from "lucide-react";
import { useDropzone } from "react-dropzone";
import { useUpload } from "@/hooks/use-upload";
import { UploadProgress } from "@/components/upload/upload-progress";
import { toast } from "sonner";

type ThumbAlign = "left" | "center" | "right";

interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  s3ThumbnailKey: string | null;
  color: string | null;
  textColor: string | null;
  thumbText: string | null;
  thumbAlign: ThumbAlign | null;
  thumbEmoji: string | null;
  _count: { children: number; assets: number };
}

interface FolderAsset {
  id: string;
  name: string;
  type: string;
  mimeType: string;
  s3ThumbnailKey: string | null;
  createdAt: string;
}

interface GroupOption {
  id: string;
  name: string;
}

function AssetIcon({ type, mimeType }: { type: string; mimeType: string }) {
  if (mimeType === "image/svg+xml") return <Layers className="h-5 w-5 text-purple-500" />;
  if (type === "IMAGE") return <FileImage className="h-5 w-5 text-blue-500" />;
  if (type === "VIDEO") return <Film className="h-5 w-5 text-red-500" />;
  if (type === "AUDIO") return <Music className="h-5 w-5 text-green-500" />;
  if (type === "DOCUMENT") return <FileText className="h-5 w-5 text-amber-500" />;
  return <File className="h-5 w-5 text-muted-foreground" />;
}

export default function FoldersPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";

  const [currentParentId, setCurrentParentId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<{ id: string | null; name: string }[]>([
    { id: null, name: "Raiz" },
  ]);
  const [newFolderName, setNewFolderName] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  // Group assignment dialog
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [groupDialogFolderId, setGroupDialogFolderId] = useState<string | null>(null);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);

  // Thumbnail editor dialog
  const [thumbDialogOpen, setThumbDialogOpen] = useState(false);
  const [thumbFolderId, setThumbFolderId] = useState<string | null>(null);
  const [editThumbText, setEditThumbText] = useState("");
  const [editColor, setEditColor] = useState("#3B82F6");
  const [editTextColor, setEditTextColor] = useState("#FFFFFF");
  const [editAlign, setEditAlign] = useState<ThumbAlign>("center");
  const [editEmoji, setEditEmoji] = useState("");

  const { files: uploadFiles, addFiles, removeFile, clearCompleted, isUploading } = useUpload();

  // Fetch subfolders
  const { data: folders, isLoading: foldersLoading } = useQuery<Folder[]>({
    queryKey: ["folders", currentParentId],
    queryFn: async () => {
      const params = currentParentId ? `?parentId=${currentParentId}` : "";
      const res = await fetch(`/api/folders${params}`);
      if (!res.ok) throw new Error("Failed to fetch folders");
      return res.json();
    },
  });

  // Fetch assets in current folder
  const { data: assetsData, isLoading: assetsLoading } = useQuery({
    queryKey: ["folder-assets", currentParentId],
    queryFn: async () => {
      if (!currentParentId) return { assets: [], total: 0 };
      const res = await fetch(`/api/assets?folderId=${currentParentId}&limit=100`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!currentParentId,
  });

  // Fetch groups (admin only)
  const { data: allGroups = [] } = useQuery<GroupOption[]>({
    queryKey: ["groups"],
    queryFn: async () => {
      const res = await fetch("/api/groups");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isAdmin,
  });

  const assets: FolderAsset[] = assetsData?.assets || [];

  const createFolder = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newFolderName, parentId: currentParentId }),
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

  const saveGroupAssignment = useMutation({
    mutationFn: async () => {
      if (!groupDialogFolderId) return;
      const res = await fetch(`/api/folders/${groupDialogFolderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupIds: selectedGroupIds }),
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      setGroupDialogOpen(false);
      toast.success("Grupos atualizados");
    },
    onError: () => toast.error("Erro ao atualizar grupos"),
  });

  const openGroupDialog = async (folderId: string) => {
    setGroupDialogFolderId(folderId);
    try {
      const res = await fetch(`/api/groups`);
      if (res.ok) {
        const groups = await res.json();
        const folderGroupIds: string[] = [];
        for (const group of groups) {
          try {
            const detailRes = await fetch(`/api/groups/${group.id}`);
            if (detailRes.ok) {
              const detail = await detailRes.json();
              if (detail.folders?.some((f: any) => f.folderId === folderId)) {
                folderGroupIds.push(group.id);
              }
            }
          } catch { /* ignore */ }
        }
        setSelectedGroupIds(folderGroupIds);
      }
    } catch { /* ignore */ }
    setGroupDialogOpen(true);
  };

  // Save text thumbnail
  const saveTextThumbnail = useMutation({
    mutationFn: async ({ folderId, color, textColor, thumbText, thumbAlign, thumbEmoji }: {
      folderId: string;
      color: string;
      textColor: string;
      thumbText: string;
      thumbAlign: ThumbAlign;
      thumbEmoji: string;
    }) => {
      const res = await fetch(`/api/folders/${folderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ color, textColor, thumbText, thumbAlign, thumbEmoji: thumbEmoji || null }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || err.error || "Failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["folders"] });
      setThumbDialogOpen(false);
      toast.success("Miniatura atualizada");
    },
    onError: (err: any) => toast.error(err.message || "Erro ao salvar miniatura"),
  });

  const removeTextThumbnail = useMutation({
    mutationFn: async (folderId: string) => {
      const res = await fetch(`/api/folders/${folderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ color: null, textColor: null, thumbText: null, thumbAlign: null, thumbEmoji: null }),
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["folders"] });
      setThumbDialogOpen(false);
      toast.success("Miniatura removida");
    },
    onError: () => toast.error("Erro ao remover miniatura"),
  });

  const openThumbEditor = (folder: Folder) => {
    setThumbFolderId(folder.id);
    setEditThumbText(folder.thumbText || folder.name);
    setEditColor(folder.color || "#3B82F6");
    setEditTextColor(folder.textColor || "#FFFFFF");
    setEditAlign(folder.thumbAlign || "center");
    setEditEmoji(folder.thumbEmoji || "");
    setThumbDialogOpen(true);
  };

  const BG_COLORS = [
    // Vivos
    "#EF4444", "#DC2626", "#F97316", "#EA580C", "#EAB308", "#CA8A04",
    "#22C55E", "#16A34A", "#14B8A6", "#0D9488", "#3B82F6", "#2563EB",
    "#6366F1", "#4F46E5", "#8B5CF6", "#7C3AED", "#EC4899", "#DB2777",
    // Pastéis
    "#FCA5A5", "#FDBA74", "#FDE047", "#86EFAC", "#5EEAD4", "#93C5FD",
    "#A5B4FC", "#C4B5FD", "#F9A8D4",
    // Neutros / escuros
    "#78716C", "#57534E", "#1E293B", "#0F172A", "#0F766E", "#064E3B",
    "#1E1B4B", "#4A044E", "#000000",
  ];

  const TEXT_COLORS = [
    "#FFFFFF", "#F8FAFC", "#E2E8F0", "#000000", "#1E293B", "#374151",
    "#EF4444", "#F97316", "#EAB308", "#22C55E", "#14B8A6", "#3B82F6",
    "#6366F1", "#8B5CF6", "#EC4899", "#DB2777", "#CA8A04", "#0F766E",
  ];

  const navigateToFolder = (folder: Folder) => {
    setCurrentParentId(folder.id);
    setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const navigateToBreadcrumb = (index: number) => {
    const crumb = breadcrumbs[index];
    setCurrentParentId(crumb.id);
    setBreadcrumbs((prev) => prev.slice(0, index + 1));
  };

  // Auto-refresh when uploads complete
  const prevDoneCountRef = useRef(0);
  useEffect(() => {
    const doneCount = uploadFiles.filter((f) => f.status === "done").length;
    if (doneCount > prevDoneCountRef.current && currentParentId) {
      queryClient.invalidateQueries({ queryKey: ["folder-assets", currentParentId] });
      queryClient.invalidateQueries({ queryKey: ["folders", currentParentId] });
    }
    prevDoneCountRef.current = doneCount;
  }, [uploadFiles, currentParentId, queryClient]);

  const handleUploadFiles = useCallback(
    (files: File[]) => {
      if (!currentParentId) {
        toast.error("Selecione uma pasta primeiro");
        return;
      }
      addFiles(files, currentParentId);
    },
    [currentParentId, addFiles]
  );

  const handleAssetClick = (asset: FolderAsset) => {
    if (asset.mimeType === "image/svg+xml") {
      router.push(`/assets/${asset.id}/editor`);
    } else {
      router.push(`/assets/${asset.id}`);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleUploadFiles,
    disabled: !currentParentId || isUploading,
    noClick: true,
  });

  const isLoading = foldersLoading || assetsLoading;

  const currentThumbFolder = folders?.find((f) => f.id === thumbFolderId);

  return (
    <div className="space-y-6" {...getRootProps()}>
      <input {...getInputProps()} />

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

        <div className="flex items-center gap-2">
          {isAdmin && currentParentId && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const input = document.createElement("input");
                input.type = "file";
                input.multiple = true;
                input.onchange = (e) => {
                  const files = Array.from((e.target as HTMLInputElement).files || []);
                  if (files.length > 0) handleUploadFiles(files);
                };
                input.click();
              }}
            >
              <Upload className="mr-1 h-4 w-4" />
              Upload
            </Button>
          )}

          {isAdmin && (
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
          )}
        </div>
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

      {/* Drag overlay */}
      {isDragActive && currentParentId && (
        <div className="rounded-lg border-2 border-dashed border-primary bg-primary/5 p-8 text-center">
          <Upload className="mx-auto mb-2 h-8 w-8 text-primary" />
          <p className="text-sm font-medium text-primary">Solte os arquivos aqui para enviar</p>
        </div>
      )}

      {/* Upload progress */}
      {uploadFiles.length > 0 && (
        <UploadProgress
          files={uploadFiles}
          onRemove={removeFile}
          onClearCompleted={() => {
            clearCompleted();
            queryClient.invalidateQueries({ queryKey: ["folder-assets", currentParentId] });
          }}
        />
      )}

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : (
        <>
          {/* Subfolders — card visual com thumbnail */}
          {folders && folders.length > 0 && (
            <div>
              {currentParentId && assets.length > 0 && (
                <p className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wider">Subpastas</p>
              )}
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {folders.map((folder) => (
                  <Card
                    key={folder.id}
                    className="group overflow-hidden transition-all hover:shadow-lg hover:-translate-y-0.5 cursor-pointer rounded-xl p-0"
                    onClick={() => navigateToFolder(folder)}
                  >
                    <div
                      className="relative flex flex-col rounded-xl overflow-hidden"
                      style={
                        folder.s3ThumbnailKey
                          ? undefined
                          : folder.color
                          ? { backgroundColor: folder.color }
                          : undefined
                      }
                    >
                      {/* Thumbnail area */}
                      <div className="relative h-32 flex items-center justify-center overflow-hidden">
                        {folder.s3ThumbnailKey ? (
                          <img
                            src={`/api/folders/${folder.id}/thumbnail`}
                            alt={folder.name}
                            className="h-full w-full object-cover"
                          />
                        ) : folder.color ? (
                          <div
                            className="flex flex-col items-center justify-center h-full w-full px-3 gap-1"
                            style={{
                              textAlign: (folder.thumbAlign as ThumbAlign) || "center",
                              alignItems:
                                folder.thumbAlign === "left"
                                  ? "flex-start"
                                  : folder.thumbAlign === "right"
                                  ? "flex-end"
                                  : "center",
                            }}
                          >
                            {folder.thumbEmoji && (
                              <span
                                className="leading-none select-none bg-white rounded-lg flex items-center justify-center"
                                style={{ fontSize: "3rem", width: "4rem", height: "4rem" }}
                              >
                                {folder.thumbEmoji}
                              </span>
                            )}
                            <span
                              className="font-extrabold leading-tight select-none"
                              style={{
                                color: folder.textColor || "#FFFFFF",
                                fontSize: "clamp(14px, 4vw, 28px)",
                                wordBreak: "break-word",
                              }}
                            >
                              {folder.thumbText || folder.name}
                            </span>
                          </div>
                        ) : (
                          <div className="h-full w-full bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 flex items-center justify-center">
                            <FolderOpen className="h-12 w-12 text-amber-400/60" />
                          </div>
                        )}

                        {/* Admin: thumbnail editor overlay */}
                        {isAdmin && (
                          <button
                            className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              openThumbEditor(folder);
                            }}
                          >
                            <span className="hidden group-hover:flex items-center gap-1.5 rounded-md bg-white/90 px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm">
                              <ImageIcon className="h-3.5 w-3.5" />
                              Miniatura
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Info bar — overlaid at bottom with matching bg */}
                      <div
                        className="flex items-center justify-between px-3 py-2"
                        style={
                          folder.color
                            ? { backgroundColor: folder.color }
                            : undefined
                        }
                      >
                        <div className="flex-1 min-w-0">
                          <p
                            className="font-medium text-sm truncate"
                            style={folder.color ? { color: folder.textColor || "#FFFFFF" } : undefined}
                          >
                            {folder.name}
                          </p>
                          <p
                            className="text-[11px] mt-0.5"
                            style={folder.color ? { color: folder.textColor || "#FFFFFF", opacity: 0.7 } : undefined}
                          >
                            {folder._count.assets} arquivo{folder._count.assets !== 1 ? "s" : ""}
                            {folder._count.children > 0 && ` · ${folder._count.children} subpasta${folder._count.children !== 1 ? "s" : ""}`}
                          </p>
                        </div>

                        {isAdmin && (
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity ml-2" onClick={(e) => e.stopPropagation()}>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              style={folder.color ? { color: folder.textColor || "#FFFFFF" } : undefined}
                              title="Gerenciar grupos"
                              onClick={() => openGroupDialog(folder.id)}
                            >
                              <Users className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              style={folder.color ? { color: folder.textColor || "#FFFFFF" } : undefined}
                              onClick={() => {
                                if (confirm("Excluir esta pasta?")) {
                                  deleteFolder.mutate(folder.id);
                                }
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Assets inside folder */}
          {currentParentId && assets.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wider">Arquivos</p>
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {assets.map((asset) => (
                  <Card
                    key={asset.id}
                    className="group overflow-hidden cursor-pointer transition-all hover:shadow-lg hover:-translate-y-0.5"
                    onClick={() => handleAssetClick(asset)}
                  >
                    {/* Asset preview */}
                    <div className="relative h-32 bg-muted flex items-center justify-center">
                      {asset.s3ThumbnailKey ? (
                        <img
                          src={`/api/assets/${asset.id}/thumbnail`}
                          alt={asset.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <AssetIcon type={asset.type} mimeType={asset.mimeType} />
                      )}
                      {asset.mimeType === "image/svg+xml" && (
                        <Badge variant="secondary" className="absolute top-2 right-2 text-[9px] px-1.5 py-0">
                          SVG
                        </Badge>
                      )}
                    </div>
                    <CardContent className="p-3">
                      <p className="text-sm font-medium truncate">{asset.name}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {asset.type}
                        {asset.mimeType === "image/svg+xml" && " · Clique para editar"}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Empty state for folder contents */}
          {currentParentId && assets.length === 0 && (!folders || folders.length === 0) && (
            <div className="flex flex-col items-center justify-center py-16">
              <FolderOpen className="mb-4 h-16 w-16 text-muted-foreground" />
              <p className="text-muted-foreground">Pasta vazia</p>
              <p className="text-sm text-muted-foreground mt-1">
                Arraste arquivos ou use o botão Upload para adicionar
              </p>
            </div>
          )}

          {/* Root empty state */}
          {!currentParentId && (!folders || folders.length === 0) && (
            <div className="flex flex-col items-center justify-center py-16">
              <FolderOpen className="mb-4 h-16 w-16 text-muted-foreground" />
              <p className="text-muted-foreground">Nenhuma pasta</p>
            </div>
          )}
        </>
      )}

      {/* Thumbnail text editor dialog */}
      <Dialog open={thumbDialogOpen} onOpenChange={setThumbDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Miniatura da Pasta</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Live preview */}
            <div
              className="rounded-lg overflow-hidden flex flex-col items-center justify-center h-36 gap-1 px-4"
              style={{
                backgroundColor: editColor,
                alignItems:
                  editAlign === "left"
                    ? "flex-start"
                    : editAlign === "right"
                    ? "flex-end"
                    : "center",
              }}
            >
              {editEmoji && (
                <span
                  className="leading-none select-none bg-white rounded-lg flex items-center justify-center"
                  style={{ fontSize: "3rem", width: "4rem", height: "4rem" }}
                >
                  {editEmoji}
                </span>
              )}
              <span
                className="font-extrabold leading-tight select-none"
                style={{
                  color: editTextColor,
                  fontSize: "clamp(16px, 5vw, 32px)",
                  wordBreak: "break-word",
                  textAlign: editAlign,
                }}
              >
                {editThumbText || currentThumbFolder?.name || "Texto"}
              </span>
            </div>

            {/* Emoji picker */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Emoji (opcional)</Label>
                {editEmoji && (
                  <button
                    className="text-[10px] text-muted-foreground hover:text-foreground"
                    onClick={() => setEditEmoji("")}
                  >
                    Remover
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  "📁","📂","📊","📈","📉","📋","📌","📎",
                  "🎨","🖌️","✏️","🎬","🎥","📷","📸","🖼️",
                  "🚀","⭐","💡","🔥","💎","🏆","🎯","✅",
                  "❤️","💜","💙","💚","💛","🧡","🤍","🖤",
                  "🏢","🏠","🌍","☁️","📱","💻","🔒","⚡",
                ].map((emoji) => (
                  <button
                    key={emoji}
                    className={`h-8 w-8 rounded-md text-lg flex items-center justify-center transition-all hover:scale-125 ${
                      editEmoji === emoji
                        ? "bg-primary/20 ring-2 ring-primary"
                        : "hover:bg-accent"
                    }`}
                    onClick={() => setEditEmoji(editEmoji === emoji ? "" : emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Text input */}
            <div className="space-y-1.5">
              <Label className="text-xs">Texto do thumbnail</Label>
              <Input
                value={editThumbText}
                onChange={(e) => setEditThumbText(e.target.value)}
                placeholder={currentThumbFolder?.name || "Texto da miniatura"}
                maxLength={100}
              />
            </div>

            {/* Alignment */}
            <div className="space-y-1.5">
              <Label className="text-xs">Alinhamento</Label>
              <div className="flex gap-1">
                {([
                  { value: "left" as ThumbAlign, icon: AlignLeft },
                  { value: "center" as ThumbAlign, icon: AlignCenter },
                  { value: "right" as ThumbAlign, icon: AlignRight },
                ]).map(({ value, icon: Icon }) => (
                  <button
                    key={value}
                    className={`h-8 w-8 rounded-md flex items-center justify-center border transition-colors ${
                      editAlign === value
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted text-muted-foreground border-transparent hover:bg-accent"
                    }`}
                    onClick={() => setEditAlign(value)}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            {/* Background color */}
            <div className="space-y-1.5">
              <Label className="text-xs">Cor de fundo</Label>
              <div className="flex flex-wrap gap-2">
                {BG_COLORS.map((c) => (
                  <button
                    key={c}
                    className="h-7 w-7 rounded-md border-2 transition-transform hover:scale-110"
                    style={{
                      backgroundColor: c,
                      borderColor: editColor === c ? "#fff" : "transparent",
                      outline: editColor === c ? `2px solid ${c}` : "none",
                    }}
                    onClick={() => setEditColor(c)}
                    title={c}
                  />
                ))}
              </div>
            </div>

            {/* Text color */}
            <div className="space-y-1.5">
              <Label className="text-xs">Cor do texto</Label>
              <div className="flex flex-wrap gap-2">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c}
                    className="h-7 w-7 rounded-md border-2 transition-transform hover:scale-110"
                    style={{
                      backgroundColor: c,
                      borderColor: editTextColor === c ? (c === "#FFFFFF" ? "#000" : "#fff") : "transparent",
                      outline: editTextColor === c ? `2px solid ${c === "#FFFFFF" ? "#999" : c}` : "none",
                    }}
                    onClick={() => setEditTextColor(c)}
                    title={c}
                  />
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <Button
                className="flex-1"
                onClick={() => {
                  if (thumbFolderId) {
                    saveTextThumbnail.mutate({
                      folderId: thumbFolderId,
                      color: editColor,
                      textColor: editTextColor,
                      thumbText: editThumbText.trim() || "",
                      thumbAlign: editAlign,
                      thumbEmoji: editEmoji.trim(),
                    });
                  }
                }}
                disabled={saveTextThumbnail.isPending}
              >
                {saveTextThumbnail.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar
              </Button>
              {currentThumbFolder?.color && (
                <Button
                  variant="outline"
                  onClick={() => {
                    if (thumbFolderId) removeTextThumbnail.mutate(thumbFolderId);
                  }}
                  disabled={removeTextThumbnail.isPending}
                >
                  <X className="mr-1 h-3.5 w-3.5" />
                  Remover
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Group assignment dialog */}
      <Dialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Grupos da Pasta</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Selecione os grupos que terão acesso a esta pasta
            </p>
            <div className="max-h-48 overflow-y-auto space-y-1 rounded border p-2">
              {allGroups.map((g: any) => (
                <label key={g.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedGroupIds.includes(g.id)}
                    onChange={() => {
                      setSelectedGroupIds((prev) =>
                        prev.includes(g.id)
                          ? prev.filter((id) => id !== g.id)
                          : [...prev, g.id]
                      );
                    }}
                    className="rounded"
                  />
                  <Users className="h-3.5 w-3.5 text-muted-foreground" />
                  {g.name}
                </label>
              ))}
              {allGroups.length === 0 && (
                <p className="text-xs text-muted-foreground py-2">
                  Nenhum grupo criado. Crie grupos em Configurações.
                </p>
              )}
            </div>
            <Button
              className="w-full"
              onClick={() => saveGroupAssignment.mutate()}
              disabled={saveGroupAssignment.isPending}
            >
              {saveGroupAssignment.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
