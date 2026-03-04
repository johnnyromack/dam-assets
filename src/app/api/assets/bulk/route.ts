import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteS3Object } from "@/lib/s3";
import { hasPermission } from "@/lib/permissions";
import { bulkActionSchema } from "@/lib/validators/assets";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await req.json();
    const validated = bulkActionSchema.parse(body);

    switch (validated.action) {
      case "delete": {
        if (!hasPermission(session.user.role, "assets:delete")) {
          return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
        }

        const assets = await db.asset.findMany({
          where: { id: { in: validated.assetIds } },
        });

        // Delete S3 objects
        await Promise.allSettled(
          assets.flatMap((a) => [
            deleteS3Object(a.s3Key),
            a.s3ThumbnailKey ? deleteS3Object(a.s3ThumbnailKey) : Promise.resolve(),
            a.s3PreviewKey ? deleteS3Object(a.s3PreviewKey) : Promise.resolve(),
          ])
        );

        await db.asset.deleteMany({
          where: { id: { in: validated.assetIds } },
        });
        break;
      }

      case "move": {
        if (!hasPermission(session.user.role, "assets:update")) {
          return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
        }

        await db.asset.updateMany({
          where: { id: { in: validated.assetIds } },
          data: { folderId: validated.folderId || null },
        });
        break;
      }

      case "tag": {
        if (!hasPermission(session.user.role, "tags:create")) {
          return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
        }

        if (!validated.tagId) {
          return NextResponse.json({ error: "Tag ID obrigatório" }, { status: 400 });
        }

        await db.assetTag.createMany({
          data: validated.assetIds.map((assetId) => ({
            assetId,
            tagId: validated.tagId!,
          })),
          skipDuplicates: true,
        });
        break;
      }

      case "archive": {
        if (!hasPermission(session.user.role, "assets:update")) {
          return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
        }

        await db.asset.updateMany({
          where: { id: { in: validated.assetIds } },
          data: { status: "ARCHIVED" },
        });
        break;
      }
    }

    return NextResponse.json({ success: true, count: validated.assetIds.length });
  } catch (error) {
    console.error("Bulk action error:", error);
    return NextResponse.json({ error: "Erro na ação em lote" }, { status: 500 });
  }
}
