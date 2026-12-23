import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { PACK_IDS, PACKS, packPlaces } from "@/lib/packs";
import { CAPITALS } from "@/lib/world-capitals";

/**
 * Sunucu mantığının testleri: supabase/schema.sql, tarayıcıda çalışan gerçek bir PostgreSQL'e (PGlite) yüklenir.
 * Supabase'in auth şeması ve rolleri en küçük hâliyle taklit edilir; auth.uid() test.uid ayarından okunur.
 */
const S = "do_harita_avcisi";
const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
let db: PGlite;

const as = (uid: string) => db.exec(`select set_config('test.uid', '${uid}', false)`);
const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const rejects = async (sql: string, params: unknown[] = []) => {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
};
/** Turun başlangıcını geriye alır; "bu kadar kısa sürede bitirilemez" denetimine takılmasın. */
const ageRound = (id: string, seconds = 60) =>
  db.query(`update ${S}.game_rounds set started_at = now() - make_interval(secs => $2) where id = $1`, [id, seconds]);
/** İlk `correct` soru doğru; kalanlarda turun bir sonraki sorusuna tıklanmış sayılır (her haritada geçerli bir yer). */
const answersFor = (questions: string[], correct: number) =>
  JSON.stringify(questions.map((id, index) => ({ location: id, selected: index < correct ? id : questions[(index + 1) % questions.length] })));

type Started = { round_id: string; questions: string[] };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}', is_anonymous boolean default false);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create publication supabase_realtime;
  `);
  await db.exec(readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
  await db.exec(`insert into auth.users (id) values ('${A}'), ('${B}')`);
}, 60_000);

describe("yarış turu", () => {
  it("sorular sunucuda seçilir, puan ve seri cevaplardan hesaplanır", async () => {
    await as(A);
    const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_ranked_round('world', 'hard') as r`);
    expect(r.questions).toHaveLength(10);
    expect(new Set(r.questions).size).toBe(10);
    await ageRound(r.round_id);
    await db.query(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, answersFor(r.questions, 7)]);
    const [result] = await rows<{ score: number; best_streak: number }>(`select score, best_streak from ${S}.game_results where user_id = $1 order by id desc limit 1`, [A]);
    expect(result).toEqual({ score: 7, best_streak: 7 });
  });

  it("uydurulmuş ya da sırası değiştirilmiş sorular reddedilir", async () => {
    const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_ranked_round('turkey', 'plates') as r`);
    await ageRound(r.round_id);
    const fake = JSON.stringify(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"].map((id) => ({ location: id, selected: id })));
    expect(await rejects(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, fake])).toBe("Geçersiz sonuç.");
    expect(await rejects(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, answersFor([...r.questions].reverse(), 10)])).toBe("Geçersiz sonuç.");
  });

  it("çok kısa sürede bitirilen tur reddedilir", async () => {
    const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_ranked_round('turkey', 'normal') as r`);
    expect(await rejects(`select ${S}.finish_round($1, 5000, $2)`, [r.round_id, answersFor(r.questions, 10)])).toBe("Tur bu kadar kısa sürede bitirilemez.");
  });

  it("serbest turda 3 saniyelik gösterim beklenmez; günlük turda aynı süre reddedilir", async () => {
    const D = "44444444-4444-4444-4444-444444444444";
    await db.exec(`insert into auth.users (id) values ('${D}')`);
    await as(D);
    // 10 soru 10 saniyede: gösterim bekleyen eski kural (en az 30 sn) bunu reddederdi.
    const [{ r: free }] = await rows<{ r: Started }>(`select ${S}.start_ranked_round('turkey', 'normal') as r`);
    await ageRound(free.round_id, 10);
    expect(await rejects(`select ${S}.finish_round($1, 10000, $2)`, [free.round_id, answersFor(free.questions, 10)])).toBeNull();
    const [saved] = await rows<{ score: number; duration_ms: number }>(`select score, duration_ms from ${S}.game_results where user_id = $1 order by id desc limit 1`, [D]);
    expect(saved).toEqual({ score: 10, duration_ms: 10000 });
    // Aynı süre günlük meydan okumada hile sayılır: orada her cevaptan sonra 3 saniye beklenir.
    const [{ r: daily }] = await rows<{ r: Started }>(`select ${S}.start_daily_round('world', 'capitals') as r`);
    await ageRound(daily.round_id, 10);
    expect(await rejects(`select ${S}.finish_round($1, 10000, $2)`, [daily.round_id, answersFor(daily.questions, 10)])).toBe("Tur bu kadar kısa sürede bitirilemez.");
    await as(A);
  });

  it("kaldırılmış ya da geçersiz tür açılamaz", async () => {
    expect(await rejects(`select ${S}.start_ranked_round('world', 'plates')`)).toContain("Geçersiz tur");
  });
});

