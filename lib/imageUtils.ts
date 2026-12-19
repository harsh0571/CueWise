import { MAX_SCREENSHOT_BYTES, MAX_SCREENSHOTS_PER_MESSAGE } from "./schemas";

const MAX_DIMENSION = 1600;
const TARGET_COMPRESSED_BYTES = 700 * 1024; // ~700 KB per image so 5 stay < 3.5 MB
const SUPPORTED_DIRECT_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read image data."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Unable to decode image."));
    img.src = src;
  });
}

function approxDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return dataUrl.length;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.floor((base64Len * 3) / 4);
}

/**
 * Compresses and scales down an image file client-side when needed so
 * multi-screenshot payloads stay fast and within API body limits.
 */
export async function prepareScreenshotDataUri(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please attach image files only (PNG, JPEG, WebP, or GIF).");
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const needsResize =
    img.naturalWidth > MAX_DIMENSION || img.naturalHeight > MAX_DIMENSION;
  const isDirectSupported = SUPPORTED_DIRECT_TYPES.has(file.type.toLowerCase());

  if (
    !needsResize &&
    isDirectSupported &&
    file.size <= TARGET_COMPRESSED_BYTES
  ) {
    return rawDataUrl;
  }

  const scale = needsResize
    ? Math.min(
        MAX_DIMENSION / img.naturalWidth,
        MAX_DIMENSION / img.naturalHeight
      )
    : 1;
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    if (file.size <= MAX_SCREENSHOT_BYTES && isDirectSupported) {
      return rawDataUrl;
    }
    throw new Error("Could not prepare image for upload.");
  }

  // Fill white behind transparent PNGs when converting to JPEG.
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let compressed = canvas.toDataURL("image/jpeg", 0.85);
  if (approxDataUrlBytes(compressed) > TARGET_COMPRESSED_BYTES) {
    compressed = canvas.toDataURL("image/jpeg", 0.72);
  }
  if (approxDataUrlBytes(compressed) > MAX_SCREENSHOT_BYTES) {
    throw new Error(
      "Screenshot is still larger than 4 MB after compression. Please crop it smaller."
    );
  }

  return compressed;
}

export async function prepareMultipleScreenshots(
  files: File[],
  existingCount: number
): Promise<{
  added: string[];
  error: string | null;
}> {
  const imageFiles = files.filter((f) => f.type.startsWith("image/"));
  if (imageFiles.length === 0) {
    return {
      added: [],
      error: "Only image files (PNG, JPEG, WebP, GIF) can be attached.",
    };
  }

  const remainingSlots = MAX_SCREENSHOTS_PER_MESSAGE - existingCount;
  if (remainingSlots <= 0) {
    return {
      added: [],
      error: `You can attach up to ${MAX_SCREENSHOTS_PER_MESSAGE} screenshots per message.`,
    };
  }

  const filesToProcess = imageFiles.slice(0, remainingSlots);
  const added: string[] = [];
  let warning: string | null =
    imageFiles.length > remainingSlots
      ? `Only the first ${remainingSlots} image${remainingSlots === 1 ? "" : "s"} were added (max ${MAX_SCREENSHOTS_PER_MESSAGE} per message).`
      : null;

  for (const file of filesToProcess) {
    try {
      const dataUri = await prepareScreenshotDataUri(file);
      added.push(dataUri);
    } catch (err) {
      warning =
        err instanceof Error
          ? err.message
          : "One of the selected images could not be processed.";
    }
  }

  return { added, error: warning };
}
