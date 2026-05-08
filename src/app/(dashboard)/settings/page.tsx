"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UserPlus, Loader2, Shield, Users, FolderOpen, Trash2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

interface GroupInfo {
  group: { id: string; name: string };
}

interface User {
  id: string;
  name: string | null;
  email: string;
  role: "ADMIN" | "USER";
  createdAt: string;
  _count: { assets: number };
  groups?: GroupInfo[];
}

interface Group {
  id: string;
  name: string;
  description: string | null;
  _count: { users: number; folders: number };
}

interface Folder {
  id: string;
  name: string;
}

const roleBadgeVariant = {
  ADMIN: "destructive" as const,
  USER: "secondary" as const,
};

export default function SettingsPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();

  // User create dialog
  const [userDialogOpen, setUserDialogOpen] = useState(false);
  const [userForm, setUserForm] = useState({ name: "", email: "", password: "", role: "USER", groupIds: [] as string[] });

  // User edit dialog
  const [editUserDialogOpen, setEditUserDialogOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserForm, setEditUserForm] = useState({ name: "", email: "", role: "USER", groupIds: [] as string[] });

  // Group dialog
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupForm, setGroupForm] = useState({ name: "", description: "", userIds: [] as string[], folderIds: [] as string[] });

  // Fetch users
  const { data: users, isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await fetch("/api/users");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  // Fetch groups
  const { data: groups, isLoading: groupsLoading } = useQuery<Group[]>({
    queryKey: ["groups"],
    queryFn: async () => {
      const res = await fetch("/api/groups");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  // Fetch all folders (for group assignment)
  const { data: allFolders = [] } = useQuery<Folder[]>({
    queryKey: ["all-folders"],
    queryFn: async () => {
      const res = await fetch("/api/folders");
      if (!res.ok) return [];
      return res.json();
    },
  });

  // Create user
  const createUser = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userForm),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setUserForm({ name: "", email: "", password: "", role: "USER", groupIds: [] });
      setUserDialogOpen(false);
      toast.success("Usuário criado");
    },
    onError: (e) => toast.error(e.message),
  });

  // Update user
  const updateUser = useMutation({
    mutationFn: async () => {
      if (!editingUserId) return;
      const res = await fetch(`/api/users/${editingUserId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editUserForm),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setEditUserDialogOpen(false);
      setEditingUserId(null);
      toast.success("Usuário atualizado");
    },
    onError: (e) => toast.error(e.message),
  });

  // Delete user
  const deleteUser = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      toast.success("Usuário excluído");
    },
    onError: (e) => toast.error(e.message),
  });

  // Create/update group
  const saveGroup = useMutation({
    mutationFn: async () => {
      const url = editingGroupId ? `/api/groups/${editingGroupId}` : "/api/groups";
      const method = editingGroupId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(groupForm),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setGroupForm({ name: "", description: "", userIds: [], folderIds: [] });
      setGroupDialogOpen(false);
      setEditingGroupId(null);
      toast.success(editingGroupId ? "Grupo atualizado" : "Grupo criado");
    },
    onError: (e) => toast.error(e.message),
  });

  // Delete group
  const deleteGroup = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/groups/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["groups"] });
      toast.success("Grupo excluído");
    },
    onError: () => toast.error("Erro ao excluir grupo"),
  });

  const openEditUser = (user: User) => {
    setEditingUserId(user.id);
    setEditUserForm({
      name: user.name || "",
      email: user.email,
      role: user.role,
      groupIds: user.groups?.map((ug) => ug.group.id) || [],
    });
    setEditUserDialogOpen(true);
  };

  const openEditGroup = async (groupId: string) => {
    try {
      const res = await fetch(`/api/groups/${groupId}`);
      if (!res.ok) return;
      const data = await res.json();
      setEditingGroupId(groupId);
      setGroupForm({
        name: data.name,
        description: data.description || "",
        userIds: data.users?.map((ug: any) => ug.userId) || [],
        folderIds: data.folders?.map((fg: any) => fg.folderId) || [],
      });
      setGroupDialogOpen(true);
    } catch {
      toast.error("Erro ao carregar grupo");
    }
  };

  const openNewGroup = () => {
    setEditingGroupId(null);
    setGroupForm({ name: "", description: "", userIds: [], folderIds: [] });
    setGroupDialogOpen(true);
  };

  if (session?.user?.role !== "ADMIN") {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Shield className="mb-4 h-16 w-16 text-muted-foreground" />
        <h3 className="text-lg font-medium">Acesso Restrito</h3>
        <p className="text-sm text-muted-foreground">
          Apenas administradores podem acessar esta página
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="text-muted-foreground">Gerencie usuários, grupos e permissões</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">
            <UserPlus className="mr-1 h-4 w-4" />
            Usuários
          </TabsTrigger>
          <TabsTrigger value="groups">
            <Users className="mr-1 h-4 w-4" />
            Grupos
          </TabsTrigger>
        </TabsList>

        {/* Tab: Usuários */}
        <TabsContent value="users" className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={userDialogOpen} onOpenChange={setUserDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Novo Usuário
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Criar Novo Usuário</DialogTitle>
                </DialogHeader>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createUser.mutate();
                  }}
                  className="space-y-4"
                >
                  <div className="space-y-2">
                    <Label>Nome</Label>
                    <Input
                      value={userForm.name}
                      onChange={(e) => setUserForm((f) => ({ ...f, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={userForm.email}
                      onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Senha</Label>
                    <Input
                      type="password"
                      value={userForm.password}
                      onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))}
                      required
                      minLength={6}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Perfil</Label>
                    <Select
                      value={userForm.role}
                      onValueChange={(v) => setUserForm((f) => ({ ...f, role: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ADMIN">Admin</SelectItem>
                        <SelectItem value="USER">Usuário</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {groups && groups.length > 0 && (
                    <div className="space-y-2">
                      <Label>Grupos</Label>
                      <div className="max-h-32 overflow-y-auto space-y-1 rounded border p-2">
                        {groups.map((g) => (
                          <label key={g.id} className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={userForm.groupIds.includes(g.id)}
                              onChange={() => {
                                setUserForm((f) => ({
                                  ...f,
                                  groupIds: f.groupIds.includes(g.id)
                                    ? f.groupIds.filter((id) => id !== g.id)
                                    : [...f.groupIds, g.id],
                                }));
                              }}
                              className="rounded"
                            />
                            {g.name}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                  <Button type="submit" className="w-full" disabled={createUser.isPending}>
                    {createUser.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Criar Usuário
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Usuários ({users?.length || 0})</CardTitle>
            </CardHeader>
            <CardContent>
              {usersLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Perfil</TableHead>
                      <TableHead>Grupos</TableHead>
                      <TableHead>Assets</TableHead>
                      <TableHead>Cadastro</TableHead>
                      <TableHead className="w-20">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users?.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">{user.name || "—"}</TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>
                          <Badge variant={roleBadgeVariant[user.role]}>
                            {user.role === "ADMIN" ? "Admin" : "Usuário"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {user.groups?.map((ug) => (
                              <Badge key={ug.group.id} variant="outline" className="text-[10px]">
                                {ug.group.name}
                              </Badge>
                            ))}
                            {(!user.groups || user.groups.length === 0) && (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{user._count.assets}</TableCell>
                        <TableCell>
                          {new Date(user.createdAt).toLocaleDateString("pt-BR")}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title="Editar usuário"
                              onClick={() => openEditUser(user)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            {user.id !== session?.user?.id && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive"
                                title="Excluir usuário"
                                onClick={() => {
                                  if (confirm(`Excluir o usuário "${user.name || user.email}"?`)) {
                                    deleteUser.mutate(user.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Edit User Dialog */}
          <Dialog open={editUserDialogOpen} onOpenChange={(open) => {
            setEditUserDialogOpen(open);
            if (!open) setEditingUserId(null);
          }}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Editar Usuário</DialogTitle>
              </DialogHeader>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateUser.mutate();
                }}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <Label>Nome</Label>
                  <Input
                    value={editUserForm.name}
                    onChange={(e) => setEditUserForm((f) => ({ ...f, name: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={editUserForm.email}
                    onChange={(e) => setEditUserForm((f) => ({ ...f, email: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Perfil</Label>
                  <Select
                    value={editUserForm.role}
                    onValueChange={(v) => setEditUserForm((f) => ({ ...f, role: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="USER">Usuário</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {groups && groups.length > 0 && (
                  <div className="space-y-2">
                    <Label>Grupos</Label>
                    <div className="max-h-40 overflow-y-auto space-y-1 rounded border p-2">
                      {groups.map((g) => (
                        <label key={g.id} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={editUserForm.groupIds.includes(g.id)}
                            onChange={() => {
                              setEditUserForm((f) => ({
                                ...f,
                                groupIds: f.groupIds.includes(g.id)
                                  ? f.groupIds.filter((id) => id !== g.id)
                                  : [...f.groupIds, g.id],
                              }));
                            }}
                            className="rounded"
                          />
                          {g.name}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                <Button type="submit" className="w-full" disabled={updateUser.isPending}>
                  {updateUser.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Salvar
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* Tab: Grupos */}
        <TabsContent value="groups" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={openNewGroup}>
              <Plus className="mr-2 h-4 w-4" />
              Novo Grupo
            </Button>
          </div>

          {groupsLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : groups && groups.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {groups.map((group) => (
                <Card key={group.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-medium">{group.name}</h3>
                        {group.description && (
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {group.description}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {group._count.users} usuários
                          </span>
                          <span className="flex items-center gap-1">
                            <FolderOpen className="h-3 w-3" />
                            {group._count.folders} pastas
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => openEditGroup(group.id)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => {
                            if (confirm("Excluir este grupo?")) {
                              deleteGroup.mutate(group.id);
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16">
              <Users className="mb-4 h-16 w-16 text-muted-foreground" />
              <h3 className="text-lg font-medium">Nenhum grupo</h3>
              <p className="text-sm text-muted-foreground">
                Crie grupos para controlar o acesso às pastas
              </p>
            </div>
          )}

          {/* Group Dialog */}
          <Dialog open={groupDialogOpen} onOpenChange={(open) => {
            setGroupDialogOpen(open);
            if (!open) setEditingGroupId(null);
          }}>
            <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingGroupId ? "Editar Grupo" : "Novo Grupo"}
                </DialogTitle>
              </DialogHeader>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveGroup.mutate();
                }}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <Label>Nome</Label>
                  <Input
                    value={groupForm.name}
                    onChange={(e) => setGroupForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Nome do grupo"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Descrição</Label>
                  <Textarea
                    value={groupForm.description}
                    onChange={(e) => setGroupForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Descrição opcional"
                    rows={2}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Usuários</Label>
                  <div className="max-h-40 overflow-y-auto space-y-1 rounded border p-2">
                    {users?.map((u) => (
                      <label key={u.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={groupForm.userIds.includes(u.id)}
                          onChange={() => {
                            setGroupForm((f) => ({
                              ...f,
                              userIds: f.userIds.includes(u.id)
                                ? f.userIds.filter((id) => id !== u.id)
                                : [...f.userIds, u.id],
                            }));
                          }}
                          className="rounded"
                        />
                        <span>{u.name || u.email}</span>
                        <Badge variant="outline" className="text-[9px] ml-auto">
                          {u.role === "ADMIN" ? "Admin" : "Usuário"}
                        </Badge>
                      </label>
                    ))}
                    {(!users || users.length === 0) && (
                      <p className="text-xs text-muted-foreground">Nenhum usuário</p>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Pastas</Label>
                  <div className="max-h-40 overflow-y-auto space-y-1 rounded border p-2">
                    {allFolders.map((f: any) => (
                      <label key={f.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={groupForm.folderIds.includes(f.id)}
                          onChange={() => {
                            setGroupForm((prev) => ({
                              ...prev,
                              folderIds: prev.folderIds.includes(f.id)
                                ? prev.folderIds.filter((id) => id !== f.id)
                                : [...prev.folderIds, f.id],
                            }));
                          }}
                          className="rounded"
                        />
                        <FolderOpen className="h-3.5 w-3.5 text-amber-500" />
                        <span>{f.name}</span>
                      </label>
                    ))}
                    {allFolders.length === 0 && (
                      <p className="text-xs text-muted-foreground">Nenhuma pasta</p>
                    )}
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={saveGroup.isPending}>
                  {saveGroup.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {editingGroupId ? "Salvar" : "Criar Grupo"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </TabsContent>
      </Tabs>
    </div>
  );
}
