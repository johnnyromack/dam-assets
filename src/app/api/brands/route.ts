import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { createBrandSchema } from "@/lib/validators/brands";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const isAdmin = session.user.role === "ADMIN";

    // Admin sees all brands; others see only their assigned brands
    const brands = isAdmin
      ? await db.brand.findMany({
          orderBy: { name: "asc" },
          include: {
            _count: { select: { users: true, folders: true, assets: true, templates: true, fonts: true } },
          },
        })
      : await db.brand.findMany({
          where: { users: { some: { userId: session.user.id } } },
          orderBy: { name: "asc" },
          include: {
            _count: { select: { users: true, folders: true, assets: true, templates: true, fonts: true } },
          },
        });

    return NextResponse.json(brands);
  } catch (error) {
    console.error("Brands list error:", error);
    return NextResponse.json({ error: "Erro ao listar marcas" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    if (!hasPermission(session.user.role, "brands:create")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = await req.json();
    const validated = createBrandSchema.parse(body);

    const brand = await db.brand.create({
      data: {
        name: validated.name,
        slug: validated.slug,
        description: validated.description,
        colors: validated.colors as any,
      },
    });

    return NextResponse.json(brand);
  } catch (error: any) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "Marca com esse nome ou slug já existe" }, { status: 409 });
    }
    if (error?.name === "ZodError" || error?.issues) {
      const msg = error.issues?.map((i: any) => i.message).join(", ") || error.message;
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error("Brand create error:", error);
    return NextResponse.json({ error: error.message || "Erro ao criar marca" }, { status: 500 });
  }
}
