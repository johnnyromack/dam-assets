import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Image, FolderOpen, Layers, Users } from "lucide-react";
import Link from "next/link";

async function getStats() {
  const [assetCount, folderCount, templateCount, userCount] = await Promise.all([
    db.asset.count({ where: { status: "ACTIVE" } }),
    db.folder.count(),
    db.template.count(),
    db.user.count(),
  ]);

  return { assetCount, folderCount, templateCount, userCount };
}

async function getRecentAssets() {
  return db.asset.findMany({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    take: 8,
    include: { uploader: { select: { name: true } } },
  });
}

export default async function DashboardPage() {
  const session = await auth();
  const [stats, recentAssets] = await Promise.all([getStats(), getRecentAssets()]);

  const statCards = [
    { label: "Assets", value: stats.assetCount, icon: Image, href: "/assets" },
    { label: "Pastas", value: stats.folderCount, icon: FolderOpen, href: "/folders" },
    { label: "Templates", value: stats.templateCount, icon: Layers, href: "/templates" },
    { label: "Usuários", value: stats.userCount, icon: Users, href: "/settings" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">
          Olá, {session?.user?.name || "usuário"}
        </h1>
        <p className="text-muted-foreground">
          Bem-vindo ao DAM Assets
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="transition-colors hover:bg-muted/50">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.label}
                </CardTitle>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div>
        <h2 className="mb-4 text-lg font-semibold">Assets Recentes</h2>
        {recentAssets.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Image className="mb-4 h-12 w-12 text-muted-foreground" />
              <p className="text-muted-foreground">Nenhum asset encontrado</p>
              <Link
                href="/assets/upload"
                className="mt-2 text-sm text-primary hover:underline"
              >
                Fazer primeiro upload
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {recentAssets.map((asset) => (
              <Link key={asset.id} href={`/assets/${asset.id}`}>
                <Card className="overflow-hidden transition-colors hover:bg-muted/50">
                  <div className="aspect-square bg-muted flex items-center justify-center">
                    {asset.s3ThumbnailKey ? (
                      <img
                        src={`/api/assets/${asset.id}/thumbnail`}
                        alt={asset.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Image className="h-12 w-12 text-muted-foreground" />
                    )}
                  </div>
                  <CardContent className="p-3">
                    <p className="truncate text-sm font-medium">{asset.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {asset.uploader.name}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