describe("başkent turu", () => {
  it("sorular yalnızca başkenti listede olan ülkelerden seçilir", async () => {
    const [{ pool }] = await rows<{ pool: string[] }>(`select ${S}.duel_pool('world', 'capitals') as pool`);
    expect([...pool].sort()).toEqual(Object.keys(CAPITALS).sort());
  });

  it("yarış, düello ve oda başkent türünü kabul eder; 10/10 rozet kazandırır", async () => {
    const C = "33333333-3333-3333-3333-333333333333";
    await db.exec(`insert into auth.users (id) values ('${C}')`);
    await as(C);
    const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_ranked_round('world', 'capitals') as r`);
    for (const id of r.questions) expect(CAPITALS[id], id).toBeTruthy();
    await ageRound(r.round_id);
    await db.query(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, answersFor(r.questions, 10)]);
    const [{ b }] = await rows<{ b: { id: string; is_new: boolean }[] }>(`select ${S}.my_badges() as b`);
    expect(b.find((badge) => badge.id === "perfect_capitals")?.is_new).toBe(true);
    expect(await rejects(`select ${S}.duel_check_settings('world', 'capitals', 'snatch')`)).toBeNull();
    expect(await rejects(`select ${S}.duel_check_settings('turkey', 'capitals', 'snatch')`)).toBe("Geçersiz düello ayarı.");
  });
});

describe("günlük meydan okuma", () => {
  it("herkese aynı sorular, her mod günde bir kez", async () => {
    await as(A);
    const [{ r: first }] = await rows<{ r: Started }>(`select ${S}.start_daily_round('world', 'flags') as r`);
    await as(B);
    const [{ r: second }] = await rows<{ r: Started }>(`select ${S}.start_daily_round('world', 'flags') as r`);
    expect(second.questions).toEqual(first.questions);
    expect(await rejects(`select ${S}.start_daily_round('world', 'flags')`)).toBe("Bugünün meydan okumasını oynadın.");
  });

  it("sonuç günlük sıralamaya düşer, seri bugün sayılır", async () => {
    await as(B);
    const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_daily_round('turkey', 'normal') as r`);
    await ageRound(r.round_id);
    await db.query(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, answersFor(r.questions, 9)]);
    const leaders = await rows<{ score: number }>(`select score from ${S}.daily_leaderboard where game_mode = 'turkey' and variant = 'normal'`);
    expect(leaders.map((leader) => leader.score)).toEqual([9]);
    const [{ d }] = await rows<{ d: { streak: number; results: { answers: boolean[] }[] } }>(`select ${S}.my_daily() as d`);
    expect(d.streak).toBe(1);
    expect(d.results[0].answers.filter(Boolean)).toHaveLength(9);
  });

  it("başkent beşinci meydan okumadır; tam gün beşini de ister", async () => {
    await as(A);
    for (const [mode, variant] of [["turkey", "normal"], ["turkey", "plates"], ["world", "hard"], ["world", "capitals"]]) {
      const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_daily_round($1, $2) as r`, [mode, variant]);
      await ageRound(r.round_id);
      await db.query(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, answersFor(r.questions, 5)]);
      const [{ b }] = await rows<{ b: { id: string; earned_at: string | null }[] }>(`select ${S}.my_badges() as b`);
      expect(b.find((badge) => badge.id === "daily_full")?.earned_at ?? null, variant).toBeNull();
    }
  });
});

describe("kod alanı", () => {
  it("kod düelloya ya da odaya götürür; bilinmeyen kod boş döner", async () => {
    await as(A);
    const [{ duel }] = await rows<{ duel: string }>(`select ${S}.create_duel('world', 'capitals', 'snatch') as duel`);
    const [{ room }] = await rows<{ room: string }>(`select ${S}.create_room('Cuma', 'turkey', 'normal', 3, 30, 10) as room`);
    await db.exec(`select set_config('test.uid', '', false)`);
    const kind = async (code: string) => (await rows<{ kind: string | null }>(`select ${S}.code_kind($1) as kind`, [code]))[0].kind;
    expect(await kind(duel)).toBe("duel");
    expect(await kind(` ${room.toLowerCase()} `)).toBe("room");
    expect(await kind("ZZZZZZ")).toBeNull();
  });
});

describe("rozetler", () => {
  it("hak edilen rozet bir kez verilir ve yeni olarak işaretlenir", async () => {
    await as(B);
    const [{ b: first }] = await rows<{ b: { id: string; is_new: boolean; earned_at: string | null }[] }>(`select ${S}.my_badges() as b`);
    const earned = first.filter((badge) => badge.earned_at).map((badge) => badge.id);
    expect(earned).toContain("daily_first");
    expect(first.filter((badge) => badge.is_new).map((badge) => badge.id).sort()).toEqual(earned.sort());
    const [{ b: second }] = await rows<{ b: { is_new: boolean }[] }>(`select ${S}.my_badges() as b`);
    expect(second.some((badge) => badge.is_new)).toBe(false);
  });

  /** Kullanıcıyı ekler, günün meydan okumasını oynatır ve (isteğe bağlı) turu `seconds` saniye önce başlamış sayar. */
  const playDaily = async (uid: string, mode: string, variant: string, correct: number, seconds = 60) => {
    await as(uid);
    const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_daily_round($1, $2) as r`, [mode, variant]);
    await ageRound(r.round_id, seconds);
    await db.query(`select ${S}.finish_round($1, $2, $3)`, [r.round_id, seconds * 1000, answersFor(r.questions, correct)]);
  };
  const earnedBadges = async (uid: string) => {
    await as(uid);
    const [{ b }] = await rows<{ b: { id: string; earned_at: string | null }[] }>(`select ${S}.my_badges() as b`);
    return b.filter((badge) => badge.earned_at).map((badge) => badge.id);
  };

  it("kürsü ve zirve günün sıralamasından gelir; o gün modu en az 3 oyuncu bitirmiş olmalı", async () => {
    const [E, F, G, P, Q] = [
      "55555555-5555-5555-5555-555555555555",
      "66666666-6666-6666-6666-666666666666",
      "77777777-7777-7777-7777-777777777777",
      "88888888-8888-8888-8888-888888888888",
      "99999999-9999-9999-9999-999999999999",
    ];
    await db.exec(`insert into auth.users (id) values ${[E, F, G, P, Q].map((id) => `('${id}')`).join(", ")}`);
    // Plaka günlüğünü üç kişi bitirir: E birinci, F ikinci, G üçüncü.
    await playDaily(E, "turkey", "plates", 10);
    await playDaily(F, "turkey", "plates", 8);
    await playDaily(G, "turkey", "plates", 6);
    expect(await earnedBadges(E)).toEqual(expect.arrayContaining(["podium", "summit"]));
    expect(await earnedBadges(F)).toContain("podium");
    expect(await earnedBadges(F)).not.toContain("summit");
    expect(await earnedBadges(G)).toContain("podium");
    // Bayrak günlüğünü yalnızca iki kişi bitirir: birinci olmak kürsü ya da zirve saymaz.
    await playDaily(P, "world", "flags", 9);
    await playDaily(Q, "world", "flags", 4);
    expect(await earnedBadges(P)).not.toEqual(expect.arrayContaining(["podium"]));
    expect(await earnedBadges(P)).not.toContain("summit");
  });

  it("şimşek yalnızca günün meydan okumasında kazanılır; serbest turda 10 saniyede 10/10 yetmez", async () => {
    const D = "44444444-4444-4444-4444-444444444444";
    // D, serbest turda 10 saniyede 10/10 yapmıştı (yarış turu testi).
    expect(await earnedBadges(D)).not.toContain("lightning");
    // Aynı süre günlükte mümkün değil; 40 saniye mümkün ve 45'in altında.
    await playDaily(D, "turkey", "normal", 10, 40);
    expect(await earnedBadges(D)).toContain("lightning");
  });
});

