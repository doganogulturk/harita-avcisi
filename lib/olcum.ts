"use client";

import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { useSyncExternalStore } from "react";
import { currentLocale, type Locale } from "@/lib/i18n";
import { type GirisDurumu, type Olay, type OlayOzellikleri } from "@/lib/olcum-olaylar";
import { getSupabaseClient } from "@/lib/supabase";
import { CURRENT_VERSION } from "@/lib/versions";

/**
 * Ölçüm: uygulamanın nasıl kullanıldığı anonim olarak sayılır (docs/OLCUM.md, supabase/schema.sql → "Ölçüm").
 *
 * - Cihaz kimliği ilk açılışta rastgele üretilir ve uygulama silinene kadar aynı kalır (uygulamada iOS/Android'in
 *   kalıcı ayar deposunda, sitede tarayıcıda). Oyuncunun hesabına bağlanmaz.
 * - Oturum, uygulama 30 dakikadan uzun arka planda kalınca biter; sonraki açılış yeni oturumdur ve
 *   `uygulama_acildi` ile başlar.
 * - Olaylar önce cihazdaki kuyruğa yazılır, 10 olayda, 5 saniyede ya da uygulama arka plana geçince toplu gönderilir.
 *   Gönderilemeyen (bağlantı yok) kuyrukta kalır. Sunucunun reddettiği parti atılır, sonsuza kadar denenmez.
 * - Hiçbir şey oyunu bekletmez ve hata fırlatmaz. Profil'deki "Kullanım istatistikleri" kapatılırsa kuyruk silinir,
 *   olay ne kuyruğa girer ne gönderilir.
 */

const ACIK_KEY = "harita-avcisi:olcum";
const CIHAZ_KEY = "harita-avcisi:cihaz";
const KUYRUK_KEY = "harita-avcisi:olcum-kuyruk";
const OTURUM_KEY = "harita-avcisi:oturum";
const GELISTIRICI_KEY = "harita-avcisi:gelistirici";
/** Giriş olayını bir kez saymak için bu cihazda en son görülen hesabın kimliği (yalnızca cihazda; gönderilmez). */
const HESAP_KEY = "harita-avcisi:olcum-hesap";

export const OTURUM_ZAMAN_ASIMI_MS = 30 * 60 * 1000;
export const KUYRUK_SINIRI = 500;
const PARTI = 50;
const HEMEN_GONDER = 10;
const BEKLEME_MS = 5000;

export type Bekleyen = {
  olay: Olay;
  ozellikler: object;
  zaman: string;
  oturum_id: string;
  dil: Locale;
};

export type Oturum = { id: string; son: number };

// ---------------------------------------------------------------------------------------------------------------
// Saf kurallar (tests/olcum.test.ts)

/** Kayıtlı oturum sürüyor mu, yoksa yenisi mi açılmalı? */
export function oturumSuruyor(oturum: Oturum | null, simdi: number): oturum is Oturum {
  return oturum !== null && simdi - oturum.son <= OTURUM_ZAMAN_ASIMI_MS;
}

/** Kuyruğa ekler; sınırı aşarsa en eskiler atılır (cihaz hiç bağlanamıyorsa depolama dolmasın). */
export function kuyrugaEkle(kuyruk: Bekleyen[], olay: Bekleyen): Bekleyen[] {
  const yeni = [...kuyruk, olay];
  return yeni.length > KUYRUK_SINIRI ? yeni.slice(yeni.length - KUYRUK_SINIRI) : yeni;
}

/**
 * Sunucu partiyi reddettiyse (geçersiz olay, günlük sınır: PostgreSQL hata kodları beş karakterdir) parti atılır.
 * Ağ hatası, sunucuya ulaşılamaması ya da henüz kurulmamış fonksiyon (PGRST…) geçicidir; parti kuyrukta kalır.
 */
export function kaliciHataMi(error: { code?: string } | null): boolean {
  return Boolean(error?.code && /^[0-9A-Z]{5}$/.test(error.code));
}

// ---------------------------------------------------------------------------------------------------------------
// Depolama

