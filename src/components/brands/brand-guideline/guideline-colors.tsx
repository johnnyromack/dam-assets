"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";

interface ColorVariation {
  name: string;
  hex: string;
}

interface BrandColor {
  name: string;
  hex: string;
  variations: ColorVariation[];
}

interface GuidelineColorsProps {
  colors: BrandColor[];
}

function hexToRgb(hex: string): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return "—";
  return `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`;
}

function copyValue(text: string) {
  navigator.clipboard.writeText(text);
  toast.success(`${text} copiado!`);
}

function isLightColor(hex: string): boolean {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return false;
  const r = parseInt(result[1], 16);
  const g = parseInt(result[2], 16);
  const b = parseInt(result[3], 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6;
}

export function GuidelineColors({ colors }: GuidelineColorsProps) {
  if (colors.length === 0) return null;

  return (
    <section id="colors" className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold">Cores</h2>
        <p className="text-muted-foreground mt-1">Paleta de cores da marca</p>
      </div>

      {/* Main color swatches */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {colors.map((color, i) => (
          <div key={i} className="space-y-3">
            {/* Large swatch */}
            <div
              className="relative group h-32 rounded-xl border-2 border-border cursor-pointer transition-transform hover:scale-[1.02]"
              style={{ backgroundColor: color.hex }}
              onClick={() => copyValue(color.hex)}
            >
              <div
                className={`absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity ${
                  isLightColor(color.hex) ? "text-gray-800" : "text-white"
                }`}
              >
                <Copy className="h-5 w-5" />
              </div>
            </div>

            {/* Color info */}
            <div className="space-y-1">
              <p className="font-semibold text-sm">{color.name}</p>
              <div className="space-y-0.5">
                <button
                  onClick={() => copyValue(color.hex)}
                  className="flex items-center gap-1 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors"
                >
                  <span>HEX</span>
                  <span className="font-medium text-foreground">{color.hex}</span>
                </button>
                <button
                  onClick={() => copyValue(`rgb(${hexToRgb(color.hex)})`)}
                  className="flex items-center gap-1 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors"
                >
                  <span>RGB</span>
                  <span className="font-medium text-foreground">{hexToRgb(color.hex)}</span>
                </button>
              </div>
            </div>

            {/* Variations */}
            {color.variations.length > 0 && (
              <div className="space-y-1.5">
                {color.variations.map((v, vi) => (
                  <div
                    key={vi}
                    className="flex items-center gap-2 group/var cursor-pointer"
                    onClick={() => copyValue(v.hex)}
                  >
                    <div
                      className="h-6 w-6 shrink-0 rounded-md border"
                      style={{ backgroundColor: v.hex }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] text-muted-foreground truncate">
                        {v.name}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono text-muted-foreground group-hover/var:text-foreground">
                      {v.hex}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Full palette strip */}
      <div className="overflow-hidden rounded-xl border">
        <div className="flex h-16">
          {colors.map((color, i) => (
            <div
              key={i}
              className="flex-1 flex items-end justify-center pb-2"
              style={{ backgroundColor: color.hex }}
            >
              <span
                className={`text-[10px] font-medium ${
                  isLightColor(color.hex) ? "text-gray-700" : "text-white"
                }`}
              >
                {color.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