describe("zayıf yerler", () => {
  type Spot = { location_id: string; asked: number; wrong: number; most_confused_with: string; last_at: string };
  const U = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const V = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

  /** Bir sonuç satırı açar ve cevapları doğrudan ekler: zamanı ve sonucu tam kontrol etmek için. */
  const addAnswers = async (uid: string, mode: string, variant: string, answers: { location: string; selected: string; daysAgo?: number }[]) => {
    const [{ id }] = await rows<{ id: number }>(
      `insert into ${S}.game_results (user_id, game_mode, variant, score, duration_ms, best_streak) values ($1, $2, $3, 0, 60000, 0) returning id`,
      [uid, mode, variant],
    );
    for (const [index, answer] of answers.entries()) {
      await db.query(
        `insert into ${S}.round_answers (result_id, user_id, game_mode, variant, position, location_id, selected_id, is_correct, created_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, now() - make_interval(days => $9))`,
        [id, uid, mode, variant, index % 10, answer.location, answer.selected, answer.location === answer.selected, answer.daysAgo ?? 0],
      );
    }
  };
  const weak = async (uid: string, mode = "turkey", variant = "normal", limit?: number) => {
    await as(uid);
    const [{ w }] = await rows<{ w: Spot[] }>(`select ${S}.my_weak_spots($1, $2, $3) as w`, [mode, variant, limit ?? 10]);
    return w;
  };

  beforeAll(async () => {
    await db.exec(`insert into auth.users (id) values ('${U}'), ('${V}')`);
  });

  it("en çok yanlış yapılan yer önde; hiç yanlışı olmayan yer listeye girmez", async () => {
    await addAnswers(U, "turkey", "normal", [
      { location: "38", selected: "58" }, { location: "38", selected: "58" }, { location: "38", selected: "38" },
      { location: "6", selected: "6" }, { location: "6", selected: "6" },
      { location: "34", selected: "35" },
    ]);
    const spots = await weak(U);
    expect(spots.map((spot) => spot.location_id)).toEqual(["38", "34"]);
    expect(spots[0]).toMatchObject({ asked: 3, wrong: 2, most_confused_with: "58" });
    expect(spots.some((spot) => spot.location_id === "6")).toBe(false);
  });

  it("az sorulan yer çok sorulanın önüne geçmez (Wilson ölçüsü, herkesin listesiyle aynı)", async () => {
    // 34: 1/1 yanlış; 38: 6/7 yanlış. 38 öne çıkar.
    await addAnswers(V, "turkey", "normal", [
      { location: "34", selected: "35" },
      ...Array.from({ length: 6 }, () => ({ location: "38", selected: "58" })),
      { location: "38", selected: "38" },
    ]);
    const spots = await weak(V);
    expect(spots.map((spot) => spot.location_id)).toEqual(["38", "34"]);
  });

  it("eski cevaplar yarım ağırlıkla sayılır: oyuncu öğrendikçe liste yeni yanlışlara döner", async () => {
    // 10 ve 20 aynı sayıda yanlış (3/3); 10'unkiler 90 gün önce, 20'ninkiler bugün. 20 öne geçer.
    await addAnswers(U, "turkey", "plates", [
      ...Array.from({ length: 3 }, () => ({ location: "10", selected: "11", daysAgo: 90 })),
      ...Array.from({ length: 3 }, () => ({ location: "20", selected: "21", daysAgo: 0 })),
    ]);
    const spots = await weak(U, "turkey", "plates");
    expect(spots.map((spot) => spot.location_id)).toEqual(["20", "10"]);
  });

  it("yalnızca kendi cevaplarını görür; başka oyuncunun cevapları ve başka mod karışmaz", async () => {
    await addAnswers(V, "world", "flags", [{ location: "fr", selected: "de" }]);
    expect((await weak(U, "world", "flags")).length).toBe(0);
    expect((await weak(V, "world", "flags")).map((spot) => spot.location_id)).toEqual(["fr"]);
  });

  it("limit uygulanır ve 50 ile sınırlanır", async () => {
    await addAnswers(U, "world", "hard", Array.from({ length: 12 }, (_, i) => ({ location: ["tr", "fr", "de", "it", "es", "gr", "pt", "nl", "be", "at", "ch", "se"][i], selected: "us" })));
    expect((await weak(U, "world", "hard", 5)).length).toBe(5);
    expect((await weak(U, "world", "hard", 500)).length).toBe(12);
    expect((await weak(U, "world", "hard", 0)).length).toBe(1); // en az 1
  });

  it("giriş yoksa ve geçersiz modda reddeder; tarayıcı tabloya doğrudan erişemez", async () => {
    await db.exec("select set_config('test.uid', '', false)");
    expect(await rejects(`select ${S}.my_weak_spots('turkey', 'normal', 5)`)).toBe("Zayıf yerler için giriş gerekir.");
    await as(U);
    expect(await rejects(`select ${S}.my_weak_spots('turkey', 'hard', 5)`)).toContain("Geçersiz mod");
    expect(await rejects(`select ${S}.my_weak_spots('mars', 'normal', 5)`)).toContain("Geçersiz mod");
  });
});

