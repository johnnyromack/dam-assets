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

    const { groupIds, ...rest } = validated;

    // Build SET clauses and params dynamically for raw SQL
    // This avoids issues with cached Prisma client not knowing new columns
    const setClauses: string[] = [];
    const values: unknown[] = [];
    let paramIdx = 1;

    const fields: [string, unknown][] = [
      ["name", rest.name],
      ['"parentId"', rest.parentId],
      ['"brandId"', rest.brandId],
      ["color", rest.color],
      ['"textColor"', rest.textColor],
      ['"thumbText"', rest.thumbText],
      ['"thumbAlign"', rest.thumbAlign],
      ['"thumbEmoji"', rest.thumbEmoji],
    ];

    for (const [col, val] of fields) {
      if (val !== undefined) {
        setClauses.push(`${col} = $${paramIdx++}`);
        values.push(val);
      }
    }

    // Always touch updatedAt
    setClauses.push(`"updatedAt" = NOW()`);

    let folder;
    if (setClauses.length > 1) {
      // Raw update to avoid Prisma client cache issues
      await db.$executeRawUnsafe(
        `UPDATE "Folder" SET ${setClauses.join(", ")} WHERE id = $${paramIdx}`,
        ...values,
        id
      );
    }

    folder = await db.folder.findUnique({ where: { id } });

    // Sync group assignments if provided
    if (groupIds !== undefined) {
      await db.folderGroup.deleteMany({ where: { folderId: id } });
      if (groupIds.length > 0) {
        await db.folderGroup.createMany({
          data: groupIds.map((groupId) => ({ folderId: id, groupId })),
        });
      }
    }

    return NextResponse.json(folder);
  } catch (error: any) {
    console.error("Folder update error:", error?.message, error);
    return NextResponse.json(
      { error: "Erro ao atualizar pasta", detail: error?.message },
      { status: 500 }
    );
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
