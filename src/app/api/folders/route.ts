import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { createFolderSchema } from "@/lib/validators/folders";
import { getAccessibleFolderIds } from "@/lib/folder-access";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const parentId = searchParams.get("parentId");
    const brandId = searchParams.get("brandId");

    const where: Record<string, unknown> = {};

    if (session.user.role === "ADMIN") {
      // Admin sees everything
      where.parentId = parentId || null;
      if (brandId) where.brandId = brandId;
    } else {
      // USER: filter by group-based folder access
      const accessibleFolderIds = await getAccessibleFolderIds(session.user.id);

      if (parentId) {
        // Subfolder navigation: if user has access to parent, show children
        where.parentId = parentId;
      } else {
        // Root level: show only folders the user has access to
        where.parentId = null;
        if (accessibleFolderIds !== null) {
          where.id = { in: accessibleFolderIds };
        }
      }

      if (brandId) where.brandId = brandId;
    }

    const folders = await db.folder.findMany({
      where,
      orderBy: { name: "asc" },
      include: {
        brand: { select: { id: true, name: true } },
        _count: { select: { children: true, assets: true } },
      },
    });

    // Enrich with thumbnail fields via raw SQL (Prisma client cache may miss new columns)
    const ids = folders.map((f) => f.id);
    let thumbMap: Record<string, any> = {};
    if (ids.length > 0) {
      const placeholders = ids.map((_, i) => `$${i + 1}`).join(",");
      const rows: any[] = await db.$queryRawUnsafe(
        `SELECT id, color, "textColor", "thumbText", "thumbAlign", "thumbEmoji" FROM "Folder" WHERE id IN (${placeholders})`,
        ...ids
      );
      for (const r of rows) thumbMap[r.id] = r;
    }

    const enriched = folders.map((f) => ({
      ...f,
      color: thumbMap[f.id]?.color ?? null,
      textColor: thumbMap[f.id]?.textColor ?? null,
      thumbText: thumbMap[f.id]?.thumbText ?? null,
      thumbAlign: thumbMap[f.id]?.thumbAlign ?? null,
      thumbEmoji: thumbMap[f.id]?.thumbEmoji ?? null,
    }));

    return NextResponse.json(enriched);
  } catch (error) {
    console.error("Folders list error:", error);
    return NextResponse.json({ error: "Erro ao listar pastas" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "folders:create")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = await req.json();
    const validated = createFolderSchema.parse(body);

    const folder = await db.folder.create({
      data: {
        name: validated.name,
        parentId: validated.parentId || null,
        brandId: validated.brandId || null,
        ...(validated.color !== undefined && { color: validated.color }),
        ...(validated.textColor !== undefined && { textColor: validated.textColor }),
        ...(validated.thumbText !== undefined && { thumbText: validated.thumbText }),
      },
    });

    return NextResponse.json(folder);
  } catch (error) {
    console.error("Folder create error:", error);
    return NextResponse.json({ error: "Erro ao criar pasta" }, { status: 500 });
  }
}
