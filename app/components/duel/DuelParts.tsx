"use client";

import { messages } from "@/lib/i18n";
import Image from "next/image";
import { useState } from "react";
import { DUEL_MODES, DUEL_RULES, variantFor, type DuelRule, type DuelSettings } from "@/lib/duel";
import { type BoardVariant, type GameMode } from "@/lib/game";
import { kaydet } from "@/lib/olcum";
import { type PaylasimYeri } from "@/lib/olcum-olaylar";
import { shareLink, useCanShare } from "@/lib/share";
import { shareUrl } from "@/lib/site";
import { useShownCountry } from "@/lib/versus-map";
import { CountryPicker } from "../intro/CountryPicker";

/** Düelloda oyuncunun kendisi hep mavi, rakibi hep turuncu. */
export type DuelTone = "me" | "opponent";

export const TONE_TEXT: Record<DuelTone, string> = { me: "text-sky-600", opponent: "text-orange-500" };

const AVATAR_TONE: Record<DuelTone, string> = {
  me: "bg-sky-100 text-sky-700 ring-sky-400",
  opponent: "bg-orange-100 text-orange-700 ring-orange-400",
};

const AVATAR_SIZE = {
  sm: "h-9 w-9 text-sm ring-2",
  md: "h-14 w-14 text-2xl ring-4 lg:h-16 lg:w-16",
  lg: "h-20 w-20 text-3xl ring-4 lg:h-24 lg:w-24 lg:text-4xl",
  /** Düello lobisi: dikey telefonda iki kart yan yana sığsın diye küçük, genişledikçe büyür. */
  lobby: "h-14 w-14 text-2xl ring-4 sm:h-20 sm:w-20 sm:text-3xl lg:h-24 lg:w-24 lg:text-4xl",
};

export function DuelAvatar({ name, avatar, tone, size = "sm" }: { name: string; avatar: string | null; tone: DuelTone; size?: keyof typeof AVATAR_SIZE }) {
  const className = `flex shrink-0 items-center justify-center rounded-full font-bold ${AVATAR_SIZE[size]} ${AVATAR_TONE[tone]}`;
  if (avatar) {
    return <Image alt="" className={`${className} object-cover`} height={96} referrerPolicy="no-referrer" src={avatar} unoptimized width={96} />;
  }
  return <span className={className}>{name.slice(0, 1).toUpperCase()}</span>;
}

/** Başlık: ortada yazı, iki yanında solan çizgiler ve parlayan noktalar (sonuç ekranındaki "Yeni oyun" gibi). */
export function GlowHeading({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-transparent via-cyan-300 to-cyan-500" />
      <span aria-hidden="true" className="glow-dot h-1.5 w-1.5 rounded-full bg-cyan-500 shadow-[0_0_8px_2px_rgb(6_182_212/0.6)]" />
      <span className="font-display text-lg font-bold tracking-[0.18em] text-slate-900 uppercase">{children}</span>
      <span aria-hidden="true" className="glow-dot h-1.5 w-1.5 rounded-full bg-cyan-500 shadow-[0_0_8px_2px_rgb(6_182_212/0.6)]" />
      <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-l from-transparent via-cyan-300 to-cyan-500" />
    </div>
  );
}

export const SHIMMER_BUTTON =
  "shimmer flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-cyan-500 to-cyan-700 px-6 py-3.5 font-display text-xl font-bold text-white shadow-lg shadow-cyan-600/30 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-cyan-500/40 active:translate-y-0 active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-cyan-200 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60";

function WorldIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4 text-cyan-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
    </svg>
  );
}

/**
 * Harita ve mod seçimi, başka modla rövanş isterken: açılır menülü ülke (Türkiye: Şehir, Plaka · ABD: Eyalet, Kısaltma…) ve
 * Dünya. Menüden ülke seçilince o ülkenin aynı türü, yoksa ilk modu seçilir.
 */
