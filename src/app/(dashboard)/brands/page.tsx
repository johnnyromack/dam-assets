"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useBrands, useCreateBrand } from "@/hooks/use-brands";
import { Card, CardContent } from "@/components/ui/card";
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
import { Plus, Loader2, Palette, Eye } from "lucide-react";
import { toast } from "sonner";

export default function BrandsListPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { data: brands = [], isLoading } = useBrands();
  const createBrand = useCreateBrand();
  const isAdmin = session?.user?.role === "ADMIN";

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");

  const handleCreate = async () => {
    try {
      const brand = await createBrand.mutateAsync({
        name,
        slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        description,
      });
      setCreateOpen(false);
      setName("");
      setSlug("");
      setDescription("");
      toast.success("Marca criada!");
      router.push(`/brands/${brand.id}`);
    } catch (err: any) {
      toast.error(err.message || "Erro ao criar marca");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Marcas</h1>
          <p className="text-muted-foreground">
            Identidade visual das marcas
          </p>
        </div>
        {isAdmin && (
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Nova Marca
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nova Marca</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Nome</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nome da marca"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Slug</Label>
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder={name ? name.toLowerCase().replace(/[^a-z0-9]+/g, "-") : "slug-da-marca"}
                  />
                  <p className="text-xs text-muted-foreground">
                    Usado na URL. Apenas letras minúsculas, números e hífens.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Descrição</Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Descrição opcional"
                    rows={2}
                  />
                </div>
                <Button
                  onClick={handleCreate}
                  disabled={createBrand.isPending || !name.trim()}
                  className="w-full"
                >
                  {createBrand.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Criar Marca
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : brands.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <Palette className="mb-4 h-16 w-16 text-muted-foreground" />
          <h3 className="text-lg font-medium">Nenhuma marca disponível</h3>
          <p className="text-sm text-muted-foreground">
            {isAdmin ? "Crie sua primeira marca para organizar a identidade visual" : "Não há marcas atribuídas a você"}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {brands.map((brand: any) => {
            const colors = brand.colors as any;
            const palette = colors?.palette || [];
            const colorSwatches: string[] = [];
            if (palette.length > 0) {
              palette.forEach((c: any) => colorSwatches.push(c.hex));
            } else if (colors?.primary) {
              if (colors.primary) colorSwatches.push(colors.primary);
              if (colors.secondary) colorSwatches.push(colors.secondary);
              if (colors.accent) colorSwatches.push(colors.accent);
            }

            return (
              <Card
                key={brand.id}
                className="overflow-hidden cursor-pointer transition-all hover:shadow-md"
                onClick={() => router.push(`/brands/${brand.id}`)}
              >
                <CardContent className="p-0">
                  {/* Color bar */}
                  {colorSwatches.length > 0 ? (
                    <div className="flex h-3">
                      {colorSwatches.map((hex: string, i: number) => (
                        <div key={i} className="flex-1" style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                  ) : (
                    <div className="h-3 bg-muted" />
                  )}

                  <div className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="h-12 w-12 shrink-0 rounded-lg border bg-muted flex items-center justify-center overflow-hidden">
                        {brand.s3LogoKey ? (
                          <img
                            src={`/api/brands/${brand.id}/logo`}
                            alt={brand.name}
                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          <Palette className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold truncate">{brand.name}</h3>
                        {brand.description && (
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {brand.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {colorSwatches.length > 0 && (
                      <div className="mt-3 flex gap-1.5">
                        {colorSwatches.map((hex: string, i: number) => (
                          <div
                            key={i}
                            className="h-6 w-6 rounded-md border"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                      </div>
                    )}

                    <div className="mt-3 flex justify-end">
                      <Button variant="ghost" size="sm" className="text-xs">
                        <Eye className="mr-1 h-3 w-3" />
                        Ver Brandbook
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
