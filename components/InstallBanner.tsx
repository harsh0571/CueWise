"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "dilwise_install_dismissed_until";
const LEGACY_DISMISS_KEY = "cuewise_install_dismissed_until";
const DISMISS_EVENT = "dilwise-install-dismiss";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function subscribeToDismiss(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(DISMISS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(DISMISS_EVENT, callback);
  };
}

function getIsDismissed(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw =
      window.localStorage.getItem(DISMISS_KEY) ||
      window.localStorage.getItem(LEGACY_DISMISS_KEY);
    if (!raw) return false;
    const until = Number.parseInt(raw, 10);
    return Number.isFinite(until) && Date.now() < until;
  } catch {
    return false;
  }
}

function getIsStandalone(): boolean {
  if (typeof window === "undefined") return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function getIsIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return isIos && isSafari;
}

export function InstallBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);

  const dismissed = useSyncExternalStore(
    subscribeToDismiss,
    getIsDismissed,
    () => true
  );
  const isStandalone = useSyncExternalStore(
    () => () => {},
    getIsStandalone,
    () => true
  );
  const isIosSafari = useSyncExternalStore(
    () => () => {},
    getIsIosSafari,
    () => false
  );

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalledNow(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isStandalone || installedNow || dismissed) {
    return null;
  }

  if (!deferredPrompt && !isIosSafari) {
    return null;
  }

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(
        DISMISS_KEY,
        String(Date.now() + SEVEN_DAYS_MS)
      );
      window.dispatchEvent(new Event(DISMISS_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalledNow(true);
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs text-stone-900 shadow-2xs">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-rose-700">
          {deferredPrompt ? (
            <Smartphone className="h-4 w-4" />
          ) : (
            <Share className="h-4 w-4" />
          )}
        </span>

        {deferredPrompt ? (
          <div className="min-w-0">
            <p className="font-semibold text-stone-900">
              Install Dilwise on your device
            </p>
            <p className="text-[11px] text-stone-500 truncate">
              Quick home-screen access &amp; discreet reflection nudges.
            </p>
          </div>
        ) : (
          <p className="text-xs leading-snug text-stone-800">
            Add Dilwise to your Home Screen: tap{" "}
            <span className="font-semibold">Share → Add to Home Screen</span>{" "}
            for full-screen access &amp; notifications.
          </p>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-1 rounded-xl bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Install</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install banner"
          className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
