"use client";

import { useRef } from "react";
import { ImagePlus, Lock, X } from "lucide-react";

interface ScreenshotUploadProps {
  imageDataUri: string | null;
  persistImage: boolean;
  onImageChange: (dataUri: string | null) => void;
  onPersistToggle: (persist: boolean) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

export function ScreenshotUploadButton({
  onImageChange,
  onError,
  disabled,
}: Pick<ScreenshotUploadProps, "onImageChange" | "onError" | "disabled">) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      onError("Please choose a PNG, JPEG, WebP, or GIF screenshot.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      onError("Screenshot is larger than 4 MB. Please crop or choose a smaller image.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onImageChange(reader.result);
      }
    };
    reader.onerror = () => {
      onError("Could not read the selected image file.");
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handleFileChange}
        disabled={disabled}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        title="Upload chat screenshot"
        aria-label="Upload chat screenshot"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-slate-600 hover:bg-stone-100 hover:text-slate-900 disabled:opacity-50 transition-colors"
      >
        <ImagePlus className="h-4 w-4" />
      </button>
    </>
  );
}

export function ScreenshotPreviewBar({
  imageDataUri,
  persistImage,
  onImageChange,
  onPersistToggle,
}: Omit<ScreenshotUploadProps, "onError" | "disabled">) {
  if (!imageDataUri) return null;

  return (
    <div className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
      <div className="flex items-center gap-2.5 min-w-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageDataUri}
          alt="Selected chat screenshot preview"
          className="h-11 w-11 shrink-0 rounded-lg border border-stone-200 object-cover"
        />
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-medium text-slate-800 truncate">
            Screenshot attached for analysis
          </p>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={persistImage}
              onChange={(e) => onPersistToggle(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-stone-300 text-teal-700 focus:ring-teal-600"
            />
            <Lock className="h-3 w-3 text-slate-400" />
            <span>Save image in chat history (off by default)</span>
          </label>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onImageChange(null)}
        aria-label="Remove screenshot"
        className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-200/70 hover:text-slate-700 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
