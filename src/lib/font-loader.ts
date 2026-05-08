export interface FontInfo {
  id: string;
  family: string;
  weight: string;
  style: string;
}

export async function loadFont(font: FontInfo): Promise<void> {
  const fontUrl = `/api/fonts/${font.id}/file`;
  const fontFace = new FontFace(font.family, `url(${fontUrl})`, {
    weight: font.weight,
    style: font.style as FontFaceSetLoadStatus,
  });
  const loaded = await fontFace.load();
  document.fonts.add(loaded);
}

export async function loadTemplateFonts(fonts: FontInfo[]): Promise<void> {
  await Promise.all(fonts.map(loadFont));
}
