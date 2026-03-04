"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ChevronLeft, ChevronRight, Activity } from "lucide-react";

interface ActivityEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  user: { name: string | null; email: string };
}

const actionLabels: Record<string, string> = {
  UPLOAD: "Upload",
  DOWNLOAD: "Download",
  DELETE: "Exclusão",
  UPDATE: "Atualização",
  NEW_VERSION: "Nova versão",
};

const actionColors: Record<string, string> = {
  UPLOAD: "bg-green-100 text-green-800",
  DOWNLOAD: "bg-blue-100 text-blue-800",
  DELETE: "bg-red-100 text-red-800",
  UPDATE: "bg-amber-100 text-amber-800",
  NEW_VERSION: "bg-purple-100 text-purple-800",
};

export default function ActivityLogPage() {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["activity", page],
    queryFn: async () => {
      const res = await fetch(`/api/activity?page=${page}`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Log de Atividades</h1>
        <p className="text-muted-foreground">Histórico de ações no sistema</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Atividades ({data?.pagination?.total || 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : !data?.activities?.length ? (
            <div className="flex flex-col items-center justify-center py-8">
              <Activity className="mb-2 h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Nenhuma atividade</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.activities.map((activity: ActivityEntry) => (
                <div
                  key={activity.id}
                  className="flex items-start gap-3 rounded-md border p-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {activity.user.name || activity.user.email}
                      </span>
                      <Badge
                        variant="secondary"
                        className={`text-[10px] ${actionColors[activity.action] || ""}`}
                      >
                        {actionLabels[activity.action] || activity.action}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {activity.entityType}
                      </Badge>
                    </div>
                    {activity.metadata && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {(activity.metadata as Record<string, unknown>).filename
                          ? `Arquivo: ${String((activity.metadata as Record<string, unknown>).filename)}`
                          : null}
                        {(activity.metadata as Record<string, unknown>).version
                          ? ` · Versão: ${String((activity.metadata as Record<string, unknown>).version)}`
                          : null}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(activity.createdAt).toLocaleString("pt-BR")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {data?.pagination && data.pagination.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                {page} / {data.pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
