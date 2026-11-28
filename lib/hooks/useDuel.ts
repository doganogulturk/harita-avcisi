"use client";

import { messages } from "@/lib/i18n";
import { serverMessage } from "@/lib/i18n/server-messages";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";
import { type DuelSettings, type DuelState } from "@/lib/duel";
import { type Player } from "@/lib/game";
import { kaydet } from "@/lib/olcum";
import { modOzellikleri } from "@/lib/olcum-olaylar";

/** Oyun sırasında durum sık sorulur: rakibin kaptığı soru en geç bu kadar sonra görünür. */
const PLAYING_POLL_MS = 500;
const IDLE_POLL_MS = 1500;

/**
 * Düellonun tarayıcı tarafı. Oyuncu giriş yaptıktan sonra düelloya katılır, ardından durumu düzenli
 * aralıklarla sorar. Her sorgu sunucuda bir "saat tıkı"dır: oyuncunun bağlı olduğunu kaydeder ve zamanı
 * gelen geçişleri (soru kapanışı, sonraki soru, hükmen galibiyet) yaptırır.
 */
export function useDuel(code: string, player: Player | null) {
  const [state, setState] = useState<DuelState | null>(null);
  // Katılım hatası (düello yok, dolu, başkasının rövanşı): ekranın yerine geçer.
  const [fatalError, setFatalError] = useState<string | null>(null);
  // Geçici hata (bağlantı): durum ekranda kalır, üstte uyarı çıkar.
  const [connectionError, setConnectionError] = useState<string | null>(null);
  // Sunucu saati ile tarayıcı saati arasındaki fark; kalan süre sunucu saatine göre hesaplanır.
  const clockOffsetMs = useRef(0);
  const playerId = player?.id;

  // Ölçüm: oynanırken izlenen düello bitince bir kez sayılır (bitmiş bir düelloyu açmak sayılmaz).
  const lastStatus = useRef<DuelState["status"] | null>(null);

  const apply = useCallback((next: DuelState | null) => {
    if (!next) return;
    clockOffsetMs.current = Date.parse(next.server_now) - Date.now();
    if (lastStatus.current === "playing" && next.status === "finished" && next.me) {
      const mine = next.me === "host" ? next.host.id : next.guest?.id;
      const sonuc = next.winner_id === null ? "berabere" : next.winner_id === mine ? "kazandi" : "kaybetti";
      kaydet("duello_bitti", { ...modOzellikleri(next.game_mode, next.variant), sonuc });
    }
    lastStatus.current = next.status;
    setState(next);
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !playerId) return;

    let isActive = true;
    let timer: number | undefined;
    let isPolling = false;

    const poll = async (isFirst: boolean) => {
      isPolling = true;
      const { data, error } = await supabase.rpc(isFirst ? "join_duel" : "duel_tick", { p_code: code });
      isPolling = false;
      if (!isActive) return;
      if (error) {
        if (isFirst) return setFatalError(serverMessage(error.message) || messages().errors.duelJoinFailed);
        setConnectionError(messages().errors.duelConnection);
      } else {
        setConnectionError(null);
        // Ölçüm: davet koduyla gelen rakip (ev sahibi de ilk yoklamada join_duel çağırır, o sayılmaz).
        if (isFirst && (data as DuelState | null)?.me === "guest" && (data as DuelState).status === "lobby") {
          kaydet("duello_katildi", modOzellikleri((data as DuelState).game_mode, (data as DuelState).variant));
        }
        apply(data as DuelState);
      }
      const status = (data as DuelState | null)?.status;
      timer = window.setTimeout(() => void poll(false), status === "playing" ? PLAYING_POLL_MS : IDLE_POLL_MS);
    };

    // Uygulamaya dönülünce (telefon kilidi, başka uygulama) sıradaki yoklamayı beklemeden durum hemen sorulur; yanıt
    // bekleyen bir yoklama varsa o zaten bir sonrakini kuracak.
    const pollNow = () => {
      if (document.visibilityState !== "visible" || isPolling) return;
      window.clearTimeout(timer);
      void poll(false);
    };

    void poll(true);
    document.addEventListener("visibilitychange", pollNow);
    window.addEventListener("online", pollNow);
    return () => {
      isActive = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", pollNow);
      window.removeEventListener("online", pollNow);
    };
  }, [apply, code, playerId]);

  const call = useCallback(
    async (fn: string, args: Record<string, unknown>) => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data, error } = await supabase.rpc(fn, { p_code: code, ...args });
      if (error) return setConnectionError(serverMessage(error.message));
      apply(data as DuelState);
    },
    [apply, code],
  );

  const setReady = useCallback((ready: boolean) => call("duel_ready", { p_ready: ready }), [call]);
  const answer = useCallback((position: number, selected: string) => call("duel_answer", { p_position: position, p_selected: selected }), [call]);
  const declineRematch = useCallback(() => call("duel_decline_rematch", {}), [call]);

  /** Rövanş ister; yeni düellonun kodunu döndürür (rakip de istediyse onunki). */
  const requestRematch = useCallback(
    async ({ mode, variant, rule }: DuelSettings): Promise<string | null> => {
      const supabase = getSupabaseClient();
      if (!supabase) return null;
      const { data, error } = await supabase.rpc("duel_rematch", { p_code: code, p_game_mode: mode, p_variant: variant, p_rule: rule });
      if (error) {
        setConnectionError(serverMessage(error.message));
        return null;
      }
      return data as string;
    },
    [code],
  );

  const serverNow = useCallback(() => Date.now() + clockOffsetMs.current, []);

  return { state, fatalError, connectionError, serverNow, setReady, answer, requestRematch, declineRematch };
}

/** Yeni düello kurar ve kodunu döndürür. */
export async function createDuel({ mode, variant, rule }: DuelSettings): Promise<{ code: string } | { error: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: messages().errors.notConfigured };
  const { data, error } = await supabase.rpc("create_duel", { p_game_mode: mode, p_variant: variant, p_rule: rule });
  if (error || typeof data !== "string") return { error: error ? serverMessage(error.message) : messages().errors.duelCreateFailed };
  return { code: data };
}
