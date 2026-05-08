import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { updateGroupSchema } from "@/lib/validators/groups";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "users:manage")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const group = await db.group.findUnique({
      where: { id },
      include: {
        users: {
          include: { user: { select: { id: true, name: true, email: true } } },
        },
        folders: {
          include: { folder: { select: { id: true, name: true } } },
        },
      },
    });

    if (!group) {
      return NextResponse.json({ error: "Grupo não encontrado" }, { status: 404 });
    }

    return NextResponse.json(group);
  } catch (error) {
    console.error("Group detail error:", error);
    return NextResponse.json({ error: "Erro ao buscar grupo" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "users:manage")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const validated = updateGroupSchema.parse(body);

    // Update group fields
    const updateData: Record<string, unknown> = {};
    if (validated.name !== undefined) updateData.name = validated.name;
    if (validated.description !== undefined) updateData.description = validated.description;

    await db.group.update({
      where: { id },
      data: updateData,
    });

    // Sync users
    if (validated.userIds !== undefined) {
      await db.userGroup.deleteMany({ where: { groupId: id } });
      if (validated.userIds.length > 0) {
        await db.userGroup.createMany({
          data: validated.userIds.map((userId) => ({ userId, groupId: id })),
        });
      }
    }

    // Sync folders
    if (validated.folderIds !== undefined) {
      await db.folderGroup.deleteMany({ where: { groupId: id } });
      if (validated.folderIds.length > 0) {
        await db.folderGroup.createMany({
          data: validated.folderIds.map((folderId) => ({ folderId, groupId: id })),
        });
      }
    }

    const updated = await db.group.findUnique({
      where: { id },
      include: {
        _count: { select: { users: true, folders: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Group update error:", error);
    return NextResponse.json({ error: "Erro ao atualizar grupo" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "users:manage")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    await db.group.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Group delete error:", error);
    return NextResponse.json({ error: "Erro ao deletar grupo" }, { status: 500 });
  }
}