describe("ölçüm", () => {
  const CIHAZ = "aaaaaaaa-0000-4000-8000-000000000001";
  const OTURUM = "bbbbbbbb-0000-4000-8000-000000000001";
  const olay = (fields: Record<string, unknown> = {}) => ({
    cihaz_id: CIHAZ,
    oturum_id: OTURUM,
    olay: "tur_basladi",
    ozellikler: { tur: "oyna", harita: "turkiye", gosterim: "ad", bicim: "harita" },
    platform: "ios",
    cihaz_tipi: "telefon",
    surum: "1.7.0",
    dil: "tr",
    gelistirici: false,
    zaman: new Date().toISOString(),
    ...fields,
  });
  const ekle = (olaylar: unknown[]) => db.query<{ n: number }>(`select ${S}.olaylari_ekle($1) as n`, [JSON.stringify(olaylar)]);

  it("olaylar eklenir; cihaz ve günü bir kez sayılır, oturum açılışlardan sayılır", async () => {
    const { rows: [{ n }] } = await ekle([olay({ olay: "uygulama_acildi", ozellikler: { giris: "girissiz" } }), olay(), olay({ olay: "tur_bitti" })]);
    expect(n).toBe(3);
    await ekle([olay({ olay: "uygulama_acildi", oturum_id: "bbbbbbbb-0000-4000-8000-000000000002", ozellikler: { giris: "girissiz" } })]);
    const [cihaz] = await rows(`select ilk_platform, ilk_surum, gelistirici, ilk_gun = son_gun as ayni from ${S}.cihazlar where cihaz_id = $1`, [CIHAZ]);
    expect(cihaz).toEqual({ ilk_platform: "ios", ilk_surum: "1.7.0", gelistirici: false, ayni: true });
    const gunler = await rows(`select oturum_sayisi, olay_sayisi from ${S}.cihaz_gun where cihaz_id = $1`, [CIHAZ]);
    expect(gunler).toEqual([{ oturum_sayisi: 2, olay_sayisi: 4 }]);
  });

  it("bilinmeyen olay, platform ya da büyük özellik bütün partiyi reddeder", async () => {
    const sayi = async () => (await rows<{ n: number }>(`select count(*)::int as n from ${S}.olaylar`))[0].n;
    const once = await sayi();
    expect(await rejects(`select ${S}.olaylari_ekle($1)`, [JSON.stringify([olay(), olay({ olay: "reklam_izlendi" })])])).toContain("check");
    expect(await rejects(`select ${S}.olaylari_ekle($1)`, [JSON.stringify([olay({ platform: "windows" })])])).toContain("check");
    expect(await rejects(`select ${S}.olaylari_ekle($1)`, [JSON.stringify([olay({ ozellikler: { x: "a".repeat(2000) } })])])).toContain("check");
    expect(await rejects(`select ${S}.olaylari_ekle($1)`, [JSON.stringify([])])).toBe("Olaylar 1 ile 50 arasında bir dizi olmalı.");
    expect(await rejects(`select ${S}.olaylari_ekle($1)`, [JSON.stringify(Array.from({ length: 51 }, () => olay()))])).toBe("Olaylar 1 ile 50 arasında bir dizi olmalı.");
    expect(await sayi()).toBe(once);
  });

  it("cihaz başına günlük sınır aşılamaz", async () => {
    const cihaz = "aaaaaaaa-0000-4000-8000-000000000002";
    await db.query(`insert into ${S}.cihaz_gun (cihaz_id, gun, platform, olay_sayisi) values ($1, (now() at time zone 'Europe/Istanbul')::date, 'web', 999)`, [cihaz]);
    expect(await rejects(`select ${S}.olaylari_ekle($1)`, [JSON.stringify([olay({ cihaz_id: cihaz }), olay({ cihaz_id: cihaz })])])).toBe("Günlük olay sınırı aşıldı.");
    expect(await rejects(`select ${S}.olaylari_ekle($1)`, [JSON.stringify([olay({ cihaz_id: cihaz })])])).toBeNull();
  });

  it("dün bekleyen olay dünün gününe yazılır; saçma cihaz saati sunucu saatine çekilir", async () => {
    const cihaz = "aaaaaaaa-0000-4000-8000-000000000003";
    const dun = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    await ekle([olay({ cihaz_id: cihaz, zaman: dun }), olay({ cihaz_id: cihaz, zaman: "2001-01-01T00:00:00Z" })]);
    const gunler = await rows<{ fark: number }>(
      `select (now() at time zone 'Europe/Istanbul')::date - gun as fark from ${S}.olaylar where cihaz_id = $1 order by gun`,
      [cihaz],
    );
    expect(gunler.map((g) => g.fark).sort()).toEqual([0, 1]);
    const [cihazSatiri] = await rows<{ fark: number }>(`select son_gun - ilk_gun as fark from ${S}.cihazlar where cihaz_id = $1`, [cihaz]);
    expect(cihazSatiri.fark).toBe(1);
  });

  it("tarayıcı tabloları okuyamaz, yalnızca ekleyebilir; yardımcılar kapalı", async () => {
    await db.exec("set role anon");
    try {
      expect(await rejects(`select * from ${S}.olaylar`)).toContain("permission denied");
      expect(await rejects(`select * from ${S}.cihazlar`)).toContain("permission denied");
      expect(await rejects(`select ${S}.olcum_gece()`)).toContain("permission denied");
      expect(await rejects(`select ${S}.olaylari_ekle($1)`, [JSON.stringify([olay({ cihaz_id: "aaaaaaaa-0000-4000-8000-000000000004" })])])).toBeNull();
    } finally {
      await db.exec("reset role");
    }
  });

  it("gece işi son günleri özetler (geliştirici hariç) ve 90 günden eski olayları siler", async () => {
    const cihaz = "aaaaaaaa-0000-4000-8000-000000000005";
    const dun = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    await ekle([
      olay({ cihaz_id: cihaz, zaman: dun, olay: "paylasildi", ozellikler: { nereden: "sonuc" } }),
      olay({ cihaz_id: cihaz, zaman: dun, olay: "paylasildi", ozellikler: { nereden: "sonuc" }, oturum_id: "bbbbbbbb-0000-4000-8000-000000000009" }),
      olay({ cihaz_id: "aaaaaaaa-0000-4000-8000-000000000006", zaman: dun, olay: "paylasildi", ozellikler: { nereden: "sonuc" }, gelistirici: true }),
    ]);
    await db.query(
      `insert into ${S}.olaylar (cihaz_id, oturum_id, olay, platform, cihaz_tipi, surum, dil, zaman, gun)
       values ($1, $2, 'tur_basladi', 'web', 'masaustu', '1.7.0', 'tr', now(), (now() at time zone 'Europe/Istanbul')::date - 91)`,
      [cihaz, OTURUM],
    );
    await db.exec(`select ${S}.olcum_gece()`);
    await db.exec(`select ${S}.olcum_gece()`);
    const ozet = await rows(
      `select ayrinti, olay_sayisi, cihaz_sayisi, oturum_sayisi from ${S}.olay_gunluk where olay = 'paylasildi'`,
    );
    expect(ozet).toEqual([{ ayrinti: "sonuc", olay_sayisi: 2, cihaz_sayisi: 1, oturum_sayisi: 2 }]);
    const [{ eski }] = await rows<{ eski: number }>(
      `select count(*)::int as eski from ${S}.olaylar where gun < (now() at time zone 'Europe/Istanbul')::date - 90`,
    );
    expect(eski).toBe(0);
  });

  it("tur olaylarının özeti tur/harita/gösterim/biçim olarak ayrılır", async () => {
    const [{ a }] = await rows<{ a: string }>(
      `select ${S}.olcum_ayrinti('tur_bitti', '{"tur":"gunluk","harita":"dunya","gosterim":"bayrak","bicim":"harita","dogru":7}') as a`,
    );
    expect(a).toBe("gunluk/dunya/bayrak/harita");
  });
});

