"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUserTemplate, useUpdateUserTemplate } from "@/hooks/use-user-templates";
import { Button } from "@/components/ui/button";
import { TemplateEditor } from "@/components/templates/template-editor";
import { ArrowLeft, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";

interface MyTemplateEditorPageProps {
  params: Promise<{ id: string }>;
}

export default function MyTemplateEditorPage({ params }: MyTemplateEditorPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: template, isLoading: templateLoading } = useUserTemplate(id);
  const updateTemplate = useUpdateUserTemplate();

  // Fetch source asset to get editableFields and SVG
  const { data: sourceAsset } = useQuery({
    queryKey: ["asset", template?.sourceAssetId],
    queryFn: async () => {
      const res = await fetch(`/api/assets/${template.sourceAssetId}`);
      if (!res.ok) throw new Error("Failed to fetch source asset");
      return res.json();
    },
    enabled: !!template?.sourceAssetId,
  });

  // Fetch SVG content if needed
  const savedCanvasData = template?.canvasData || null;
  const hasSavedCanvas = !!savedCanvasData;

  const { data: svgData } = useQuery({
    queryKey: ["asset-svg", template?.sourceAssetId],
    queryFn: async () => {
      const res = await fetch(`/api/assets/${template.sourceAssetId}/svg`);
      if (!res.ok) throw new Error("Failed to fetch SVG");
      return res.json();
    },
    enabled:
      !!template?.sourceAssetId &&
      !!sourceAsset &&
      sourceAsset.mimeType === "image/svg+xml" &&
      !hasSavedCanvas,
  });

  const handleSave = (data: {
    canvasData: Record<string, unknown>;
    editableFields: Record<string, unknown>;
    thumbnail?: string;
  }) => {
    console.log("[MyTemplate Save] thumbnail:", data.thumbnail ? "YES len=" + data.thumbnail.length : "NO");
    updateTemplate.mutate(
      { id, data: { canvasData: data.canvasData, thumbnail: data.thumbnail } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["user-templates", id] });
          toast.success("Template salvo!");
        },
        onError: () => {
          toast.error("Erro ao salvar template");
        },
      }
    );
  };

  const needsSvg =
    !!sourceAsset &&
    sourceAsset.mimeType === "image/svg+xml" &&
    !hasSavedCanvas;
  const isLoading = templateLoading || !sourceAsset || (needsSvg && !svgData);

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

  if (!template) {
    return (
      <div className="flex h-[calc(100vh-120px)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <AlertCircle className="h-8 w-8 text-destructive" />
          <p className="text-sm text-muted-foreground">
            Template não encontrado
          </p>
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            Voltar
          </Button>
        </div>
      </div>
    );
  }

  const sourceCustomFields = sourceAsset?.customFields || {};
  const editableFields = sourceCustomFields?.editableFields || undefined;
  const allowedExportFormats = sourceCustomFields?.allowedExportFormats || undefined;

  return (
    <div className="flex h-[calc(100vh-80px)] flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b px-4 py-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/my-templates")}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-semibold truncate">{template.name}</h1>
          <p className="text-xs text-muted-foreground">
            Edite os campos disponíveis
          </p>
        </div>
        {updateTemplate.isPending && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Salvando...
          </div>
        )}
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-hidden">
        <TemplateEditor
          mode="user"
          initialCanvasData={savedCanvasData}
          initialSvgContent={!hasSavedCanvas ? svgData?.svgContent : undefined}
          editableFields={editableFields}
          onSave={handleSave}
          s3SvgKey={sourceAsset.s3Key}
          assetName={template.name}
          allowedExportFormats={allowedExportFormats}
        />
      </div>
    </div>
  );
}
