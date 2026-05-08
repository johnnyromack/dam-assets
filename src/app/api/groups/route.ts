import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { createGroupSchema } from "@/lib/validators/groups";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "users:manage")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const groups = await db.group.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: { select: { users: true, folders: true } },
      },
    });

    return NextResponse.json(groups);
  } catch (error) {
    console.error("Groups list error:", error);
    return NextResponse.json({ error: "Erro ao listar grupos" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "users:manage")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = await req.json();
    const validated = createGroupSchema.parse(body);

    const group = await db.group.create({
      data: {
        name: validated.name,
        description: validated.description,
        users: validated.userIds?.length
          ? { createMany: { data: validated.userIds.map((userId) => ({ userId })) } }
          : undefined,
        folders: validated.folderIds?.length
          ? { createMany: { data: validated.folderIds.map((folderId) => ({ folderId })) } }
          : undefined,
      },
      include: {
        _count: { select: { users: true, folders: true } },
      },
    });

    return NextResponse.json(group);
  } catch (error) {
    console.error("Group create error:", error);
    return NextResponse.json({ error: "Erro ao criar grupo" }, { status: 500 });
  }
}
