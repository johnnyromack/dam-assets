"use client";

import { useParams, useRouter } from "next/navigation";
import { useAsset, useDeleteAsset, useUpdateAsset } from "@/hooks/use-assets";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { formatFileSize } from "@/lib/upload";
import { hasPermission } from "@/lib/permissions";
import {
  ArrowLeft,
  Download,
  Trash2,
  Pencil,
  Image,
  FileVideo,
  FileText,
  Music,
  File,
  Loader2,
  Save,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { TagSelector } from "@/components/assets/tag-selector";
import { VersionHistory } from "@/components/assets/version-history";

const typeIcons = {
  IMAGE: Image,
  VIDEO: FileVideo,
  DOCUMENT: FileText,
  AUDIO: Music,
  OTHER: File,
};

export default function AssetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session } = useSession();
  const { data: asset, isLoading } = useAsset(id);
  const deleteAsset = useDeleteAsset();
  const updateAsset = useUpdateAsset();

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Asset não encontrado</p>
      </div>
    );
  }

  const Icon = typeIcons[asset.type as keyof typeof typeIcons] || File;
  const canEdit = session?.user?.role === "ADMIN" ||
    (session?.user?.role === "EDITOR" && asset.uploaderId === session.user.id);
  const canDelete = canEdit;

  const handleDownload = async () => {
    try {
      const res = await fetch(`/api/assets/${id}/download`);
      const data = await res.json();
      if (data.url) {
        window.open(data.url, "_blank");
      }
    } catch {
      toast.error("Erro ao baixar arquivo");
    }
  };

  const handleDelete = async () => {
    if (!confirm("Tem certeza que deseja excluir este asset?")) return;
    try {
      await deleteAsset.mutateAsync(id);
      toast.success("Asset excluído");
      router.push("/assets");
    } catch {
      toast.error("Erro ao excluir asset");
    }
  };

  const handleSave = async () => {
    try {
      await updateAsset.mutateAsync({
        id,
        data: { name: editName, description: editDescription },
      });
      setEditing(false);
      toast.success("Asset atualizado");
    } catch {
      toast.error("Erro ao atualizar asset");
    }
  };

  const startEditing = () => {
    setEditName(asset.name);
    setEditDescription(asset.description || "");
    setEditing(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          {editing ? (
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="text-xl font-bold"
            />
          ) : (
            <h1 className="text-2xl font-bold">{asset.name}</h1>
          )}
        </div>
        <div className="flex items-center gap-2">
          {editing ? (
            <>
              <Button size="sm" onClick={handleSave} disabled={updateAsset.isPending}>
                <Save className="mr-1 h-4 w-4" />
                Salvar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
                <X className="mr-1 h-4 w-4" />
                Cancelar
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="outline" onClick={handleDownload}>
                <Download className="mr-1 h-4 w-4" />
                Download
              </Button>
              {canEdit && (
                <Button size="sm" variant="outline" onClick={startEditing}>
                  <Pencil className="mr-1 h-4 w-4" />
                  Editar
                </Button>
              )}
              {canDelete && (
                <Button size="sm" variant="destructive" onClick={handleDelete}>
                  <Trash2 className="mr-1 h-4 w-4" />
                  Excluir
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Preview */}
        <div className="lg:col-span-2">
          <Card>
            <CardContent className="flex items-center justify-center p-6">
              <div className="w-full max-h-[600px] flex items-center justify-center rounded-md bg-muted overflow-hidden">
                {asset.type === "IMAGE" && asset.s3PreviewKey ? (
                  <img
                    src={`/api/assets/${id}/thumbnail`}
                    alt={asset.name}
                    className="max-h-[600px] w-auto object-contain"
                  />
                ) : (
                  <div className="py-24">
                    <Icon className="h-24 w-24 text-muted-foreground" />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {editing && (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-base">Descrição</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Adicionar descrição..."
                  rows={4}
                />
              </CardContent>
            </Card>
          )}
        </div>

        {/* Metadata sidebar */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Informações</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label className="text-xs text-muted-foreground">Tipo</Label>
                <p className="text-sm">
                  <Badge variant="secondary">{asset.type}</Badge>
                </p>
              </div>
              <Separator />
              <div>
                <Label className="text-xs text-muted-foreground">MIME Type</Label>
                <p className="text-sm">{asset.mimeType}</p>
              </div>
              <Separator />
              <div>
                <Label className="text-xs text-muted-foreground">Tamanho</Label>
                <p className="text-sm">{formatFileSize(asset.fileSize)}</p>
              </div>
              {asset.width && asset.height && (
                <>
                  <Separator />
                  <div>
                    <Label className="text-xs text-muted-foreground">Dimensões</Label>
                    <p className="text-sm">{asset.width} x {asset.height}px</p>
                  </div>
                </>
              )}
              <Separator />
              <div>
                <Label className="text-xs text-muted-foreground">Enviado por</Label>
                <p className="text-sm">{asset.uploader?.name || "—"}</p>
              </div>
              <Separator />
              <div>
                <Label className="text-xs text-muted-foreground">Data</Label>
                <p className="text-sm">
                  {new Date(asset.createdAt).toLocaleDateString("pt-BR", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>
              {asset.folder && (
                <>
                  <Separator />
                  <div>
                    <Label className="text-xs text-muted-foreground">Pasta</Label>
                    <p className="text-sm">{asset.folder.name}</p>
                  </div>
                </>
              )}
              {asset.description && !editing && (
                <>
                  <Separator />
                  <div>
                    <Label className="text-xs text-muted-foreground">Descrição</Label>
                    <p className="text-sm">{asset.description}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tags</CardTitle>
            </CardHeader>
            <CardContent>
              <TagSelector
                assetId={id}
                currentTags={asset.tags || []}
                canEdit={!!canEdit}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Versões</CardTitle>
            </CardHeader>
            <CardContent>
              <VersionHistory
                assetId={id}
                currentVersion={asset.version || 1}
                versions={asset.versions || []}
                canEdit={!!canEdit}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