export function ModePicker({ mode, variant, onChange }: { mode: GameMode; variant: BoardVariant; onChange: (mode: GameMode, variant: BoardVariant) => void }) {
  const { known, shown, isWorldFirst } = useShownCountry(mode);
  const groups = (isWorldFirst ? ["world", shown] : [shown, "world"]).flatMap((id) => DUEL_MODES.filter((group) => group.mode === id));
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-slate-900">{messages().duel.mapAndMode}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {groups.map((group) => {
          const isGroupSelected = mode === group.mode;
          return (
            <div
              className={`rounded-2xl border-2 p-4 transition ${isGroupSelected ? "border-cyan-500 bg-cyan-50/60" : "border-slate-200"}`}
              key={group.mode === "world" ? "world" : "country"}
            >
              {group.mode === "world" ? (
                <p className={`flex items-center gap-1.5 font-display text-base font-bold short:text-sm lg:text-lg ${isGroupSelected ? "text-slate-900" : "text-slate-500"}`}>
                  <WorldIcon /> {group.title}
                </p>
              ) : (
                <CountryPicker home={known} onPick={(country) => onChange(country, variantFor(country, variant))} shown={shown} tone="light" />
              )}
              <div aria-label={group.title} className="mt-3 flex flex-wrap gap-2" role="radiogroup">
                {group.options.map((option) => {
                  const isSelected = isGroupSelected && variant === option.variant;
                  return (
                    <button
                      aria-checked={isSelected}
                      className={`rounded-full px-4 py-1.5 text-sm font-bold transition focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none ${
                        isSelected ? "bg-cyan-600 text-white shadow-sm" : "border border-slate-200 bg-white text-slate-600 hover:border-cyan-300 hover:text-cyan-700"
                      }`}
                      key={option.variant}
                      onClick={() => onChange(group.mode, option.variant)}
                      role="radio"
                      type="button"
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Düello kuralı: Kapan kazanır ya da Herkes puan alır. */
export function RulePicker({ rule, onChange }: { rule: DuelRule; onChange: (rule: DuelRule) => void }) {
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-slate-900">{messages().duel.rule}</p>
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
        {(Object.keys(DUEL_RULES) as DuelRule[]).map((option) => {
          const isSelected = rule === option;
          return (
            <button
              aria-checked={isSelected}
              className={`rounded-2xl border-2 p-4 text-left transition focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none ${
                isSelected ? "border-cyan-500 bg-gradient-to-br from-cyan-50 to-white shadow-md shadow-cyan-500/10" : "border-slate-200 hover:border-cyan-300"
              }`}
              key={option}
              onClick={() => onChange(option)}
              role="radio"
              type="button"
            >
              <span className={`block font-display text-xl font-bold ${isSelected ? "text-slate-900" : "text-slate-600"}`}>
                {DUEL_RULES[option].icon} {DUEL_RULES[option].label}
              </span>
              <span className="mt-1 block text-sm text-slate-500">{DUEL_RULES[option].summary}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Düello kurarken ve başka modla rövanş isterken: harita, mod ve kural. */
export function DuelSettingsPicker({ value, onChange }: { value: DuelSettings; onChange: (value: DuelSettings) => void }) {
  return (
    <div className="flex flex-col gap-5">
      <ModePicker mode={value.mode} onChange={(mode, variant) => onChange({ ...value, mode, variant })} variant={value.variant} />
      <RulePicker onChange={(rule) => onChange({ ...value, rule })} rule={value.rule} />
    </div>
  );
}

/** Paylaşma satırı: kod, bağlantıyı kopyalama ve (telefonda ve mobil uygulamada) paylaşma menüsü. */
export function ShareCode({ code, path, label, shareText, from }: { code: string; path: string; label: string; shareText: string; from: PaylasimYeri }) {
  const [isCopied, setIsCopied] = useState(false);
  const url = shareUrl(path);
  const canShare = useCanShare();

  const copy = async () => {
    kaydet("paylasildi", { nereden: from, yol: "kopya" });
    try {
      await navigator.clipboard.writeText(url);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), 2000);
    } catch {
      // Pano kullanılamıyorsa kod ekranda zaten okunuyor.
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-slate-500">
      {label}
      <span className="rounded-lg bg-slate-100 px-3 py-1 font-mono text-lg font-bold tracking-[0.3em] text-slate-900">{code}</span>
      <button className="font-semibold text-cyan-700 underline-offset-4 hover:underline" onClick={copy} type="button">
        {isCopied ? messages().duel.copied : messages().duel.copyLink}
      </button>
      {canShare && (
        <button
          className="font-semibold text-cyan-700 underline-offset-4 hover:underline"
          onClick={() => {
            kaydet("paylasildi", { nereden: from, yol: "menu" });
            void shareLink({ text: shareText, url });
          }}
          type="button"
        >
          {messages().duel.share}
        </button>
      )}
    </div>
  );
}
