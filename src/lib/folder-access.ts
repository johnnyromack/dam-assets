import { db } from "@/lib/db";

/**
 * Get the list of folder IDs a user can access through their groups.
 * Returns null if user has no groups (meaning no folder access).
 */
export async function getAccessibleFolderIds(userId: string): Promise<string[] | null> {
  const userGroups = await db.userGroup.findMany({
    where: { userId },
    select: { groupId: true },
  });

  if (userGroups.length === 0) return null;

  const groupIds = userGroups.map((g) => g.groupId);

  const folderGroups = await db.folderGroup.findMany({
    where: { groupId: { in: groupIds } },
    select: { folderId: true },
  });

  return folderGroups.map((f) => f.folderId);
}
