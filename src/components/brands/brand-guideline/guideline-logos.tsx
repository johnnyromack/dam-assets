"use client";

import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle } from "lucide-react";

interface LogoAsset {
  id: string;
  type: string;
  label: string | null;
}

interface GuidelineLogosProps {
  brandId: string;
  brandName: string;
  primaryLogoUrl?: string;
  s3LogoKey?: string | null;
  logoDark: LogoAsset[];
  logoMono: LogoAsset[];
  logoIcon: LogoAsset[];
  guidelineDos: LogoAsset[];
  guidelineDonts: LogoAsset[];
  clearSpace?: string;
  minimumSize?: string;
}

function LogoDisplay({
  src,
  label,
  bgClass,
}: {
  src: string;
  label: string;
  bgClass?: string;
}) {
  return (
    <div className="space-y-2">
      <div
        className={`flex items-center justify-center rounded-xl border p-8 ${bgClass || "bg-white"}`}
        style={{ minHeight: 140 }}
      >
        <img src={src} alt={label} className="max-h-20 max-w-full object-contain" />
      </div>
      <p className="text-xs text-muted-foreground text-center">{label}</p>
    </div>
  );
}

export function GuidelineLogos({
  brandId,
  brandName,
  primaryLogoUrl,
  s3LogoKey,
  logoDark,
  logoMono,
  logoIcon,
  guidelineDos,
  guidelineDonts,
  clearSpace,
  minimumSize,
}: GuidelineLogosProps) {
  const mainLogo = primaryLogoUrl || (s3LogoKey ? `/api/brands/${brandId}/logo` : null);

  return (
    <section id="logos" className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold">Logo</h2>
        <p className="text-muted-foreground mt-1">
          Diretrizes de uso do logo {brandName}
        </p>
      </div>

      {/* Primary logo display */}
      {mainLogo && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <LogoDisplay
            src={mainLogo}
            label="Logo Principal — Fundo Claro"
            bgClass="bg-white"
          />
          <LogoDisplay
            src={mainLogo}
            label="Logo Principal — Fundo Escuro"
            bgClass="bg-gray-900"
          />
        </div>
      )}

      {/* Logo Variants */}
      {(logoDark.length > 0 || logoMono.length > 0 || logoIcon.length > 0) && (
        <div>
          <h3 className="text-lg font-semibold mb-4">Variantes</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {logoDark.map((asset) => (
              <LogoDisplay
                key={asset.id}
                src={`/api/brands/${brandId}/assets/${asset.id}`}
                label={asset.label || "Fundo Escuro"}
                bgClass="bg-gray-900"
              />
            ))}
            {logoMono.map((asset) => (
              <LogoDisplay
                key={asset.id}
                src={`/api/brands/${brandId}/assets/${asset.id}`}
                label={asset.label || "Monocromático"}
                bgClass="bg-gray-100"
              />
            ))}
            {logoIcon.map((asset) => (
              <LogoDisplay
                key={asset.id}
                src={`/api/brands/${brandId}/assets/${asset.id}`}
                label={asset.label || "Ícone"}
                bgClass="bg-white"
              />
            ))}
          </div>
        </div>
      )}

      {/* Clear Space & Minimum Size */}
      {(clearSpace || minimumSize) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {clearSpace && (
            <div className="rounded-xl border p-6">
              <h3 className="text-sm font-semibold mb-2">Espaço de Respiro</h3>
              <p className="text-sm text-muted-foreground">{clearSpace}</p>
            </div>
          )}
          {minimumSize && (
            <div className="rounded-xl border p-6">
              <h3 className="text-sm font-semibold mb-2">Tamanho Mínimo</h3>
              <p className="text-sm text-muted-foreground">{minimumSize}</p>
            </div>
          )}
        </div>
      )}

      {/* Do's and Don'ts */}
      {(guidelineDos.length > 0 || guidelineDonts.length > 0) && (
        <div>
          <h3 className="text-lg font-semibold mb-4">Aplicação do Logo</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Do's */}
            {guidelineDos.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <h4 className="font-medium text-green-700">Uso Correto</h4>
                </div>
                <div className="grid gap-3">
                  {guidelineDos.map((asset) => (
                    <div key={asset.id} className="overflow-hidden rounded-lg border border-green-200 bg-green-50/50">
                      <img
                        src={`/api/brands/${brandId}/assets/${asset.id}`}
                        alt={asset.label || "Uso correto"}
                        className="w-full object-contain"
                        style={{ maxHeight: 200 }}
                      />
                      {asset.label && (
                        <p className="px-3 py-1.5 text-xs text-green-700">{asset.label}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Don'ts */}
            {guidelineDonts.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <XCircle className="h-5 w-5 text-red-600" />
                  <h4 className="font-medium text-red-700">Uso Incorreto</h4>
                </div>
                <div className="grid gap-3">
                  {guidelineDonts.map((asset) => (
                    <div key={asset.id} className="overflow-hidden rounded-lg border border-red-200 bg-red-50/50">
                      <img
                        src={`/api/brands/${brandId}/assets/${asset.id}`}
                        alt={asset.label || "Uso incorreto"}
                        className="w-full object-contain"
                        style={{ maxHeight: 200 }}
                      />
                      {asset.label && (
                        <p className="px-3 py-1.5 text-xs text-red-700">{asset.label}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
