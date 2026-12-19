"use client";

import { useRef } from "react";
import { Paperclip, X } from "lucide-react";
import { prepareMultipleScreenshots } from "@/lib/imageUtils";
import { MAX_SCREENSHOTS_PER_MESSAGE } from "@/lib/schemas";

interface ScreenshotAttachButtonProps {
  currentCount: number;
  onImagesAdded: (dataUris: string[]) => void;
  onError: (message: string | null) => void;
  disabled?: boolean;
  fileInputRef?: React.RefObject<HTMLInputElement | null>;
}

export function ScreenshotAttachButton({
  currentCount,
  onImagesAdded,
  onError,
  disabled,
  fileInputRef,
}: ScreenshotAttachButtonProps) {
  const internalRef = useRef<HTMLInputElement>(null);
  const inputRef = fileInputRef ?? internalRef;

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    event.target.value = "";

    const { added, error } = await prepareMultipleScreenshots(
      files,
      currentCount
    );
    if (added.length > 0) {
      onImagesAdded(added);
    }
    onError(error);
  };

  const atLimit = currentCount >= MAX_SCREENSHOTS_PER_MESSAGE;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileChange}
        disabled={disabled || atLimit}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || atLimit}
        title={
          atLimit
            ? `Max ${MAX_SCREENSHOTS_PER_MESSAGE} screenshots attached`
            : "Attach screenshots (up to 5)"
        }
        aria-label="Attach screenshots"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-40 transition-colors"
      >
        <Paperclip className="h-[18px] w-[18px]" />
      </button>
    </>
  );
}

interface ScreenshotThumbnailStripProps {
  images: string[];
  onRemove: (index: number) => void;
}

export function ScreenshotThumbnailStrip({
  images,
  onRemove,
}: ScreenshotThumbnailStripProps) {
  if (images.length === 0) return null;

  return (
    <div className="flex items-center gap-2 overflow-x-auto px-3 pt-3 pb-1">
      {images.map((uri, idx) => (
        <div
          key={`${idx}-${uri.slice(0, 32)}`}
          className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-50"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={uri}
            alt={`Screenshot ${idx + 1}`}
            className="h-full w-full object-cover"
          />
          <span
            aria-label={`Order ${idx + 1}`}
            className="absolute bottom-1 left-1 flex h-4 min-w-4 items-center justify-center rounded-md bg-stone-900/80 px-1 text-[10px] font-semibold text-white tabular-nums"
          >
            {idx + 1}
          </span>
          <button
            type="button"
            onClick={() => onRemove(idx)}
            aria-label={`Remove screenshot ${idx + 1}`}
            className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-stone-900/80 text-white hover:bg-stone-900 transition-colors"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
