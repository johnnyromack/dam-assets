import { Prisma } from "@prisma/client";

export function buildSearchQuery(query: string): Prisma.Sql {
  const sanitized = query.replace(/[^\w\s]/g, " ").trim();
  const terms = sanitized.split(/\s+/).filter(Boolean);

  if (terms.length === 0) {
    return Prisma.sql`NULL`;
  }

  const tsQuery = terms.map((t) => `${t}:*`).join(" & ");
  return Prisma.sql`to_tsquery('portuguese', ${tsQuery})`;
}

export function buildSearchFilter(query: string) {
  const sanitized = query.replace(/[^\w\s]/g, " ").trim();
  if (!sanitized) return {};

  return {
    OR: [
      { name: { contains: sanitized, mode: "insensitive" as const } },
      { description: { contains: sanitized, mode: "insensitive" as const } },
    ],
  };
}
