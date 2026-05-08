"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Plus,
  X,
  ChevronDown,
  ChevronRight,
  Palette,
  Copy,
} from "lucide-react";
import { toast } from "sonner";

export interface ColorVariation {
  name: string;
  hex: string;
}

export interface BrandColor {
  name: string;
  hex: string;
  variations: ColorVariation[];
}

interface BrandColorsProps {
  colors: BrandColor[];
  onChange: (colors: BrandColor[]) => void;
  maxColors?: number;
  minColors?: number;
}

const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

function isValidHex(hex: string): boolean {
  return HEX_REGEX.test(hex);
}

function formatHex(value: string): string {
  let v = value.replace(/[^0-9a-fA-F#]/g, "");
  if (!v.startsWith("#")) v = "#" + v;
  return v.substring(0, 7).toUpperCase();
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text);
  toast.success(`${text} copiado!`);
}

function ColorSwatch({
  hex,
  size = "md",
  onClick,
}: {
  hex: string;
  size?: "sm" | "md" | "lg";
  onClick?: () => void;
}) {
  const valid = isValidHex(hex);
  const sizeClasses = {
    sm: "h-6 w-6",
    md: "h-10 w-10",
    lg: "h-14 w-14",
  };

  return (
    <div
      className={`${sizeClasses[size]} rounded-md border-2 transition-all ${
        valid ? "border-border" : "border-destructive border-dashed"
      } ${onClick ? "cursor-pointer hover:scale-105" : ""}`}
      style={{ backgroundColor: valid ? hex : "#f1f5f9" }}
      onClick={onClick}
      title={hex}
    />
  );
}

export function BrandColors({
  colors,
  onChange,
  maxColors = 5,
  minColors = 1,
}: BrandColorsProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const addColor = () => {
    if (colors.length >= maxColors) {
      toast.error(`Máximo de ${maxColors} cores`);
      return;
    }
    onChange([
      ...colors,
      {
        name: `Cor ${colors.length + 1}`,
        hex: "#000000",
        variations: [],
      },
    ]);
  };

  const removeColor = (index: number) => {
    if (colors.length <= minColors) {
      toast.error(`Mínimo de ${minColors} cor(es)`);
      return;
    }
    const next = colors.filter((_, i) => i !== index);
    onChange(next);
    if (expandedIndex === index) setExpandedIndex(null);
  };

  const updateColor = (index: number, field: keyof BrandColor, value: string) => {
    const next = [...colors];
    if (field === "hex") {
      next[index] = { ...next[index], hex: formatHex(value) };
    } else if (field === "name") {
      next[index] = { ...next[index], name: value };
    }
    onChange(next);
  };

  const addVariation = (colorIndex: number) => {
    const next = [...colors];
    next[colorIndex] = {
      ...next[colorIndex],
      variations: [
        ...next[colorIndex].variations,
        { name: `Variação ${next[colorIndex].variations.length + 1}`, hex: "#888888" },
      ],
    };
    onChange(next);
  };

  const removeVariation = (colorIndex: number, varIndex: number) => {
    const next = [...colors];
    next[colorIndex] = {
      ...next[colorIndex],
      variations: next[colorIndex].variations.filter((_, i) => i !== varIndex),
    };
    onChange(next);
  };

  const updateVariation = (
    colorIndex: number,
    varIndex: number,
    field: "name" | "hex",
    value: string
  ) => {
    const next = [...colors];
    const variations = [...next[colorIndex].variations];
    if (field === "hex") {
      variations[varIndex] = { ...variations[varIndex], hex: formatHex(value) };
    } else {
      variations[varIndex] = { ...variations[varIndex], name: value };
    }
    next[colorIndex] = { ...next[colorIndex], variations };
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-muted-foreground" />
          <Label className="text-sm font-semibold">Paleta de Cores</Label>
          <span className="text-xs text-muted-foreground">
            ({colors.length}/{maxColors})
          </span>
        </div>
        {colors.length < maxColors && (
          <Button variant="outline" size="sm" onClick={addColor}>
            <Plus className="mr-1 h-3 w-3" />
            Cor
          </Button>
        )}
      </div>

      {/* Color swatches overview */}
      <div className="flex gap-2">
        {colors.map((color, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <ColorSwatch
              hex={color.hex}
              size="lg"
              onClick={() => setExpandedIndex(expandedIndex === i ? null : i)}
            />
            <span className="text-[10px] text-muted-foreground truncate max-w-14 text-center">
              {color.name}
            </span>
          </div>
        ))}
      </div>

      {/* Color cards */}
      <div className="space-y-3">
        {colors.map((color, colorIndex) => {
          const isExpanded = expandedIndex === colorIndex;

          return (
            <Card
              key={colorIndex}
              className={`transition-all ${isExpanded ? "ring-1 ring-primary" : ""}`}
            >
              <CardContent className="p-3">
                {/* Color header */}
                <div className="flex items-center gap-3">
                  <ColorSwatch hex={color.hex} />

                  <div className="flex-1 grid grid-cols-2 gap-2">
                    <Input
                      value={color.name}
                      onChange={(e) => updateColor(colorIndex, "name", e.target.value)}
                      placeholder="Nome da cor"
                      className="h-8 text-sm"
                    />
                    <div className="relative">
                      <Input
                        value={color.hex}
                        onChange={(e) => updateColor(colorIndex, "hex", e.target.value)}
                        placeholder="#000000"
                        className={`h-8 text-sm font-mono pr-8 ${
                          !isValidHex(color.hex) ? "border-destructive" : ""
                        }`}
                        maxLength={7}
                      />
                      <button
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() => copyToClipboard(color.hex)}
                        title="Copiar"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() =>
                      setExpandedIndex(isExpanded ? null : colorIndex)
                    }
                  >
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </Button>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-destructive hover:text-destructive"
                    onClick={() => removeColor(colorIndex)}
                    disabled={colors.length <= minColors}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {/* Variations (expanded) */}
                {isExpanded && (
                  <div className="mt-3 space-y-2 border-t pt-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-muted-foreground">
                        Variações
                      </Label>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs"
                        onClick={() => addVariation(colorIndex)}
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        Variação
                      </Button>
                    </div>

                    {/* Variation swatches row */}
                    {color.variations.length > 0 && (
                      <div className="flex gap-1.5 pb-1">
                        <ColorSwatch hex={color.hex} size="sm" />
                        {color.variations.map((v, vi) => (
                          <ColorSwatch key={vi} hex={v.hex} size="sm" />
                        ))}
                      </div>
                    )}

                    {color.variations.map((variation, varIndex) => (
                      <div
                        key={varIndex}
                        className="flex items-center gap-2 rounded-md bg-muted/50 p-2"
                      >
                        <ColorSwatch hex={variation.hex} size="sm" />
                        <Input
                          value={variation.name}
                          onChange={(e) =>
                            updateVariation(colorIndex, varIndex, "name", e.target.value)
                          }
                          placeholder="Nome"
                          className="h-7 text-xs flex-1"
                        />
                        <div className="relative">
                          <Input
                            value={variation.hex}
                            onChange={(e) =>
                              updateVariation(colorIndex, varIndex, "hex", e.target.value)
                            }
                            placeholder="#000000"
                            className={`h-7 text-xs font-mono w-28 pr-7 ${
                              !isValidHex(variation.hex) ? "border-destructive" : ""
                            }`}
                            maxLength={7}
                          />
                          <button
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                            onClick={() => copyToClipboard(variation.hex)}
                          >
                            <Copy className="h-2.5 w-2.5" />
                          </button>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 shrink-0 text-destructive"
                          onClick={() => removeVariation(colorIndex, varIndex)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}

                    {color.variations.length === 0 && (
                      <p className="py-2 text-center text-xs text-muted-foreground">
                        Nenhuma variação. Clique em "+ Variação" para adicionar.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {colors.length === 0 && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <Palette className="mb-2 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Nenhuma cor definida. Adicione pelo menos uma cor.
          </p>
        </div>
      )}
    </div>
  );
}
