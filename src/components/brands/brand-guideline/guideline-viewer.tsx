"use client";

import { GuidelineHero } from "./guideline-hero";
import { GuidelineLogos } from "./guideline-logos";
import { GuidelineColors } from "./guideline-colors";
import { GuidelineTypography } from "./guideline-typography";
import { GuidelineGraphics } from "./guideline-graphics";
import { GuidelineNav } from "./guideline-nav";
import { Separator } from "@/components/ui/separator";

interface BrandAsset {
  id: string;
  type: string;
  label: string | null;
  s3Key: string;
  mimeType: string;
  sortOrder: number;
}

interface FontInfo {
  id: string;
  name: string;
  family: string;
  weight: string;
  style: string;
}

interface BrandData {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  s3LogoKey: string | null;
  colors: any;
  guidelines: any;
  brandAssets: BrandAsset[];
  fonts: { font: FontInfo }[];
}

interface GuidelineViewerProps {
  brand: BrandData;
}

export function GuidelineViewer({ brand }: GuidelineViewerProps) {
  const assets = brand.brandAssets || [];
  const guidelines = (brand.guidelines as any) || {};

  // Group assets by type
  const byType = (type: string) => assets.filter((a) => a.type === type);

  const logoPrimary = byType("LOGO_PRIMARY");
  const primaryLogoUrl = logoPrimary.length > 0
    ? `/api/brands/${brand.id}/assets/${logoPrimary[0].id}`
    : brand.s3LogoKey
      ? `/api/brands/${brand.id}/logo`
      : undefined;

  // Parse colors
  const rawColors = brand.colors as any;
  const colors = rawColors?.palette || [];

  const primaryColor = colors.length > 0 ? colors[0].hex : undefined;

  // Extract fonts
  const fonts: FontInfo[] = brand.fonts?.map((bf) => bf.font).filter(Boolean) || [];

  // Determine which sections to show
  const hasLogos = !!primaryLogoUrl || byType("LOGO_DARK").length > 0 || byType("LOGO_MONOCHROME").length > 0;
  const hasColors = colors.length > 0;
  const hasFonts = fonts.length > 0;
  const hasGraphics = byType("GRAPHIC_ELEMENT").length > 0;

  const sections = [
    { id: "logos", label: "Logo", show: hasLogos },
    { id: "colors", label: "Cores", show: hasColors },
    { id: "typography", label: "Tipografia", show: hasFonts },
    { id: "elements", label: "Elementos", show: hasGraphics },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-12 pb-16">
      <GuidelineHero
        brandName={brand.name}
        brandDescription={brand.description}
        mission={guidelines.mission}
        logoUrl={primaryLogoUrl}
        primaryColor={primaryColor}
      />

      <GuidelineNav sections={sections} />

      {hasLogos && (
        <>
          <GuidelineLogos
            brandId={brand.id}
            brandName={brand.name}
            primaryLogoUrl={primaryLogoUrl}
            s3LogoKey={brand.s3LogoKey}
            logoDark={byType("LOGO_DARK")}
            logoMono={byType("LOGO_MONOCHROME")}
            logoIcon={byType("LOGO_ICON")}
            guidelineDos={byType("GUIDELINE_DO")}
            guidelineDonts={byType("GUIDELINE_DONT")}
            clearSpace={guidelines.clearSpace}
            minimumSize={guidelines.minimumSize}
          />
          <Separator />
        </>
      )}

      {hasColors && (
        <>
          <GuidelineColors colors={colors} />
          <Separator />
        </>
      )}

      {hasFonts && (
        <>
          <GuidelineTypography fonts={fonts} />
          {hasGraphics && <Separator />}
        </>
      )}

      {hasGraphics && (
        <GuidelineGraphics
          brandId={brand.id}
          assets={byType("GRAPHIC_ELEMENT")}
        />
      )}

      {/* Voice & Tone */}
      {guidelines.voiceTone && (
        <>
          <Separator />
          <section className="space-y-4">
            <h2 className="text-2xl font-bold">Tom de Voz</h2>
            <div className="rounded-xl border p-6">
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                {guidelines.voiceTone}
              </p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
