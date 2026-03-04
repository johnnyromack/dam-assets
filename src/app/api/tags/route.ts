import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { createTagSchema } from "@/lib/validators/tags";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const tags = await db.tag.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { assets: true } } },
    });

    return NextResponse.json(tags);
  } catch (error) {
    console.error("Tags list error:", error);
    return NextResponse.json({ error: "Erro ao listar tags" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "tags:create")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = await req.json();
    const validated = createTagSchema.parse(body);

    const tag = await db.tag.create({ data: validated });
    return NextResponse.json(tag);
  } catch (error) {
    console.error("Tag create error:", error);
    return NextResponse.json({ error: "Erro ao criar tag" }, { status: 500 });
  }
}