function oku(key: string, depo: "local" | "session" = "local"): string | null {
  try {
    return (depo === "local" ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}

function yaz(key: string, value: string | null, depo: "local" | "session" = "local") {
  try {
    const storage = depo === "local" ? localStorage : sessionStorage;
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    // Depolama kapalı; ölçüm bu sayfa yaşamıyla sınırlı kalır.
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Açık / kapalı (Profil → Ayarlar)

const dinleyiciler = new Set<() => void>();
let bellekteAcik = true;

function olcumAcikMi(): boolean {
  const stored = oku(ACIK_KEY);
  return stored === null ? bellekteAcik : stored !== "off";
}

export function setOlcumAcik(acik: boolean) {
  bellekteAcik = acik;
  yaz(ACIK_KEY, acik ? "on" : "off");
  if (!acik) {
    kuyruk = [];
    yaz(KUYRUK_KEY, null);
  }
  dinleyiciler.forEach((dinleyici) => dinleyici());
}

export function useOlcumAcik() {
  return useSyncExternalStore(
    (dinleyici) => {
      dinleyiciler.add(dinleyici);
      return () => {
        dinleyiciler.delete(dinleyici);
      };
    },
    olcumAcikMi,
    () => true,
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Geliştirici işareti: kendi denemelerin analize girmesin.

function gelistiriciMi(): boolean {
  return process.env.NODE_ENV !== "production" || oku(GELISTIRICI_KEY) === "1";
}

/** Sitede `?gelistirici=1` (kaldırmak için `=0`) bir kez açılınca bu cihaz işaretlenir. */
function adrestekiIsaretiAl() {
  try {
    const isaret = new URLSearchParams(window.location.search).get("gelistirici");
    if (isaret === "1") yaz(GELISTIRICI_KEY, "1");
    if (isaret === "0") yaz(GELISTIRICI_KEY, null);
  } catch {
    // Adres okunamadı.
  }
}

/** Hakkında'da sürüm satırına yedi dokunuş: işareti açar ya da kapatır, yeni durumu döndürür. */
export function gelistiriciIsaretiniDegistir(): boolean {
  const acik = oku(GELISTIRICI_KEY) !== "1";
  yaz(GELISTIRICI_KEY, acik ? "1" : null);
  return acik;
}

export function gelistiriciIsaretliMi(): boolean {
  return oku(GELISTIRICI_KEY) === "1";
}

// ---------------------------------------------------------------------------------------------------------------
// Kimlikler

let cihazSozu: Promise<{ id: string; yeni: boolean }> | null = null;

/** Cihaz kimliği; ilk çağrıda üretilir. Uygulamada kalıcı ayar deposunda (WebView verisi silinse de kalır). */
function cihazKimligi(): Promise<{ id: string; yeni: boolean }> {
  cihazSozu ??= (async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const { value } = await Preferences.get({ key: CIHAZ_KEY });
        if (value) return { id: value, yeni: false };
        const id = crypto.randomUUID();
        await Preferences.set({ key: CIHAZ_KEY, value: id });
        return { id, yeni: true };
      } catch {
        // Eklenti çalışmazsa tarayıcı deposuna düşülür.
      }
    }
    const stored = oku(CIHAZ_KEY);
    if (stored) return { id: stored, yeni: false };
    const id = crypto.randomUUID();
    yaz(CIHAZ_KEY, id);
    return { id, yeni: true };
  })();
  return cihazSozu;
}

function platform(): "ios" | "android" | "web" {
  const value = Capacitor.getPlatform();
  return value === "ios" || value === "android" ? value : "web";
}

function cihazTipi(): "telefon" | "tablet" | "masaustu" {
  try {
    const dokunmatik = window.matchMedia("(pointer: coarse)").matches;
    if (!dokunmatik && !Capacitor.isNativePlatform()) return "masaustu";
    return Math.min(window.screen.width, window.screen.height) >= 600 ? "tablet" : "telefon";
  } catch {
    return "telefon";
  }
}

let oturum: Oturum | null = null;

function kayitliOturum(): Oturum | null {
  if (oturum) return oturum;
  try {
    const parsed = JSON.parse(oku(OTURUM_KEY, "session") ?? "null") as Oturum | null;
    return parsed && typeof parsed.id === "string" && typeof parsed.son === "number" ? parsed : null;
  } catch {
    return null;
  }
}

function oturumuKaydet(yeni: Oturum) {
  oturum = yeni;
  yaz(OTURUM_KEY, JSON.stringify(yeni), "session");
}

async function girisDurumu(): Promise<GirisDurumu> {
  try {
    const supabase = getSupabaseClient();
    const user = supabase ? (await supabase.auth.getSession()).data.session?.user : null;
    if (!user) return "girissiz";
    return user.is_anonymous ? "misafir" : "hesap";
  } catch {
    return "girissiz";
  }
}

/** Süren oturumun kimliği; süresi dolduysa yeni oturum açılır ve `uygulama_acildi` kuyruğa girer. */
function oturumKimligi(simdi = Date.now()): string {
  const kayitli = kayitliOturum();
  if (oturumSuruyor(kayitli, simdi)) {
    oturumuKaydet({ id: kayitli.id, son: simdi });
    return kayitli.id;
  }
  const id = crypto.randomUUID();
  oturumuKaydet({ id, son: simdi });
  const zaman = new Date(simdi).toISOString();
  void Promise.all([girisDurumu(), cihazKimligi()]).then(([giris, cihaz]) =>
    kuyruga({ olay: "uygulama_acildi", ozellikler: { giris, ilk_acilis: cihaz.yeni }, zaman, oturum_id: id, dil: currentLocale() }),
  );
  return id;
}

// ---------------------------------------------------------------------------------------------------------------
// Kuyruk ve gönderim

let kuyruk: Bekleyen[] | null = null;

function kuyruguOku(): Bekleyen[] {
  if (kuyruk) return kuyruk;
  try {
    const parsed = JSON.parse(oku(KUYRUK_KEY) ?? "[]") as Bekleyen[];
    kuyruk = Array.isArray(parsed) ? parsed : [];
  } catch {
    kuyruk = [];
  }
  return kuyruk;
}

function kuyruguYaz(yeni: Bekleyen[]) {
  kuyruk = yeni;
  yaz(KUYRUK_KEY, yeni.length ? JSON.stringify(yeni) : null);
}

let zamanlayici: ReturnType<typeof setTimeout> | null = null;

function kuyruga(olay: Bekleyen) {
  if (!olcumAcikMi()) return;
  const yeni = kuyrugaEkle(kuyruguOku(), olay);
  kuyruguYaz(yeni);
  if (yeni.length >= HEMEN_GONDER) void gonder();
  else zamanlayici ??= setTimeout(() => void gonder(), BEKLEME_MS);
}

let gonderiliyor = false;

export async function gonder() {
  if (zamanlayici) clearTimeout(zamanlayici);
  zamanlayici = null;
  const supabase = getSupabaseClient();
  if (gonderiliyor || !supabase || !olcumAcikMi()) return;
  gonderiliyor = true;
  try {
    const cihaz = await cihazKimligi();
    const sabit = { cihaz_id: cihaz.id, platform: platform(), cihaz_tipi: cihazTipi(), surum: CURRENT_VERSION, gelistirici: gelistiriciMi() };
    for (;;) {
      const parti = kuyruguOku().slice(0, PARTI);
      if (parti.length === 0) break;
      const { error } = await supabase.rpc("olaylari_ekle", { p_olaylar: parti.map((olay) => ({ ...sabit, ...olay })) });
      if (error && !kaliciHataMi(error)) break;
      // Gönderim sürerken eklenenler sona eklendi; gönderilen parti baştadır.
      kuyruguYaz(kuyruguOku().slice(parti.length));
    }
  } catch {
    // Ağ hatası: kuyruk sonraki denemede gönderilir.
  } finally {
    gonderiliyor = false;
  }
}

/** Bir olayı kaydeder. Ölçüm kapalıysa hiçbir şey yapmaz; hiçbir zaman hata fırlatmaz. */
export function kaydet<T extends Olay>(olay: T, ozellikler: OlayOzellikleri[T]) {
  if (typeof window === "undefined" || !olcumAcikMi()) return;
  try {
    const simdi = Date.now();
    const oturumId = oturumKimligi(simdi);
    kuyruga({ olay, ozellikler, zaman: new Date(simdi).toISOString(), oturum_id: oturumId, dil: currentLocale() });
  } catch {
    // Ölçüm oyunu bozmaz.
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Uygulamanın yaşam döngüsü (app/components/Olcum.tsx çağırır)

/** Sayfa açılınca: oturum başlar (ya da sayfa yenilendiyse sürer). */
export function olcumuBaslat() {
  adrestekiIsaretiAl();
  if (!olcumAcikMi()) return;
  oturumKimligi();
  if (kuyruguOku().length) void gonder();
}

/** Uygulama arka plana geçince: son etkinlik zamanı yazılır ve bekleyenler hemen gönderilir. */
export function arkaPlanaGecti() {
  const kayitli = kayitliOturum();
  if (kayitli) oturumuKaydet({ id: kayitli.id, son: Date.now() });
  void gonder();
}

/** Uygulama öne gelince: 30 dakikadan uzun arka planda kaldıysa yeni oturum açılır. */
export function onPlanaGeldi() {
  if (olcumAcikMi()) oturumKimligi();
}

/**
 * Oturum açılınca bir kez `giris_yapildi`. Cihazda en son görülen hesabın kimliği tutulur (gönderilmez); oturum yeni
 * bir hesapla açıldığında sayılır. Ölçümün ilk açılışında zaten açık olan oturum giriş sayılmaz.
 */
export function girisleriIzle(): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    const user = session?.user ?? null;
    const onceki = oku(HESAP_KEY);
    if (event === "SIGNED_OUT" || !user) {
      if (event === "SIGNED_OUT" || event === "INITIAL_SESSION") yaz(HESAP_KEY, "");
      return;
    }
    if (onceki === user.id) return;
    yaz(HESAP_KEY, user.id);
    if (onceki === null) return;
    const provider = user.app_metadata?.provider;
    const yontem = user.is_anonymous ? "misafir" : provider === "google" || provider === "apple" ? provider : "diger";
    kaydet("giris_yapildi", { yontem });
  });
  return () => data.subscription.unsubscribe();
}
