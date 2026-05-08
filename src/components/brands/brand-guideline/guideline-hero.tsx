"use client";

interface GuidelineHeroProps {
  brandName: string;
  brandDescription?: string | null;
  mission?: string;
  logoUrl?: string;
  primaryColor?: string;
}

export function GuidelineHero({
  brandName,
  brandDescription,
  mission,
  logoUrl,
  primaryColor,
}: GuidelineHeroProps) {
  return (
    <section id="hero" className="relative overflow-hidden rounded-2xl border bg-card">
      {/* Gradient bar using brand color */}
      <div
        className="h-2"
        style={{
          background: primaryColor
            ? `linear-gradient(90deg, ${primaryColor}, ${primaryColor}88)`
            : "linear-gradient(90deg, hsl(var(--primary)), hsl(var(--primary) / 0.5))",
        }}
      />

      <div className="flex flex-col items-center px-8 py-16 text-center">
        {logoUrl && (
          <div className="mb-8">
            <img
              src={logoUrl}
              alt={brandName}
              className="h-24 max-w-[280px] object-contain"
            />
          </div>
        )}

        <h1 className="text-4xl font-bold tracking-tight">{brandName}</h1>

        {brandDescription && (
          <p className="mt-3 max-w-xl text-lg text-muted-foreground">
            {brandDescription}
          </p>
        )}

        {mission && (
          <div className="mt-8 max-w-lg rounded-lg border bg-muted/30 px-6 py-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Missão
            </p>
            <p className="text-sm italic text-foreground/80">{mission}</p>
          </div>
        )}

        <p className="mt-8 text-xs text-muted-foreground uppercase tracking-widest">
          Brand Guidelines
        </p>
      </div>
    </section>
  );
}
