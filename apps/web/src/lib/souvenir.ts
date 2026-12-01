/** The souvenir photo's size, in pixels. */
export const SOUVENIR_W = 1200;
export const SOUVENIR_H = 800;

/** Draws an SVG of the page into a PNG: everything it shows is inside it, nothing is fetched. */
export async function svgToPng(svg: SVGSVGElement): Promise<Blob> {
  // A control character in a nickname is not allowed in XML: the image would not load.
  const source = new XMLSerializer()
    .serializeToString(svg)
    .replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, ' ');
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = SOUVENIR_W;
  canvas.height = SOUVENIR_H;
  canvas.getContext('2d')?.drawImage(image, 0, 0, SOUVENIR_W, SOUVENIR_H);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/png'),
  );
}

/** Hands the file to the player, in their browser: it is sent nowhere. */
export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Once the browser has taken it.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
