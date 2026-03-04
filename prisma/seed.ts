import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // Create admin user
  const adminPassword = await bcrypt.hash("admin123", 12);
  const admin = await prisma.user.upsert({
    where: { email: "admin@dam-assets.com" },
    update: {},
    create: {
      name: "Administrador",
      email: "admin@dam-assets.com",
      password: adminPassword,
      role: "ADMIN",
    },
  });

  // Create editor user
  const editorPassword = await bcrypt.hash("editor123", 12);
  const editor = await prisma.user.upsert({
    where: { email: "editor@dam-assets.com" },
    update: {},
    create: {
      name: "Editor",
      email: "editor@dam-assets.com",
      password: editorPassword,
      role: "EDITOR",
    },
  });

  // Create viewer user
  const viewerPassword = await bcrypt.hash("viewer123", 12);
  const viewer = await prisma.user.upsert({
    where: { email: "viewer@dam-assets.com" },
    update: {},
    create: {
      name: "Visualizador",
      email: "viewer@dam-assets.com",
      password: viewerPassword,
      role: "VIEWER",
    },
  });

  // Create categories
  const categories = await Promise.all([
    prisma.category.upsert({
      where: { name: "Marketing" },
      update: {},
      create: { name: "Marketing", description: "Materiais de marketing" },
    }),
    prisma.category.upsert({
      where: { name: "Branding" },
      update: {},
      create: { name: "Branding", description: "Logos, cores, tipografia" },
    }),
    prisma.category.upsert({
      where: { name: "Social Media" },
      update: {},
      create: { name: "Social Media", description: "Posts para redes sociais" },
    }),
    prisma.category.upsert({
      where: { name: "Documentos" },
      update: {},
      create: { name: "Documentos", description: "PDFs, planilhas, apresentações" },
    }),
  ]);

  // Create tags
  const tags = await Promise.all([
    prisma.tag.upsert({
      where: { name: "Logo" },
      update: {},
      create: { name: "Logo", color: "#ef4444" },
    }),
    prisma.tag.upsert({
      where: { name: "Banner" },
      update: {},
      create: { name: "Banner", color: "#3b82f6" },
    }),
    prisma.tag.upsert({
      where: { name: "Ícone" },
      update: {},
      create: { name: "Ícone", color: "#22c55e" },
    }),
    prisma.tag.upsert({
      where: { name: "Foto" },
      update: {},
      create: { name: "Foto", color: "#a855f7" },
    }),
    prisma.tag.upsert({
      where: { name: "Vídeo" },
      update: {},
      create: { name: "Vídeo", color: "#f59e0b" },
    }),
  ]);

  // Create folders
  const rootFolders = await Promise.all([
    prisma.folder.create({
      data: { name: "Marketing" },
    }),
    prisma.folder.create({
      data: { name: "Branding" },
    }),
    prisma.folder.create({
      data: { name: "Social Media" },
    }),
  ]);

  // Create subfolders
  await Promise.all([
    prisma.folder.create({
      data: { name: "Campanhas 2024", parentId: rootFolders[0].id },
    }),
    prisma.folder.create({
      data: { name: "Logos", parentId: rootFolders[1].id },
    }),
    prisma.folder.create({
      data: { name: "Instagram", parentId: rootFolders[2].id },
    }),
  ]);

  console.log("Seed complete!");
  console.log("Admin:", admin.email, "/ admin123");
  console.log("Editor:", editor.email, "/ editor123");
  console.log("Viewer:", viewer.email, "/ viewer123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
