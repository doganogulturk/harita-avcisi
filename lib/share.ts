"use client";

import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { useSyncExternalStore } from "react";
import { messages } from "@/lib/i18n";

const noSubscription = () => () => {};
const isShareAvailable = () => Capacitor.isNativePlatform() || typeof navigator.share === "function";

/**
 * Sistemin paylaşma menüsü açılabilir mi: mobil uygulamada her zaman (@capacitor/share; Android'in WebView'inde
 * tarayıcının paylaşma API'si yok), sitede tarayıcı destekliyorsa (telefonlar, bazı masaüstleri). Sunucuda çizilen
 * ilk halde yok sayılır, uyuşmazlık olmaz.
 */
export function useCanShare() {
  return useSyncExternalStore(noSubscription, isShareAvailable, () => false);
}

/** Paylaşma menüsünü açar. Kullanıcı menüyü kapatırsa ya da paylaşma olmazsa sessizce biter. */
export async function shareLink({ text, url }: { text: string; url: string }) {
  const title = messages().brand.name;
  try {
    if (Capacitor.isNativePlatform()) await Share.share({ title, text, url, dialogTitle: title });
    else await navigator.share({ title, text, url });
  } catch {
    // Menü kapatıldı ya da paylaşma desteklenmiyor; yapılacak bir şey yok.
  }
}
