"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface NavSection {
  id: string;
  label: string;
  show: boolean;
}

interface GuidelineNavProps {
  sections: NavSection[];
}

export function GuidelineNav({ sections }: GuidelineNavProps) {
  const [activeSection, setActiveSection] = useState<string>("");

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );

    const visibleSections = sections.filter((s) => s.show);
    for (const section of visibleSections) {
      const el = document.getElementById(section.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [sections]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const visibleSections = sections.filter((s) => s.show);

  return (
    <nav className="sticky top-0 z-10 flex items-center gap-1 rounded-lg border bg-background/95 backdrop-blur px-2 py-1.5 mb-8">
      {visibleSections.map((section) => (
        <button
          key={section.id}
          onClick={() => scrollTo(section.id)}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            activeSection === section.id
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
}
