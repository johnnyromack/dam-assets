"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";

interface GraphicAsset {
  id: string;
  label: string | null;
}

interface GuidelineGraphicsProps {
  brandId: string;
  assets: GraphicAsset[];
}

export function GuidelineGraphics({ brandId, assets }: GuidelineGraphicsProps) {
  const [viewAsset, setViewAsset] = useState<GraphicAsset | null>(null);

  if (assets.length === 0) return null;

  return (
    <section id="elements" className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold">Elementos Gráficos</h2>
        <p className="text-muted-foreground mt-1">
          Padrões, texturas e elementos visuais da marca
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {assets.map((asset) => (
          <div
            key={asset.id}
            className="group cursor-pointer overflow-hidden rounded-xl border bg-muted/30 transition-all hover:shadow-md hover:scale-[1.02]"
            onClick={() => setViewAsset(asset)}
          >
            <img
              src={`/api/brands/${brandId}/assets/${asset.id}`}
              alt={asset.label || "Elemento gráfico"}
              className="h-36 w-full object-contain p-3"
              loading="lazy"
            />
            {asset.label && (
              <p className="border-t px-3 py-2 text-xs text-muted-foreground truncate">
                {asset.label}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Lightbox */}
      <Dialog open={!!viewAsset} onOpenChange={() => setViewAsset(null)}>
        <DialogContent className="max-w-2xl">
          {viewAsset && (
            <div className="space-y-3">
              <img
                src={`/api/brands/${brandId}/assets/${viewAsset.id}`}
                alt={viewAsset.label || "Elemento gráfico"}
                className="w-full object-contain"
                style={{ maxHeight: "70vh" }}
              />
              {viewAsset.label && (
                <p className="text-sm text-muted-foreground text-center">
                  {viewAsset.label}
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
