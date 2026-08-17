'use client';

/**
 * Client-side image helpers. The background removal library is loaded from
 * an ESM CDN at runtime (via webpackIgnore) so Next's SWC compiler never
 * tries to parse its ~10 MB of pre-bundled WASM/ONNX shim code. Trade-off:
 * requires a working internet connection on first use, but zero build-time
 * cost and no bundle bloat.
 *
 * Model weights (~50 MB) download on first call and are cached by the
 * browser for subsequent runs.
 */

const CDN_URL = 'https://esm.sh/@imgly/background-removal@1.7.0?bundle-deps';

interface BackgroundRemovalModule {
  removeBackground: (input: string | Blob | File) => Promise<Blob>;
}

let modulePromise: Promise<BackgroundRemovalModule> | null = null;

async function loadModule(): Promise<BackgroundRemovalModule> {
  if (typeof window === 'undefined') {
    throw new Error('Background removal is only available in the browser.');
  }
  if (!modulePromise) {
    modulePromise = import(
      /* webpackIgnore: true */
      /* @vite-ignore */
      CDN_URL
    ) as Promise<BackgroundRemovalModule>;
  }
  return modulePromise;
}

/** Convert any Blob (PNG, JPEG, etc.) to a base64 data URL. */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('FileReader did not return a string'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Remove the background from an image. Returns a transparent-background PNG
 * as a data URL.
 */
export async function removeBackgroundInBrowser(imageUrl: string): Promise<string> {
  const mod = await loadModule();
  const blob = await mod.removeBackground(imageUrl);
  return blobToDataUrl(blob);
}

/**
 * Composite a transparent-background image onto a solid color background.
 * Returns a JPEG data URL (much smaller than PNG for photo-like content).
 */
export async function compositeOnColor(
  transparentImageUrl: string,
  color: string,
): Promise<string> {
  const img = await loadImage(transparentImageUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.92);
}

/**
 * Take a transparent-background PNG, find the person's tight bounding box
 * via alpha inspection, and re-render them centered on a fresh canvas of a
 * chosen aspect ratio. Result looks like a mannequin standing isolated in
 * a frame.
 */
export interface StandardizeOptions {
  /** Target canvas aspect ratio (width / height). Defaults to 3/4 (portrait). */
  aspectRatio?: number;
  /** Fraction of the shorter axis used as padding around the subject. */
  paddingRatio?: number;
  /** Background color to composite onto. */
  color?: string;
  /** JPEG quality (0-1). */
  quality?: number;
}

export async function standardizeToMannequinFrame(
  transparentImageUrl: string,
  opts: StandardizeOptions = {},
): Promise<string> {
  const {
    aspectRatio = 3 / 4,
    paddingRatio = 0.06,
    color = '#e5e7eb',
    quality = 0.92,
  } = opts;

  const img = await loadImage(transparentImageUrl);
  const src = document.createElement('canvas');
  src.width = img.naturalWidth;
  src.height = img.naturalHeight;
  const srcCtx = src.getContext('2d');
  if (!srcCtx) throw new Error('Canvas 2D context unavailable');
  srcCtx.drawImage(img, 0, 0);

  const bbox = findAlphaBoundingBox(srcCtx, src.width, src.height);
  if (!bbox) {
    // Nothing opaque — fall back to just compositing on color.
    return compositeOnColor(transparentImageUrl, color);
  }

  const subjectW = bbox.right - bbox.left + 1;
  const subjectH = bbox.bottom - bbox.top + 1;

  // Compose a target canvas at chosen aspect ratio. Fit the subject inside
  // it with padding, keeping the subject's original aspect ratio.
  const targetH = Math.max(subjectH, Math.round(subjectW / aspectRatio));
  const targetW = Math.round(targetH * aspectRatio);

  // Enforce padding by shrinking the subject to fit inside targetW/H minus
  // padding on all sides.
  const pad = Math.round(Math.min(targetW, targetH) * paddingRatio);
  const availableW = targetW - pad * 2;
  const availableH = targetH - pad * 2;
  const scale = Math.min(availableW / subjectW, availableH / subjectH, 1);
  const drawW = subjectW * scale;
  const drawH = subjectH * scale;
  const drawX = (targetW - drawW) / 2;
  const drawY = (targetH - drawH) / 2;

  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const outCtx = out.getContext('2d');
  if (!outCtx) throw new Error('Canvas 2D context unavailable');
  outCtx.fillStyle = color;
  outCtx.fillRect(0, 0, targetW, targetH);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(
    src,
    bbox.left,
    bbox.top,
    subjectW,
    subjectH,
    drawX,
    drawY,
    drawW,
    drawH,
  );
  return out.toDataURL('image/jpeg', quality);
}

interface BBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function findAlphaBoundingBox(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  alphaThreshold = 24,
): BBox | null {
  const data = ctx.getImageData(0, 0, width, height).data;
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > alphaThreshold) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < 0) return null;
  return { left, right, top, bottom };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}
