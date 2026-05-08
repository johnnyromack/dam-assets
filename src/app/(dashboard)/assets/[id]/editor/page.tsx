"use client";

import { use, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TemplateEditor } from "@/components/templates/template-editor";
import type { ExportFormat } from "@/components/templates/export-dialog";
import { ArrowLeft, Loader2, AlertCircle, Pencil, Check, X, BookmarkPlus } from "lucide-react";
import { toast } from "sonner";
import { useSaveUserTemplate } from "@/hooks/use-user-templates";

interface AssetEditorPageProps {
  params: Promise<{ id: string }>;
}

export default function AssetEditorPage({ params }: AssetEditorPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";
  const canConfigure = isAdmin;
  const [viewAsUser, setViewAsUser] = useState(false);

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameName, setRenameName] = useState("");

  const [allowedFormats, setAllowedFormats] = useState<ExportFormat[] | undefined>(undefined);

  // "Salvar em Meus Templates" state
  const [saveMyTemplateOpen, setSaveMyTemplateOpen] = useState(false);
  const [myTemplateName, setMyTemplateName] = useState("");
  const lastCanvasDataRef = useRef<Record<string, unknown> | null>(null);
  const lastThumbnailRef = useRef<string | undefined>(undefined);
  const saveUserTemplate = useSaveUserTemplate();

  // Fetch asset details
  const { data: asset, isLoading: assetLoading } = useQuery({
    queryKey: ["asset", id],
    queryFn: async () => {
      const res = await fetch(`/api/assets/${id}`);
      if (!res.ok) throw new Error("Failed to fetch asset");
      return res.json();
    },
  });

  // Fetch SVG content
  const { data: svgData } = useQuery({
    queryKey: ["asset-svg", id],
    queryFn: async () => {
      const res = await fetch(`/api/assets/${id}/svg`);
      if (!res.ok) throw new Error("Failed to fetch SVG");
      return res.json();
    },
    enabled: !!asset && asset.mimeType === "image/svg+xml",
  });

  // Admin save: saves canvasData + editableFields + allowedExportFormats
  const adminSaveMutation = useMutation({
    mutationFn: async (data: {
      canvasData: Record<string, unknown>;
      editableFields: Record<string, unknown>;
      allowedExportFormats?: ExportFormat[];
    }) => {
      const res = await fetch(`/api/assets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customFields: {
            canvasData: data.canvasData,
            editableFields: data.editableFields,
            allowedExportFormats: data.allowedExportFormats,
          },
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["asset", id] });
      toast.success("Configuração salva");
    },
    onError: () => {
      toast.error("Erro ao salvar configuração");
    },
  });

  // User save: saves only canvasData, preserves editableFields
  const userSaveMutation = useMutation({
    mutationFn: async (data: { canvasData: Record<string, unknown> }) => {
      const res = await fetch(`/api/assets/${id}/editor-save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canvasData: data.canvasData }),
      });
      if (!res.ok) throw new Error("Failed to save");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["asset", id] });
      toast.success("Alterações salvas");
    },
    onError: () => {
      toast.error("Erro ao salvar alterações");
    },
  });

  // Rename asset
  const renameMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await fetch(`/api/assets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error("Failed to rename");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["asset", id] });
      queryClient.invalidateQueries({ queryKey: ["assets"] });
      queryClient.invalidateQueries({ queryKey: ["folder-assets"] });
      setIsRenaming(false);
      toast.success("Nome atualizado");
    },
    onError: () => {
      toast.error("Erro ao renomear");
    },
  });

  const handleSave = (data: {
    canvasData: Record<string, unknown>;
    editableFields: Record<string, unknown>;
    s3SvgKey?: string;
    thumbnail?: string;
  }) => {
    lastCanvasDataRef.current = JSON.parse(JSON.stringify(data.canvasData));
    lastThumbnailRef.current = data.thumbnail;
    console.log("[Save] thumbnail received:", data.thumbnail ? "YES len=" + data.thumbnail.length : "NO");
    if (mode === "admin") {
      adminSaveMutation.mutate({
        canvasData: data.canvasData,
        editableFields: data.editableFields,
        allowedExportFormats: allowedFormats,
      });
    } else {
      userSaveMutation.mutate({ canvasData: data.canvasData });
    }
  };

  const handleSaveToMyTemplates = async () => {
    if (!myTemplateName.trim() || !lastCanvasDataRef.current) return;
    try {
      await saveUserTemplate.mutateAsync({
        name: myTemplateName.trim(),
        canvasData: lastCanvasDataRef.current,
        sourceAssetId: id,
        thumbnail: lastThumbnailRef.current,
      });
      setSaveMyTemplateOpen(false);
      setMyTemplateName("");
      toast.success("Template salvo em Meus Templates!");
    } catch (err: any) {
      if (err.message?.includes("Já existe")) {
        toast.error("Já existe um template com este nome");
      } else {
        toast.error(err.message || "Erro ao salvar template");
      }
    }
  };

  const handleStartRename = () => {
    setRenameName(asset?.name || "");
    setIsRenaming(true);
  };

  const handleConfirmRename = () => {
    if (renameName.trim() && renameName !== asset?.name) {
      renameMutation.mutate(renameName.trim());
    } else {
      setIsRenaming(false);
    }
  };

  // Wait for asset AND SVG content (unless canvasData is saved)
  const customFields = asset?.customFields || {};
  const hasSavedCanvas = !!customFields?.canvasData;
  const needsSvg = !!asset && asset.mimeType === "image/svg+xml" && !hasSavedCanvas;
  const isLoading = assetLoading || (needsSvg && !svgData);

  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-120px)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Carregando editor...</p>
        </div>
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="flex h-[calc(100vh-120px)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <AlertCircle className="h-8 w-8 text-destructive" />
          <p className="text-sm text-muted-foreground">Asset não encontrado</p>
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            Voltar
          </Button>
        </div>
      </div>
    );
  }

  if (asset.mimeType !== "image/svg+xml") {
    return (
      <div className="flex h-[calc(100vh-120px)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <AlertCircle className="h-8 w-8 text-amber-500" />
          <p className="text-sm text-muted-foreground">
            Este arquivo não é um SVG. Apenas SVGs podem ser configurados.
          </p>
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            Voltar
          </Button>
        </div>
      </div>
    );
  }

  const savedCanvasData = customFields?.canvasData || null;
  const savedEditableFields = customFields?.editableFields || undefined;
  const savedAllowedFormats: ExportFormat[] | undefined = customFields?.allowedExportFormats || undefined;
  const mode = isAdmin && !viewAsUser ? "admin" : "user";

  return (
    <div className="flex h-[calc(100vh-80px)] flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b px-4 py-2">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          {isRenaming ? (
            <div className="flex items-center gap-2">
              <Input
                className="h-7 text-sm font-semibold"
                value={renameName}
                onChange={(e) => setRenameName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleConfirmRename();
                  if (e.key === "Escape") setIsRenaming(false);
                }}
                autoFocus
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={handleConfirmRename}
                disabled={renameMutation.isPending}
              >
                <Check className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setIsRenaming(false)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold truncate">{asset.name}</h1>
              {canConfigure && (
                <button
                  onClick={handleStartRename}
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                  title="Renomear"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            {canConfigure
              ? "Configure as camadas editáveis — use as ferramentas para criar zonas de texto ou imagem"
              : "Edite os campos disponíveis"}
          </p>
        </div>
        {isAdmin && (
          <Button
            variant={viewAsUser ? "default" : "outline"}
            size="sm"
            onClick={() => setViewAsUser((v) => !v)}
            className="text-xs"
          >
            {viewAsUser ? "Modo Admin" : "Ver como Usuário"}
          </Button>
        )}
        {mode === "user" && (
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => {
              if (!lastCanvasDataRef.current) {
                toast.error("Salve o template primeiro antes de copiar para Meus Templates");
                return;
              }
              setSaveMyTemplateOpen(true);
            }}
          >
            <BookmarkPlus className="mr-1 h-3.5 w-3.5" />
            Salvar em Meus Templates
          </Button>
        )}
        {(adminSaveMutation.isPending || userSaveMutation.isPending) && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Salvando...
          </div>
        )}
      </div>

      {/* Dialog: Salvar em Meus Templates */}
      <Dialog open={saveMyTemplateOpen} onOpenChange={setSaveMyTemplateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Salvar em Meus Templates</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome do template</Label>
              <Input
                value={myTemplateName}
                onChange={(e) => setMyTemplateName(e.target.value)}
                placeholder="Ex: Banner Campanha Verão"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveToMyTemplates();
                }}
                autoFocus
              />
            </div>
            <Button
              onClick={handleSaveToMyTemplates}
              disabled={saveUserTemplate.isPending || !myTemplateName.trim()}
              className="w-full"
            >
              {saveUserTemplate.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Salvar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Editor */}
      <div className="flex-1 overflow-hidden">
        <TemplateEditor
          mode={mode}
          initialCanvasData={savedCanvasData}
          initialSvgContent={!savedCanvasData ? svgData?.svgContent : undefined}
          editableFields={savedEditableFields}
          onSave={handleSave}
          s3SvgKey={asset.s3Key}
          assetName={asset.name}
          allowedExportFormats={allowedFormats ?? savedAllowedFormats}
          onAllowedFormatsChange={setAllowedFormats}
        />
      </div>
    </div>
  );
}
