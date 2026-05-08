"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";

interface FontInfo {
  id: string;
  name: string;
  family: string;
  weight: string;
  style: string;
}

interface GuidelineTypographyProps {
  fonts: FontInfo[];
}

const ALPHABET = "Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm Nn Oo Pp Qq Rr Ss Tt Uu Vv Ww Xx Yy Zz";
const NUMBERS = "0 1 2 3 4 5 6 7 8 9";
const SPECIMEN_SIZES = [48, 36, 24, 18, 14];

export function GuidelineTypography({ fonts }: GuidelineTypographyProps) {
  const [loadedFonts, setLoadedFonts] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (fonts.length === 0) {
      setLoading(false);
      return;
    }

    let mounted = true;

    async function loadAll() {
      const loaded = new Set<string>();

      for (const font of fonts) {
        try {
          const fontUrl = `/api/fonts/${font.id}/file`;
          const fontFace = new FontFace(font.family, `url(${fontUrl})`, {
            weight: font.weight,
            style: font.style,
          });
          const result = await fontFace.load();
          document.fonts.add(result);
          loaded.add(font.id);
        } catch (err) {
          console.warn(`Failed to load font ${font.name}:`, err);
        }
      }

      if (mounted) {
        setLoadedFonts(loaded);
        setLoading(false);
      }
    }

    loadAll();
    return () => { mounted = false; };
  }, [fonts]);

  if (fonts.length === 0) return null;

  return (
    <section id="typography" className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold">Tipografia</h2>
        <p className="text-muted-foreground mt-1">Fontes utilizadas pela marca</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Carregando fontes...</span>
        </div>
      ) : (
        <div className="space-y-10">
          {fonts.map((font, i) => {
            const isLoaded = loadedFonts.has(font.id);
            const fontStyle = isLoaded
              ? { fontFamily: font.family, fontWeight: font.weight, fontStyle: font.style }
              : {};

            return (
              <div key={font.id} className="space-y-6 rounded-xl border p-6">
                {/* Font header */}
                <div className="flex items-center gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">{font.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {font.family} · {font.weight} · {font.style}
                    </p>
                  </div>
                  <Badge variant="secondary" className="text-[10px]">
                    {i === 0 ? "Primária" : i === 1 ? "Secundária" : `Fonte ${i + 1}`}
                  </Badge>
                </div>

                {/* Alphabet */}
                <div className="space-y-3">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Alfabeto
                  </p>
                  <p
                    className="text-2xl leading-relaxed tracking-wide"
                    style={fontStyle}
                  >
                    {ALPHABET}
                  </p>
                  <p
                    className="text-xl tracking-wider"
                    style={fontStyle}
                  >
                    {NUMBERS}
                  </p>
                </div>

                {/* Size specimens */}
                <div className="space-y-3">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Tamanhos
                  </p>
                  <div className="space-y-2">
                    {SPECIMEN_SIZES.map((size) => (
                      <div key={size} className="flex items-baseline gap-3">
                        <span className="text-[10px] text-muted-foreground w-8 text-right shrink-0">
                          {size}px
                        </span>
                        <p style={{ ...fontStyle, fontSize: size, lineHeight: 1.2 }}>
                          {font.name}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
