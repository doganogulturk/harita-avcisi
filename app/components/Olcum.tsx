"use client";

import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useEffect } from "react";
import { arkaPlanaGecti, girisleriIzle, olcumuBaslat, onPlanaGeldi } from "@/lib/olcum";

/**
 * Ölçümün oturumunu yönetir (lib/olcum.ts): sayfa açılınca oturum başlar, uygulama arka plana geçince bekleyen
 * olaylar gönderilir, 30 dakikadan uzun arka planda kalıp dönülünce yeni oturum açılır. Uygulamada Capacitor'ın
 * appStateChange'i, sitede visibilitychange kullanılır (ikisi birden gelse de zararsızdır).
 */
export function Olcum() {
  useEffect(() => {
    olcumuBaslat();
    const izlemeyiBitir = girisleriIzle();
    const gorunurluk = () => (document.hidden ? arkaPlanaGecti() : onPlanaGeldi());
    document.addEventListener("visibilitychange", gorunurluk);
    window.addEventListener("pagehide", arkaPlanaGecti);
    const uygulama = Capacitor.isNativePlatform()
      ? App.addListener("appStateChange", ({ isActive }) => (isActive ? onPlanaGeldi() : arkaPlanaGecti()))
      : null;
    return () => {
      izlemeyiBitir();
      document.removeEventListener("visibilitychange", gorunurluk);
      window.removeEventListener("pagehide", arkaPlanaGecti);
      void uygulama?.then((handle) => handle.remove());
    };
  }, []);

  return null;
}
