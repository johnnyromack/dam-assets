-- Step 1: Remove the default so we can alter the column type
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;

-- Step 2: Convert column to text temporarily
ALTER TABLE "User" ALTER COLUMN "role" TYPE TEXT;

-- Step 3: Migrate EDITOR and VIEWER to USER
UPDATE "User" SET "role" = 'USER' WHERE "role" IN ('EDITOR', 'VIEWER');

-- Step 4: Drop old enum and create new one
DROP TYPE "Role";
CREATE TYPE "Role" AS ENUM ('ADMIN', 'USER');

-- Step 5: Cast back to enum and restore default
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role" USING "role"::"Role";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'USER'::"Role";

-- CreateTable: Group
CREATE TABLE "Group" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Group_pkey" PRIMARY KEY ("id")
);

-- CreateTable: UserGroup
CREATE TABLE "UserGroup" (
    "userId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,

    CONSTRAINT "UserGroup_pkey" PRIMARY KEY ("userId","groupId")
);

-- CreateTable: FolderGroup
CREATE TABLE "FolderGroup" (
    "folderId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,

    CONSTRAINT "FolderGroup_pkey" PRIMARY KEY ("folderId","groupId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Group_name_key" ON "Group"("name");

-- CreateIndex
CREATE INDEX "UserGroup_groupId_idx" ON "UserGroup"("groupId");

-- CreateIndex
CREATE INDEX "FolderGroup_groupId_idx" ON "FolderGroup"("groupId");

-- AddForeignKey
ALTER TABLE "UserGroup" ADD CONSTRAINT "UserGroup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserGroup" ADD CONSTRAINT "UserGroup_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FolderGroup" ADD CONSTRAINT "FolderGroup_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "Folder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FolderGroup" ADD CONSTRAINT "FolderGroup_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;
