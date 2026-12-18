"use client";

import Link from "next/link";
import { Logo } from "../Logo";
import { DarkSystemBars } from "../NativeSystemBars";
import { currentLocale, messages, setLocale } from "@/lib/i18n";

/** Yasal sayfaların sırası; yasal sayfaların altındaki gezinme ile Profil ve Hakkında sayfalarının altındaki bağlantılar bunu kullanır. */
export const LEGAL_PAGES = [
  { href: "/gizlilik", get label() { return messages().legalLinks.privacy; } },
  { href: "/kvkk", get label() { return messages().legalLinks.kvkk; } },
  { href: "/kullanim-kosullari", get label() { return messages().legalLinks.terms; } },
  { href: "/hesap-silme", get label() { return messages().legalLinks.deletion; } },
] as const;

/** Metinlerdeki iletişim bilgileri; bir yerde değişsin diye burada. */
export const DATA_CONTROLLER = "Doğan Oğultürk";
export const CONTACT_EMAIL = "doganogulturk@gmail.com";

export function ContactEmail() {
  return <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
}

/** Bir dildeki sayfa: başlık, görünen son güncelleme tarihi ve metin. */
type LegalVariant = {
  title: string;
  /**
   * Görünen son güncelleme tarihi, ör. "13 Ekim 2026". Gizlilik, KVKK ve koşullarda okurun hangi sürümü okuduğunu
   * bilmesi için gerekir; yalnızca nasıl yapılır anlatan sayfada (hesap silme) verilmez.
   */
  updated?: string;
  body: React.ReactNode;
  /** Bilgi amaçlı çeviri (KVKK): üstte esas metnin Türkçe olduğunu söyleyen not ve Türkçeye geçiş bağlantısı çıkar. */
  isCourtesyTranslation?: boolean;
};

/**
 * Gizlilik, KVKK, kullanım koşulları ve hesap silme sayfalarının ortak iskeleti. Oyun ekranlarının aksine
 * kaydırılabilir; mağazalar bu sayfaların uygulama dışından da açılabilmesini istediği için sitede de durur. Metin arayüz
 * dilinde gösterilir.
 */
export function LegalPage({ tr, en }: { tr: LegalVariant; en?: LegalVariant }) {
  // Türkçe dışındaki dillerde İngilizce metin gösterilir (yasal metin altı dile çoğaltılmaz).
  const isEnglish = currentLocale() !== "tr";
  const page = isEnglish && en ? en : tr;
  const text = messages().legal;
  return (
    // Uzun metin: zemin ana ekranın deniz rengi ama düz (ışık lekeleri uzun sayfada uzayıp dağılırdı).
    <main className="safe-area min-h-[100dvh] bg-[#0b3a5b] text-white">
      <DarkSystemBars />
      <div className="mx-auto w-full max-w-2xl px-5 py-6 sm:py-10">
        <header className="flex items-center justify-between gap-4">
          <Link aria-label={text.homeAria} href="/">
            <Logo isHeading={false} onDark />
          </Link>
          <Link className="text-sm font-semibold text-cyan-300 underline-offset-2 hover:underline" href="/">
            {text.backToGame}
          </Link>
        </header>

        {isEnglish && en && text.englishOnly && <p className="mt-8 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-cyan-50">{text.englishOnly}</p>}

        {isEnglish && en?.isCourtesyTranslation && (
          <p className="mt-8 rounded-2xl border border-amber-300/40 bg-amber-400/15 px-4 py-3 text-sm text-amber-100">
            {text.courtesy}{" "}
            <button className="font-bold underline underline-offset-2 hover:text-white" lang="tr" onClick={() => setLocale("tr")} type="button">
              {text.readTurkish}
            </button>
          </p>
        )}

        <h1 className="mt-10 font-display text-4xl leading-tight font-bold">{page.title}</h1>
        {page.updated && <p className="mt-2 text-sm text-cyan-100/70">{text.updated(page.updated)}</p>}

        <article className="legal mt-8" lang={isEnglish && en ? "en" : "tr"}>
          {page.body}
        </article>

        <nav aria-label={text.nav} className="mt-12 flex flex-wrap gap-x-4 gap-y-2 border-t border-white/15 pt-6 text-sm">
          {LEGAL_PAGES.map((page) => (
            <Link className="font-semibold text-cyan-100/70 underline-offset-2 hover:text-cyan-200 hover:underline" href={page.href} key={page.href}>
              {page.label}
            </Link>
          ))}
        </nav>
      </div>
    </main>
  );
}
