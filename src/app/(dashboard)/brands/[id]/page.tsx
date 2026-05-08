"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useBrand, useUpdateBrand, useDeleteBrand } from "@/hooks/use-brands";
import { useBrandAssets } from "@/hooks/use-brand-assets";
import { useFonts, useUploadFont, useDeleteFont } from "@/hooks/use-fonts";
import { useQuery } from "@tanstack/react-query";
import { GuidelineViewer } from "@/components/brands/brand-guideline/guideline-viewer";
import { BrandLogoUpload } from "@/components/brands/brand-logo-upload";
import { BrandColors, type BrandColor } from "@/components/brands/brand-colors";
import { BrandAssetUpload } from "@/components/brands/brand-asset-upload";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
  ArrowLeft,
  Save,
  Loader2,
  Trash2,
  Type,
  Users,
  Palette,
  Eye,
  ImageIcon,
  CheckCircle,
  XCircle,
  Shapes,
  FileText,
  BookOpen,
  Settings,
  Plus,
} from "lucide-react";
import { toast } from "sonner";

export default function BrandDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";
  const canEdit = isAdmin;

  const { data: brand, isLoading, refetch } = useBrand(id);
  const { data: brandAssets = [], refetch: refetchAssets } = useBrandAssets(id);
  const updateBrand = useUpdateBrand();
  const deleteBrand = useDeleteBrand();
  const { data: allFonts = [], isLoading: fontsLoading } = useFonts();
  const uploadFont = useUploadFont();
  const deleteFont = useDeleteFont();
  const { data: allUsers = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const res = await fetch("/api/users");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: canEdit,
  });

  // Config form state
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [colors, setColors] = useState<BrandColor[]>([]);
  const [fontIds, setFontIds] = useState<string[]>([]);
  const [userIds, setUserIds] = useState<string[]>([]);
  const [guidelines, setGuidelines] = useState({
    clearSpace: "",
    minimumSize: "",
    mission: "",
    voiceTone: "",
  });
  const [dirty, setDirty] = useState(false);

  // Font upload dialog state
  const [fontDialogOpen, setFontDialogOpen] = useState(false);
  const [fontName, setFontName] = useState("");
  const [fontFamily, setFontFamily] = useState("");
  const [fontWeight, setFontWeight] = useState("400");
  const [fontStyle, setFontStyle] = useState("normal");
  const [fontFile, setFontFile] = useState<File | null>(null);

  useEffect(() => {
    if (brand) {
      setName(brand.name || "");
      setSlug(brand.slug || "");
      setDescription(brand.description || "");

      const rawColors = brand.colors as any;
      if (rawColors?.palette) {
        setColors(rawColors.palette);
      } else if (rawColors?.primary) {
        const migrated: BrandColor[] = [];
        if (rawColors.primary) migrated.push({ name: "Primária", hex: rawColors.primary, variations: [] });
        if (rawColors.secondary) migrated.push({ name: "Secundária", hex: rawColors.secondary, variations: [] });
        if (rawColors.accent) migrated.push({ name: "Destaque", hex: rawColors.accent, variations: [] });
        setColors(migrated);
      } else {
        setColors([]);
      }

      const rawGuidelines = brand.guidelines as any;
      setGuidelines({
        clearSpace: rawGuidelines?.clearSpace || "",
        minimumSize: rawGuidelines?.minimumSize || "",
        mission: rawGuidelines?.mission || "",
        voiceTone: rawGuidelines?.voiceTone || "",
      });

      setFontIds(brand.fonts?.map((bf: any) => bf.fontId || bf.font?.id).filter(Boolean) || []);
      setUserIds(brand.users?.map((ub: any) => ub.userId || ub.user?.id).filter(Boolean) || []);
      setDirty(false);
    }
  }, [brand]);

  const handleSave = async () => {
    try {
      await updateBrand.mutateAsync({
        id,
        data: {
          name,
          slug,
          description,
          colors: { palette: colors },
          guidelines,
          fontIds,
          userIds,
        },
      });
      setDirty(false);
      toast.success("Marca atualizada!");
    } catch {
      toast.error("Erro ao atualizar marca");
    }
  };

  const handleDelete = async () => {
    if (!confirm("Tem certeza que deseja excluir esta marca? Todos os vínculos serão removidos.")) return;
    try {
      await deleteBrand.mutateAsync(id);
      toast.success("Marca excluída");
      router.push("/brands");
    } catch {
      toast.error("Erro ao excluir marca");
    }
  };

  const markDirty = () => setDirty(true);

  const handleRefresh = () => {
    refetch();
    refetchAssets();
  };

  const assetsByType = (type: string) =>
    (brandAssets as any[]).filter((a: any) => a.type === type);

  const handleUploadFont = async () => {
    if (!fontFile || !fontName || !fontFamily) return;
    try {
      await uploadFont.mutateAsync({
        file: fontFile,
        name: fontName,
        family: fontFamily,
        weight: fontWeight,
        style: fontStyle,
      });
      setFontDialogOpen(false);
      setFontName("");
      setFontFamily("");
      setFontWeight("400");
      setFontStyle("normal");
      setFontFile(null);
      toast.success("Fonte adicionada!");
    } catch (err: any) {
      toast.error(err.message || "Erro ao adicionar fonte");
    }
  };

  const handleDeleteFont = async (fontId: string) => {
    if (!confirm("Tem certeza que deseja excluir esta fonte?")) return;
    try {
      await deleteFont.mutateAsync(fontId);
      toast.success("Fonte excluída");
    } catch {
      toast.error("Erro ao excluir fonte");
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!brand) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Marca não encontrada</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.push("/brands")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{brand.name}</h1>
          <p className="text-sm text-muted-foreground">{brand.description || "Identidade visual"}</p>
        </div>
        {canEdit && (
          <>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={deleteBrand.isPending}
            >
              <Trash2 className="mr-1 h-4 w-4" />
              Excluir
            </Button>
          </>
        )}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="brandbook">
        <TabsList>
          <TabsTrigger value="brandbook">
            <BookOpen className="mr-1 h-4 w-4" />
            Brandbook
          </TabsTrigger>
          {canEdit && (
            <TabsTrigger value="config">
              <Settings className="mr-1 h-4 w-4" />
              Configurações
            </TabsTrigger>
          )}
          {canEdit && (
            <TabsTrigger value="fonts">
              <Type className="mr-1 h-4 w-4" />
              Fontes
            </TabsTrigger>
          )}
        </TabsList>

        {/* Tab: Brandbook */}
        <TabsContent value="brandbook">
          <GuidelineViewer brand={brand} />
        </TabsContent>

        {/* Tab: Configurações */}
        {canEdit && (
          <TabsContent value="config">
            <div className="mx-auto max-w-3xl space-y-6">
              {/* Save bar */}
              <div className="flex justify-end gap-2">
                <Button
                  onClick={handleSave}
                  disabled={updateBrand.isPending || !dirty}
                >
                  {updateBrand.isPending ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-1 h-4 w-4" />
                  )}
                  Salvar
                </Button>
              </div>

              {/* Logo Principal */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Logo Principal</CardTitle>
                </CardHeader>
                <CardContent>
                  <BrandLogoUpload
                    brandId={id}
                    currentLogoKey={brand.s3LogoKey}
                    onUploaded={handleRefresh}
                  />
                </CardContent>
              </Card>

              {/* Logo Variants */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ImageIcon className="h-4 w-4" />
                    Variantes de Logo
                  </CardTitle>
                  <CardDescription>
                    Versões alternativas do logo (fundo escuro, monocromático, ícone)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label className="text-xs text-muted-foreground mb-2 block">Logo para Fundo Escuro</Label>
                    <BrandAssetUpload
                      brandId={id}
                      assetType="LOGO_DARK"
                      existingAssets={assetsByType("LOGO_DARK")}
                      maxFiles={1}
                      onUploaded={handleRefresh}
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-2 block">Logo Monocromático</Label>
                    <BrandAssetUpload
                      brandId={id}
                      assetType="LOGO_MONOCHROME"
                      existingAssets={assetsByType("LOGO_MONOCHROME")}
                      maxFiles={1}
                      onUploaded={handleRefresh}
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground mb-2 block">Ícone / Favicon</Label>
                    <BrandAssetUpload
                      brandId={id}
                      assetType="LOGO_ICON"
                      existingAssets={assetsByType("LOGO_ICON")}
                      maxFiles={1}
                      onUploaded={handleRefresh}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Basic Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Informações</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nome</Label>
                      <Input
                        value={name}
                        onChange={(e) => { setName(e.target.value); markDirty(); }}
                        placeholder="Nome da marca"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Slug</Label>
                      <Input
                        value={slug}
                        onChange={(e) => { setSlug(e.target.value); markDirty(); }}
                        placeholder="slug-da-marca"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Descrição</Label>
                    <Textarea
                      value={description}
                      onChange={(e) => { setDescription(e.target.value); markDirty(); }}
                      placeholder="Descrição da marca"
                      rows={3}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Colors */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Palette className="h-4 w-4" />
                    Cores da Marca
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <BrandColors
                    colors={colors}
                    onChange={(newColors) => {
                      setColors(newColors);
                      markDirty();
                    }}
                    maxColors={5}
                    minColors={1}
                  />
                </CardContent>
              </Card>

              {/* Usage Guidelines - Do's and Don'ts */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    Uso Correto do Logo
                  </CardTitle>
                  <CardDescription>Exemplos de como aplicar o logo corretamente</CardDescription>
                </CardHeader>
                <CardContent>
                  <BrandAssetUpload
                    brandId={id}
                    assetType="GUIDELINE_DO"
                    existingAssets={assetsByType("GUIDELINE_DO")}
                    maxFiles={6}
                    onUploaded={handleRefresh}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <XCircle className="h-4 w-4 text-red-600" />
                    Uso Incorreto do Logo
                  </CardTitle>
                  <CardDescription>Exemplos de como NÃO aplicar o logo</CardDescription>
                </CardHeader>
                <CardContent>
                  <BrandAssetUpload
                    brandId={id}
                    assetType="GUIDELINE_DONT"
                    existingAssets={assetsByType("GUIDELINE_DONT")}
                    maxFiles={6}
                    onUploaded={handleRefresh}
                  />
                </CardContent>
              </Card>

              {/* Graphic Elements */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Shapes className="h-4 w-4" />
                    Elementos Gráficos
                  </CardTitle>
                  <CardDescription>Padrões, texturas e elementos visuais da marca</CardDescription>
                </CardHeader>
                <CardContent>
                  <BrandAssetUpload
                    brandId={id}
                    assetType="GRAPHIC_ELEMENT"
                    existingAssets={assetsByType("GRAPHIC_ELEMENT")}
                    maxFiles={12}
                    onUploaded={handleRefresh}
                  />
                </CardContent>
              </Card>

              {/* Guideline Text */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Diretrizes da Marca
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Missão</Label>
                    <Textarea
                      value={guidelines.mission}
                      onChange={(e) => { setGuidelines(g => ({ ...g, mission: e.target.value })); markDirty(); }}
                      placeholder="A missão da marca..."
                      rows={2}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Tom de Voz</Label>
                    <Textarea
                      value={guidelines.voiceTone}
                      onChange={(e) => { setGuidelines(g => ({ ...g, voiceTone: e.target.value })); markDirty(); }}
                      placeholder="Como a marca se comunica..."
                      rows={2}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Espaço de Respiro do Logo</Label>
                      <Input
                        value={guidelines.clearSpace}
                        onChange={(e) => { setGuidelines(g => ({ ...g, clearSpace: e.target.value })); markDirty(); }}
                        placeholder="Ex: 2x a altura do ícone"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Tamanho Mínimo</Label>
                      <Input
                        value={guidelines.minimumSize}
                        onChange={(e) => { setGuidelines(g => ({ ...g, minimumSize: e.target.value })); markDirty(); }}
                        placeholder="Ex: 24px de altura"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Fonts association */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Type className="h-4 w-4" />
                    Fontes da Marca
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {allFonts.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Nenhuma fonte cadastrada. Use a aba &quot;Fontes&quot; para adicionar.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {allFonts.map((font: any) => {
                        const isSelected = fontIds.includes(font.id);
                        return (
                          <label
                            key={font.id}
                            className={`flex items-center gap-3 rounded-md border p-3 cursor-pointer transition-colors ${
                              isSelected ? "border-primary bg-primary/5" : "hover:bg-muted"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {
                                setFontIds((prev) =>
                                  prev.includes(font.id)
                                    ? prev.filter((fid) => fid !== font.id)
                                    : [...prev, font.id]
                                );
                                markDirty();
                              }}
                              className="rounded"
                            />
                            <Type className="h-4 w-4 text-muted-foreground" />
                            <div className="flex-1">
                              <p className="text-sm font-medium">{font.name}</p>
                              <p className="text-[10px] text-muted-foreground">
                                {font.family} · {font.weight} · {font.style}
                              </p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Users */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Usuários com Acesso
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {(Array.isArray(allUsers) ? allUsers : []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum usuário encontrado</p>
                  ) : (
                    <div className="space-y-1">
                      {(Array.isArray(allUsers) ? allUsers : []).map((user: any) => {
                        const isSelected = userIds.includes(user.id);
                        return (
                          <label
                            key={user.id}
                            className={`flex items-center gap-3 rounded-md border p-3 cursor-pointer transition-colors ${
                              isSelected ? "border-primary bg-primary/5" : "hover:bg-muted"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {
                                setUserIds((prev) =>
                                  prev.includes(user.id)
                                    ? prev.filter((uid) => uid !== user.id)
                                    : [...prev, user.id]
                                );
                                markDirty();
                              }}
                              className="rounded"
                            />
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary">
                              {user.name?.charAt(0)?.toUpperCase() || "U"}
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-medium">{user.name || user.email}</p>
                              <p className="text-[10px] text-muted-foreground">{user.email}</p>
                            </div>
                            <Badge variant="secondary" className="text-[10px]">
                              {user.role}
                            </Badge>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Sticky save bar */}
              {dirty && (
                <div className="sticky bottom-4 flex justify-end">
                  <Button
                    onClick={handleSave}
                    disabled={updateBrand.isPending}
                    className="shadow-lg"
                  >
                    {updateBrand.isPending ? (
                      <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="mr-1 h-4 w-4" />
                    )}
                    Salvar Alterações
                  </Button>
                </div>
              )}
            </div>
          </TabsContent>
        )}

        {/* Tab: Fontes */}
        {canEdit && (
          <TabsContent value="fonts">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">Fontes</h2>
                  <p className="text-sm text-muted-foreground">
                    Gerencie as fontes disponíveis para templates e marcas
                  </p>
                </div>
                <Dialog open={fontDialogOpen} onOpenChange={setFontDialogOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="mr-2 h-4 w-4" />
                      Nova Fonte
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Adicionar Fonte</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Nome de exibição</Label>
                        <Input
                          value={fontName}
                          onChange={(e) => setFontName(e.target.value)}
                          placeholder="Ex: Montserrat Bold"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Família CSS</Label>
                        <Input
                          value={fontFamily}
                          onChange={(e) => setFontFamily(e.target.value)}
                          placeholder="Ex: Montserrat"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Peso</Label>
                          <Select value={fontWeight} onValueChange={setFontWeight}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="100">100 - Thin</SelectItem>
                              <SelectItem value="200">200 - Extra Light</SelectItem>
                              <SelectItem value="300">300 - Light</SelectItem>
                              <SelectItem value="400">400 - Regular</SelectItem>
                              <SelectItem value="500">500 - Medium</SelectItem>
                              <SelectItem value="600">600 - Semi Bold</SelectItem>
                              <SelectItem value="700">700 - Bold</SelectItem>
                              <SelectItem value="800">800 - Extra Bold</SelectItem>
                              <SelectItem value="900">900 - Black</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Estilo</Label>
                          <Select value={fontStyle} onValueChange={setFontStyle}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="normal">Normal</SelectItem>
                              <SelectItem value="italic">Itálico</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Arquivo</Label>
                        <Input
                          type="file"
                          accept=".ttf,.otf,.woff,.woff2"
                          onChange={(e) => setFontFile(e.target.files?.[0] || null)}
                        />
                        <p className="text-xs text-muted-foreground">
                          TTF, OTF, WOFF, WOFF2
                        </p>
                      </div>
                      <Button
                        onClick={handleUploadFont}
                        disabled={uploadFont.isPending || !fontFile || !fontName || !fontFamily}
                        className="w-full"
                      >
                        {uploadFont.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Enviar Fonte
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>

              {fontsLoading ? (
                <div className="flex justify-center py-16">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : allFonts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16">
                  <Type className="mb-4 h-16 w-16 text-muted-foreground" />
                  <h3 className="text-lg font-medium">Nenhuma fonte</h3>
                  <p className="text-sm text-muted-foreground">
                    Adicione fontes para usar nos templates e marcas
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {allFonts.map((font: any) => (
                    <Card key={font.id}>
                      <CardContent className="flex items-center gap-3 p-4">
                        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted">
                          <Type className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{font.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {font.family} · {font.weight} · {font.style}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {font.mimeType?.split("/").pop()?.toUpperCase() || "FONT"}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => handleDeleteFont(font.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
