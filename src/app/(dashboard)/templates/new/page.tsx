"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TemplateEditor } from "@/components/templates/template-editor";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function NewTemplatePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<"info" | "editor">("info");

  const handleSave = async (canvasData: Record<string, unknown>) => {
    if (!name.trim()) {
      toast.error("Nome é obrigatório");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, canvasData }),
      });

      if (!res.ok) throw new Error("Failed");

      const template = await res.json();
      toast.success("Template criado!");
      router.push(`/templates/${template.id}`);
    } catch {
      toast.error("Erro ao criar template");
    } finally {
      setSaving(false);
    }
  };

  if (step === "info") {
    return (
      <div className="mx-auto max-w-lg space-y-6">
        <h1 className="text-2xl font-bold">Novo Template</h1>
        <Card>
          <CardHeader>
            <CardTitle>Informações do Template</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome do template"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrição opcional"
                rows={3}
              />
            </div>
            <Button
              onClick={() => setStep("editor")}
              disabled={!name.trim()}
              className="w-full"
            >
              Abrir Editor
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <TemplateEditor onSave={handleSave} />
      {saving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="flex items-center gap-2 rounded-md bg-background p-4">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Salvando template...</span>
          </div>
        </div>
      )}
    </div>
  );
}
