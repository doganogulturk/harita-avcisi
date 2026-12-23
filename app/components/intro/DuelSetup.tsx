"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SignInPanel } from "../SignInPanel";
import { DUEL_RULES, duelChoice, duelPath, variantFor, type DuelRule } from "@/lib/duel";
import { BOARDS, type BoardId, type BoardVariant, type GameMode, type Player, type QuestionPrompt } from "@/lib/game";
import { createDuel } from "@/lib/hooks/useDuel";
import { kaydet } from "@/lib/olcum";
import { modOzellikleri } from "@/lib/olcum-olaylar";
import { useIsOnline } from "@/lib/hooks/useIsOnline";
import { messages } from "@/lib/i18n";
import { setDuelSettingsKey, useDuelSettingsKey, type DuelSettingsKey } from "@/lib/intro-preferences";
import { gameInfo } from "./games";
import { Field, SetupShell } from "./SetupParts";
import { BACK_PRIORITY, useBackHandler } from "@/lib/hooks/useBackHandler";

/** Harita ve moddan mod karosunun kimliği (dünyada adla sorulan mod "hard"). */
export function boardIdOf(map: GameMode, variant: BoardVariant): BoardId {
  return BOARDS.find((board) => board.mode === map && board.variant === variant)?.id ?? (map === "world" ? "world-hard" : map);
}

/** Önizlemede sorulan soru tipi: modun soruda gösterdiği şey. */
export function previewPromptFor(map: GameMode, variant: BoardVariant): QuestionPrompt {
  return duelChoice(map, variant).prompt ?? "name";
}

type DuelSetupProps = {
  map: GameMode;
  player: Player | null;
  supabaseConfigured: boolean;
  onMapChange: (map: GameMode) => void;
  onBack: () => void;
};

/** Adım 2, Düello: mod ve kural. Giriş yoksa önce giriş adımı gelir, giriş biter bitmez düello kurulur. */
export function DuelSetup({ map, player, supabaseConfigured, onMapChange, onBack }: DuelSetupProps) {
  // Düello sunucuda kurulur; bağlantı yokken tuş kapalıdır.
  const isOnline = useIsOnline();
  const router = useRouter();
  const [, storedVariant, rule] = useDuelSettingsKey().split("|") as [GameMode, BoardVariant, DuelRule];
  const variant = variantFor(map, storedVariant);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isAuthStep, setIsAuthStep] = useState(false);
  // Android geri tuşu giriş adımından ayarlara döner.
  useBackHandler(() => setIsAuthStep(false), BACK_PRIORITY.screen, isAuthStep && !player);

  const save = (nextVariant: BoardVariant, nextRule: DuelRule) => setDuelSettingsKey(`${map}|${nextVariant}|${nextRule}` as DuelSettingsKey);

  const create = async () => {
    setIsBusy(true);
    setError(null);
    save(variant, rule);
    const result = await createDuel({ mode: map, variant, rule });
    if ("error" in result) {
      setError(result.error);
      setIsBusy(false);
      setIsAuthStep(false);
      return;
    }
    kaydet("duello_kuruldu", { ...modOzellikleri(map, variant), kural: rule });
    router.push(duelPath(result.code));
  };

  if (isAuthStep && !player) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <SignInPanel
          description={messages().setup.duel.signInDescription}
          onCancel={() => setIsAuthStep(false)}
          onSignedIn={() => void create()}
          // Google girişinden dönüşte ana sayfaya gelinir; ayarlar hatırlandığı için tek tıkla kurulur.
          redirectTo={window.location.origin}
          title={messages().setup.duel.signInTitle}
        />
      </div>
    );
  }

  return (
    <SetupShell
      actionLabel={!isOnline ? messages().setup.offline : isBusy ? messages().setup.creating : player ? gameInfo("duel").action : messages().setup.signInAndCreate}
      error={error}
      game={gameInfo("duel")}
      isActionDisabled={isBusy || !supabaseConfigured || !isOnline}
      board={boardIdOf(map, variant)}
      note={messages().setup.duel.note}
      onAction={() => (player ? void create() : setIsAuthStep(true))}
      onBack={onBack}
      onBoardChange={(board) => {
        onMapChange(board.mode);
        setDuelSettingsKey(`${board.mode}|${board.variant}|${rule}` as DuelSettingsKey);
      }}
      previewPrompt={previewPromptFor(map, variant)}
    >
      {/* Alçak ekranda kurallar yan yana, açıklamaları gizli; seçili kuralın açıklaması altta not olarak kalır. Sütun
          dar kalırsa (yatay telefon) kuralın adı iki satıra sarılır. */}
      <Field noteOn="short" label={messages().setup.duel.rule} note={DUEL_RULES[rule].summary}>
        <div className="flex flex-col gap-2 short:grid short:grid-cols-2 short:gap-1.5" role="radiogroup">
          {(Object.keys(DUEL_RULES) as DuelRule[]).map((option) => {
            const isSelected = rule === option;
            return (
              <button
                aria-checked={isSelected}
                className={`min-w-0 rounded-2xl border-2 px-4 py-2.5 text-left transition focus-visible:ring-2 focus-visible:ring-orange-200 focus-visible:outline-none short:rounded-xl short:px-2 short:py-1 ${
                  isSelected ? "border-orange-400 bg-orange-50/70" : "border-slate-200 hover:border-orange-200"
                }`}
                key={option}
                onClick={() => save(variant, option)}
                role="radio"
                type="button"
              >
                <span className={`block font-display text-lg font-bold short:text-[13px] short:leading-tight ${isSelected ? "text-slate-900" : "text-slate-600"}`}>
                  {DUEL_RULES[option].icon} {DUEL_RULES[option].label}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500 short:hidden lg:text-sm">{DUEL_RULES[option].summary}</span>
              </button>
            );
          })}
        </div>
      </Field>
    </SetupShell>
  );
}
