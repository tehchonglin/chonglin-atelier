export interface CompressedImage {
  file: File;
  width: number;
  height: number;
  sizeKb: number;
  previewUrl: string;
}

const MAX_WIDTH = 800;
const TARGET_BYTES = 175 * 1024;

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image file."));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("WebP encoding failed in this browser."));
      },
      "image/webp",
      quality,
    );
  });
}

/**
 * Resizes an image client-side to <= 800px wide and encodes as WebP (~150 KB target)
 * so uploads stay well below Vercel's 4.5 MB body limit and conserve Blob storage.
 */
export async function compressToWebP(input: File): Promise<CompressedImage> {
  const img = await loadImageElement(input);
  const scale = img.naturalWidth > MAX_WIDTH ? MAX_WIDTH / img.naturalWidth : 1;
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context is unavailable.");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);

  let blob = await canvasToBlob(canvas, 0.8);
  if (blob.size > TARGET_BYTES) {
    blob = await canvasToBlob(canvas, 0.68);
  }
  if (blob.size > TARGET_BYTES * 1.4) {
    blob = await canvasToBlob(canvas, 0.55);
  }

  const baseName = input.name.replace(/\.[^.]+$/, "") || "garment";
  const file = new File([blob], `${baseName}.webp`, { type: "image/webp" });
  const previewUrl = URL.createObjectURL(blob);

  return {
    file,
    width,
    height,
    sizeKb: Math.max(1, Math.round(blob.size / 1024)),
    previewUrl,
  };
}
