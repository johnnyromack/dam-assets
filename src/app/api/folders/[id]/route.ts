import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { updateFolderSchema } from "@/lib/validators/folders";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }
    if (!hasPermission(session.user.role, "folders:update")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const validated = updateFolderSchema.parse(body);

    const folder = await db.folder.update({
      where: { id },
      data: validated,
    });

    return NextResponse.json(folder);
  } catch (error) {
    console.error("Folder update error:", error);
    return NextResponse.json({ error: "Erro ao atualizar pasta" }, { status: 500 });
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
    if (!hasPermission(session.user.role, "folders:delete")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { id } = await params;

    // Move assets to root before deleting
    await db.asset.updateMany({
      where: { folderId: id },
      data: { folderId: null },
    });

    // Move child folders to root
    await db.folder.updateMany({
      where: { parentId: id },
      data: { parentId: null },
    });

    await db.folder.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Folder delete error:", error);
    return NextResponse.json({ error: "Erro ao deletar pasta" }, { status: 500 });
  }
}