describe("ülke paketi: ABD", () => {
  it("üç türde yarış turu açılır, soruları 50 eyaletten seçilir ve kaydedilir", async () => {
    await as(A);
    const states = new Set(packPlaces("us").map((place) => place.id));
    for (const variant of ["normal", "codes", "capitals"]) {
      const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_ranked_round('us', $1) as r`, [variant]);
      expect(r.questions).toHaveLength(10);
      expect(r.questions.every((id) => states.has(id))).toBe(true);
      await ageRound(r.round_id);
      await db.query(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, answersFor(r.questions, 4)]);
      const [result] = await rows<{ game_mode: string; variant: string; score: number }>(
        `select game_mode, variant, score from ${S}.game_results where user_id = $1 order by id desc limit 1`,
        [A],
      );
      expect(result).toEqual({ game_mode: "us", variant, score: 4 });
    }
  });

  it("havuz lib/packs/us.ts ile aynı", async () => {
    const [{ pool }] = await rows<{ pool: string[] }>(`select ${S}.duel_pool('us', 'codes') as pool`);
    expect([...pool].sort()).toEqual(packPlaces("us").map((place) => place.id).sort());
  });

  it("eski yoldan (start_round) açılan ABD turu kaydedilmez", async () => {
    await as(A);
    const [{ id }] = await rows<{ id: string }>(`select ${S}.start_round('us', 'normal') as id`);
    await ageRound(id);
    const questions = ["ca", "tx", "ny", "fl", "wa", "or", "nv", "az", "ut", "co"];
    expect(await rejects(`select ${S}.finish_round($1, 50000, $2)`, [id, answersFor(questions, 10)])).toMatch("Geçersiz sonuç");
  });

  it("geçersiz tür ve günlük meydan okuma ABD'yi kabul etmez", async () => {
    await as(A);
    expect(await rejects(`select ${S}.start_ranked_round('us', 'plates')`)).toMatch("Geçersiz tur");
    expect(await rejects(`select ${S}.start_daily_round('us', 'normal')`)).toMatch("Geçersiz meydan okuma");
  });

  it("zayıf yerler ABD'de de çalışır", async () => {
    await as(A);
    const [{ w }] = await rows<{ w: { location_id: string }[] }>(`select ${S}.my_weak_spots('us', 'codes') as w`);
    expect(w.length).toBeGreaterThan(0);
    expect(w.every((spot) => /^[a-z]{2}$/.test(spot.location_id))).toBe(true);
  });
});

describe("ülke paketleri: yedi yeni ülke", () => {
  const variantsOf = (pack: (typeof PACK_IDS)[number]) => ["normal", ...(PACKS[pack].hasCodes ? ["codes"] : []), ...(PACKS[pack].hasSeats ? ["capitals"] : [])];

  it("türler lib/packs'teki kodlar ve merkezler modlarıyla aynı", async () => {
    await as(A);
    for (const pack of PACK_IDS) {
      for (const variant of ["normal", "codes", "capitals"]) {
        const open = variantsOf(pack).includes(variant);
        if (open) await db.query(`select ${S}.start_ranked_round($1, $2)`, [pack, variant]);
        else expect(await rejects(`select ${S}.start_ranked_round($1, $2)`, [pack, variant])).toMatch("Geçersiz tur");
      }
    }
  });

  it("havuzlar paketlerin bölümleriyle aynı", async () => {
    for (const pack of PACK_IDS) {
      const [{ pool }] = await rows<{ pool: string[] }>(`select ${S}.duel_pool($1, 'normal') as pool`, [pack]);
      expect([...pool].sort()).toEqual(packPlaces(pack).map((place) => place.id).sort());
    }
  });

  it("rakamlı ve üç harfli kimlikli turlar kaydedilir (Fransa 2A, Japonya 13, Meksika CMX)", async () => {
    await as(A);
    for (const pack of ["fr", "jp", "mx", "it"] as const) {
      const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_ranked_round($1, 'normal') as r`, [pack]);
      await ageRound(r.round_id);
      await db.query(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, answersFor(r.questions, 6)]);
      const [result] = await rows<{ game_mode: string; score: number }>(`select game_mode, score from ${S}.game_results where user_id = $1 order by id desc limit 1`, [A]);
      expect(result).toEqual({ game_mode: pack, score: 6 });
    }
  });

  it("paketin dışından seçilen yer reddedilir", async () => {
    await as(A);
    const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_ranked_round('de', 'normal') as r`);
    await ageRound(r.round_id);
    const answers = JSON.parse(answersFor(r.questions, 10)) as { location: string; selected: string }[];
    answers[3].selected = "zz";
    expect(await rejects(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, JSON.stringify(answers)])).toMatch("Geçersiz sonuç");
  });

  it("günlük meydan okuma yeni ülkeleri kabul etmez", async () => {
    await as(A);
    for (const pack of PACK_IDS) expect(await rejects(`select ${S}.start_daily_round($1, 'normal')`, [pack])).toMatch("Geçersiz meydan okuma");
  });
});

describe("ülke paketleri: düello ve oda", () => {
  const variantsOf = (pack: (typeof PACK_IDS)[number]) => ["normal", ...(PACKS[pack].hasCodes ? ["codes"] : []), ...(PACKS[pack].hasSeats ? ["capitals"] : [])];
  const placeIds = (pack: (typeof PACK_IDS)[number]) => packPlaces(pack).map((place) => place.id);

  /** İki oyuncuyla kurulmuş ve başlatılmış oda; kodu döner. Oda sahibi A'dır. */
  const startedRoom = async (mode: string, variant: string, rounds: number) => {
    // Bir oyuncunun en fazla üç açık odası olabilir; önceki testlerin odaları kapatılır.
    await db.exec(`update ${S}.rooms set started_at = now() - interval '2 hours', ends_at = now() - interval '1 hour'`);
    await as(A);
    const [{ code }] = await rows<{ code: string }>(`select ${S}.create_room('Test', $1, $2, $3, 30, 10) as code`, [mode, variant, rounds]);
    await as(B);
    await db.query(`select ${S}.join_room($1)`, [code]);
    await as(A);
    await db.query(`select ${S}.start_room($1)`, [code]);
    return code;
  };
  const roomRounds = async (code: string) => {
    const questions = await rows<{ round_no: number; location_id: string }>(
      `select round_no, location_id from ${S}.room_questions where room_id = (select id from ${S}.rooms where code = $1) order by round_no, position`,
      [code],
    );
    return Object.values(Object.groupBy(questions, (question) => question.round_no)).map((round) => round!.map((question) => question.location_id));
  };

  it("düello ve oda her ülkenin modlarını kabul eder, olmayan modu reddeder", async () => {
    await as(A);
    for (const pack of PACK_IDS) {
      for (const variant of ["normal", "hard", "flags", "plates", "codes", "capitals"]) {
        await db.exec(`update ${S}.rooms set started_at = now() - interval '2 hours', ends_at = now() - interval '1 hour'`);
        const duel = await rejects(`select ${S}.create_duel($1, $2, 'snatch')`, [pack, variant]);
        const room = await rejects(`select ${S}.create_room('Test', $1, $2, 1, 15, 2)`, [pack, variant]);
        const expected = variantsOf(pack).includes(variant) ? null : "Geçersiz düello ayarı.";
        expect([duel, room], `${pack} ${variant}`).toEqual([expected, expected]);
      }
    }
  });

  it("ülke düellosu baştan sona oynanır, rövanş başka ülkeyle kurulabilir", async () => {
    await as(A);
    const [{ code }] = await rows<{ code: string }>(`select ${S}.create_duel('fr', 'codes', 'snatch') as code`);
    await as(B);
    await db.query(`select ${S}.join_duel($1)`, [code]);
    await db.query(`select ${S}.duel_ready($1, true)`, [code]);
    await as(A);
    await db.query(`select ${S}.duel_ready($1, true)`, [code]);
    const [duel] = await rows<{ id: string }>(`select id from ${S}.duels where code = $1`, [code]);
    const questions = (await rows<{ location_id: string }>(`select location_id from ${S}.duel_questions where duel_id = $1 order by position`, [duel.id])).map((row) => row.location_id);
    expect(new Set(questions).size).toBe(10);
    expect(questions.every((id) => placeIds("fr").includes(id))).toBe(true);
    for (const [position, location] of questions.entries()) {
      // Geri sayım beklenmez: soru iki saniye önce açılmış sayılır, cevaptan sonra gösterim süresi geçmiş sayılır.
      await db.query(`update ${S}.duels set question_started_at = now() - interval '2 seconds' where id = $1`, [duel.id]);
      await db.query(`select ${S}.duel_answer($1, $2, $3)`, [code, position, location]);
      await db.query(`update ${S}.duels set question_ended_at = now() - interval '10 seconds' where id = $1`, [duel.id]);
      await db.query(`select ${S}.duel_tick($1)`, [code]);
    }
    const [finished] = await rows<{ status: string; host_score: number; winner_id: string }>(`select status, host_score, winner_id from ${S}.duels where id = $1`, [duel.id]);
    expect(finished).toEqual({ status: "finished", host_score: 10, winner_id: A });
    const [{ code: rematch }] = await rows<{ code: string }>(`select ${S}.duel_rematch($1, 'jp', 'capitals', 'shared') as code`, [code]);
    const [next] = await rows<{ game_mode: string; variant: string }>(`select game_mode, variant from ${S}.duels where code = $1`, [rematch]);
    expect(next).toEqual({ game_mode: "jp", variant: "capitals" });
  });

  it("küçük ülkede her turun 10 sorusu olur; bir yer ancak hepsi sorulduktan sonra yeniden gelir", async () => {
    for (const pack of ["de", "br", "mx", "jp", "fr"] as const) {
      const rounds = await roomRounds(await startedRoom(pack, "normal", 5));
      expect(rounds).toHaveLength(5);
      const asked = new Map(placeIds(pack).map((id) => [id, 0]));
      for (const round of rounds) {
        expect(round, pack).toHaveLength(10);
        expect(new Set(round).size, pack).toBe(10);
        for (const id of round) asked.set(id, asked.get(id)! + 1);
        const counts = [...asked.values()];
        expect(Math.max(...counts) - Math.min(...counts), pack).toBeLessThanOrEqual(1);
      }
    }
  });

  it("Türkiye ve Dünya odasında yerler yine hiç tekrar etmez", async () => {
    for (const [mode, variant] of [["turkey", "plates"], ["world", "hard"]]) {
      const questions = (await roomRounds(await startedRoom(mode, variant, 5))).flat();
      expect(questions).toHaveLength(50);
      expect(new Set(questions).size).toBe(50);
    }
  });

  it("ülke odasındaki turun sonucu kaydedilir ve oda sıralamasına girer; ülkenin dışından cevap reddedilir", async () => {
    const code = await startedRoom("de", "capitals", 3);
    const rounds = await roomRounds(code);
    for (const [index, questions] of rounds.entries()) {
      const [{ r }] = await rows<{ r: Started }>(`select ${S}.start_room_round($1, $2) as r`, [code, index + 1]);
      expect(r.questions).toEqual(questions);
      await ageRound(r.round_id);
      const outside = JSON.parse(answersFor(questions, 10)) as { location: string; selected: string }[];
      outside[2].selected = "zz";
      expect(await rejects(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, JSON.stringify(outside)])).toBe("Geçersiz sonuç.");
      await db.query(`select ${S}.finish_round($1, 50000, $2)`, [r.round_id, answersFor(questions, 8 - index)]);
    }
    const results = await rows<{ game_mode: string; variant: string; score: number }>(
      `select game_mode, variant, score from ${S}.game_results where room_id = (select id from ${S}.rooms where code = $1) order by room_round`,
      [code],
    );
    expect(results).toEqual([8, 7, 6].map((score) => ({ game_mode: "de", variant: "capitals", score })));
  });
});
