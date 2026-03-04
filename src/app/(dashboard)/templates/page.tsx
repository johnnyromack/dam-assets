"use client";

import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Layers, Plus, Loader2 } from "lucide-react";
import Link from "next/link";

interface Template {
  id: string;
  name: string;
  description: string | null;
  published: boolean;
  s3PreviewKey: string | null;
  category: { id: string; name: string } | null;
  _count: { versions: number };
  updatedAt: string;
}

export default function TemplatesPage() {
  const { data: templates, isLoading } = useQuery<Template[]>({
    queryKey: ["templates"],
    queryFn: async () => {
      const res = await fetch("/api/templates");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Templates</h1>
          <p className="text-muted-foreground">
            Gerencie e use templates editáveis
          </p>
        </div>
        <Link href="/templates/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Novo Template
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : !templates || templates.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Layers className="mb-4 h-16 w-16 text-muted-foreground" />
          <h3 className="text-lg font-medium">Nenhum template</h3>
          <p className="text-sm text-muted-foreground">
            Crie seu primeiro template editável
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {templates.map((template) => (
            <Link key={template.id} href={`/templates/${template.id}`}>
              <Card className="overflow-hidden transition-all hover:shadow-md">
                <div className="aspect-video bg-muted flex items-center justify-center">
                  <Layers className="h-12 w-12 text-muted-foreground" />
                </div>
                <CardContent className="p-3">
                  <div className="flex items-start justify-between">
                    <p className="truncate text-sm font-medium">{template.name}</p>
                    <Badge variant={template.published ? "default" : "secondary"} className="ml-2 text-[10px]">
                      {template.published ? "Publicado" : "Rascunho"}
                    </Badge>
                  </div>
                  {template.description && (
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {template.description}
                    </p>
                  )}
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    {template.category && <span>{template.category.name}</span>}
                    <span>v{template._count.versions + 1}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
