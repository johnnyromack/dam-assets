"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatFileSize } from "@/lib/upload";
import { Upload, Loader2, History } from "lucide-react";
import { toast } from "sonner";

interface Version {
  id: string;
  version: number;
  fileSize: number;
  changeNote: string | null;
  createdAt: string;
  uploader: { name: string };
}

interface VersionHistoryProps {
  assetId: string;
  currentVersion: number;
  versions: Version[];
  canEdit: boolean;
}

export function VersionHistory({
  assetId,
  currentVersion,
  versions,
  canEdit,
}: VersionHistoryProps) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [changeNote, setChangeNote] = useState("");
  const [uploading, setUploading] = useState(false);

  const handleUploadNewVersion = async () => {
    if (!file) return;

    setUploading(true);
    try {
      // 1. Get presigned URL
      const presignRes = await fetch(`/api/assets/${assetId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          fileSize: file.size,
          changeNote,
        }),
      });

      if (!presignRes.ok) throw new Error("Failed to get upload URL");
      const { presignedUrl, s3Key } = await presignRes.json();

      // 2. Upload to S3
      await fetch(presignedUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      // 3. Confirm
      const confirmRes = await fetch(`/api/assets/${assetId}/versions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ s3Key, fileSize: file.size, changeNote }),
      });

      if (!confirmRes.ok) throw new Error("Failed to confirm");

      queryClient.invalidateQueries({ queryKey: ["asset", assetId] });
      setDialogOpen(false);
      setFile(null);
      setChangeNote("");
      toast.success("Nova versão enviada!");
    } catch {
      toast.error("Erro ao enviar nova versão");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Versão atual: v{currentVersion}</span>
        {canEdit && (
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-7 text-xs">
                <Upload className="mr-1 h-3 w-3" />
                Nova Versão
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Enviar Nova Versão</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Arquivo</Label>
                  <Input
                    type="file"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Nota de alteração</Label>
                  <Textarea
                    value={changeNote}
                    onChange={(e) => setChangeNote(e.target.value)}
                    placeholder="O que mudou nesta versão?"
                    rows={3}
                  />
                </div>
                <Button
                  onClick={handleUploadNewVersion}
                  disabled={!file || uploading}
                  className="w-full"
                >
                  {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Enviar
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {versions.length > 0 && (
        <div className="space-y-2">
          {versions.map((v) => (
            <div
              key={v.id}
              className="flex items-start gap-2 rounded-md border p-2 text-sm"
            >
              <History className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-medium">v{v.version}</span>
                  <span className="text-xs text-muted-foreground">
                    {formatFileSize(v.fileSize)}
                  </span>
                </div>
                {v.changeNote && (
                  <p className="text-xs text-muted-foreground">{v.changeNote}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {v.uploader.name} · {new Date(v.createdAt).toLocaleDateString("pt-BR")}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
