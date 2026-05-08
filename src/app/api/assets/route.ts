import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildSearchFilter } from "@/lib/search";
import { AssetType, AssetStatus, Prisma } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "24")));
    const query = searchParams.get("q") || "";
    const type = searchParams.get("type") as AssetType | null;
    const folderId = searchParams.get("folderId");
    const categoryId = searchParams.get("categoryId");
    const tagId = searchParams.get("tagId");
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = (searchParams.get("sortOrder") || "desc") as "asc" | "desc";

    const where: Prisma.AssetWhereInput = {
      status: AssetStatus.ACTIVE,
    };

    if (query) {
      Object.assign(where, buildSearchFilter(query));
    }

    if (type) where.type = type;
    if (folderId) where.folderId = folderId === "null" ? null : folderId;
    if (categoryId) where.categoryId = categoryId;
    if (tagId) {
      where.tags = { some: { tagId } };
    }

    // Brand filtering: non-admins only see assets from their brands
    const brandId = searchParams.get("brandId");
    if (brandId) {
      where.brandId = brandId;
    } else if (session.user.role !== "ADMIN") {
      const userBrands = await db.userBrand.findMany({
        where: { userId: session.user.id },
        select: { brandId: true },
      });
      if (userBrands.length > 0) {
        where.brandId = { in: userBrands.map((ub) => ub.brandId) };
      }
    }

    const orderBy: Prisma.AssetOrderByWithRelationInput = {};
    if (sortBy === "name") orderBy.name = sortOrder;
    else if (sortBy === "fileSize") orderBy.fileSize = sortOrder;
    else orderBy.createdAt = sortOrder;

    const [assets, total] = await Promise.all([
      db.asset.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          uploader: { select: { id: true, name: true } },
          folder: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          brand: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
        },
      }),
      db.asset.count({ where }),
    ]);

    return NextResponse.json({
      assets: assets.map((a) => ({
        ...a,
        fileSize: Number(a.fileSize),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Assets list error:", error);
    return NextResponse.json(
      { error: "Erro ao listar assets" },
      { status: 500 }
    );
  }
}
