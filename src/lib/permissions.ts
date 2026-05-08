import { Role } from "@prisma/client";

type Action =
  | "assets:create"
  | "assets:read"
  | "assets:update"
  | "assets:delete"
  | "assets:download"
  | "folders:create"
  | "folders:update"
  | "folders:delete"
  | "tags:create"
  | "tags:update"
  | "tags:delete"
  | "templates:create"
  | "templates:update"
  | "templates:delete"
  | "templates:use"
  | "fonts:create"
  | "fonts:delete"
  | "brands:create"
  | "brands:update"
  | "brands:delete"
  | "users:manage"
  | "settings:manage";

const permissions: Record<Role, Action[]> = {
  ADMIN: [
    "assets:create",
    "assets:read",
    "assets:update",
    "assets:delete",
    "assets:download",
    "folders:create",
    "folders:update",
    "folders:delete",
    "tags:create",
    "tags:update",
    "tags:delete",
    "templates:create",
    "templates:update",
    "templates:delete",
    "templates:use",
    "fonts:create",
    "fonts:delete",
    "brands:create",
    "brands:update",
    "brands:delete",
    "users:manage",
    "settings:manage",
  ],
  USER: [
    "assets:read",
    "assets:download",
    "templates:use",
  ],
};

export function hasPermission(role: Role, action: Action): boolean {
  return permissions[role]?.includes(action) ?? false;
}

export function requirePermission(role: Role, action: Action): void {
  if (!hasPermission(role, action)) {
    throw new Error(`Insufficient permissions: ${action} requires higher role`);
  }
}
