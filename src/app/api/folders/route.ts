import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { createFolderSchema } from "@/lib/validators/folders";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const parentId = searchParams.get("parentId");

    const folders = await db.folder.findMany({
      where: { parentId: parentId || null },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { children: true, assets: true } },
      },
    });

    return NextResponse.json(folders);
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
      },
    });

    return NextResponse.json(folder);
  } catch (error) {
    console.error("Folder create error:", error);
    return NextResponse.json({ error: "Erro ao criar pasta" }, { status: 500 });
  }
}
