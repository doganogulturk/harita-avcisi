import { Baloo_2 } from "next/font/google";
import { type ReactNode } from "react";
import { messages } from "@/lib/i18n";
import { type OtherAppId } from "@/lib/other-apps";

/** Sence'in kendi yazı tipi; yalnızca onun sahnesinde. Önceden yüklenmez, ana ekranı bekletmez. */
const baloo = Baloo_2({ weight: "800", preload: false, display: "swap" });

/** Sence: tahmin sorusu ve kaydırıcı. Uygulama yalnızca Türkçe olduğu için sorusu da sözlükte değil burada. */
function SenceScene() {
  return (
    <div className={`${baloo.className} h-full bg-[#6c4cf1] p-3.5 text-[#1e1b3a]`}>
      <div className="mx-auto flex h-full max-w-md flex-col justify-center gap-3.5 rounded-[14px] border-2 border-[#1e1b3a] bg-white px-4 pt-1 pb-2">
        <p className="text-center text-lg leading-6 text-balance">Van Gölü’nün yüzölçümü kaç km²?</p>
        <div className="relative h-3.5 rounded-full border-2 border-[#1e1b3a] bg-[#f3eee2]">
          <span className="absolute top-1/2 left-[62%] h-7.5 w-7.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-[#1e1b3a] bg-[#ffb020]" />
        </div>
      </div>
    </div>
  );
}

/** Sıralama Defteri: kör sıralama; sıradaki yemek, üç yuvadan ikincisi dolu. */
function SiralamaScene() {
  const text = messages().otherApps.scenes;
  return (
    <div className="flex h-full items-center justify-center gap-4 bg-[#1b1512] p-4 text-[#f7f5f0]">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-none">
        <span className="text-sm text-[#f7f5f0]/80">{text.where}</span>
        <span className="rounded-full bg-[#e84610] px-4 py-1.5 text-xl leading-7 font-extrabold text-[#1b1512]">{text.sushi}</span>
      </div>
      <div className="flex w-[47%] shrink-0 flex-col gap-1.5 sm:w-52">
        {["", text.pizza, ""].map((item, index) => (
          <span className={`flex h-7.5 items-center gap-2.5 rounded-full px-3 text-sm font-bold ${item ? "bg-[#f7f5f0] text-[#1b1512]" : "bg-[#f7f5f0]/12"}`} key={index}>
            <span>{index + 1}</span>
            <span>{item}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

const STONES = { cream: "#efe2c4", blue: "#6d8fcc", green: "#6fb39c", red: "#c65460", orange: "#d9875a" } as const;
/** Tahtanın alt sırası: her kuyudaki taşlar ve sıradaki hamle (yeşil çerçeve). */
const PITS: { count: number; color: keyof typeof STONES; isNext?: boolean }[] = [
  { count: 4, color: "cream" },
  { count: 4, color: "blue" },
  { count: 4, color: "green" },
  { count: 1, color: "red" },
  { count: 5, color: "orange", isNext: true },
  { count: 3, color: "cream" },
];
const PIT = "flex min-h-0 w-full flex-1 flex-col items-center justify-end border border-t-0 bg-linear-to-b from-[#3c210f] to-[#6b3e1d] pb-2.5";
/** Taşlar alttan başlayarak ikişer dizilir. */
const STONE_ROWS = "flex w-6.5 max-w-full flex-wrap-reverse justify-center gap-0.5";

/** Mangala: ahşap tahtanın yakından görünüşü; en sağda hazine. */
function MangalaScene() {
  return (
    <div className="flex h-full justify-center gap-1.5 bg-linear-to-b from-[#a86c3a] to-[#80491f] px-3 text-[13px] leading-none font-bold text-[#fbe9cf]">
      {PITS.map((pit, index) => (
        <div className="flex h-full max-w-14 min-w-0 flex-1 flex-col items-center gap-1.5 pb-2" key={index}>
          <div className={`${PIT} rounded-b-full ${pit.isNext ? "border-[#8fe3bf] ring-1 ring-[#8fe3bf]" : "border-[#c48a55]"}`}>
            <div className={STONE_ROWS}>
              {Array.from({ length: pit.count }, (_, stone) => (
                <span
                  className="h-3 w-3 rounded-full"
                  key={stone}
                  style={{ background: `radial-gradient(circle at 34% 30%, rgb(255 255 255 / 0.85) 0 14%, transparent 34%), ${STONES[pit.color]}` }}
                />
              ))}
            </div>
          </div>
          <span>{pit.count}</span>
        </div>
      ))}
      <div className="flex h-full max-w-14 min-w-0 flex-1 flex-col items-center gap-1.5 pb-2">
        <div className={`${PIT} rounded-b-[10px] border-[#c48a55]`}>
          <div className={STONE_ROWS}>
            {Array.from({ length: 7 }, (_, stone) => (
              <span className="h-1.5 w-2.5 rounded-xs bg-[#6fb39c]" key={stone} />
            ))}
          </div>
        </div>
        <span>7</span>
      </div>
    </div>
  );
}

/** Ringful'ın gün, hafta, ay ve yıl halkaları: yarıçap, doluluk ve renk. */
const RINGS = [
  { radius: 52, progress: 84, color: "#e0526a" },
  { radius: 40.5, progress: 67, color: "#24a878" },
  { radius: 29, progress: 73, color: "#7a64e6" },
  { radius: 17.5, progress: 92, color: "#3f8ade" },
];

function GoalRow({ name, value, rest, progress, fill, button }: { name: string; value: number; rest: string; progress: number; fill: string; button: string }) {
  return (
    <div className="flex h-13.5 items-center gap-1.5 rounded-[17px] pr-2 pl-3" style={{ background: `linear-gradient(90deg, ${fill} ${progress}%, #fbfcfd ${progress}%)` }}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] leading-4 font-bold">{name}</p>
        <p className="truncate text-[13px] leading-5 text-[#4d5568]">
          <span className="text-base font-extrabold text-[#1a2133]">{value}</span> {rest}
        </p>
      </div>
      <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-white min-[360px]:flex" style={{ background: button }}>
        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={3} viewBox="0 0 24 24">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </span>
    </div>
  );
}

/** Ringful: dönem halkaları ve iki hedef kartı. */
function RingfulScene() {
  const text = messages().otherApps.scenes;
  return (
    <div className="flex h-full items-center justify-center gap-3 bg-[#e7eaef] px-3.5 text-[#1a2133]">
      <svg className="h-[92px] w-[92px] shrink-0 min-[360px]:h-28 min-[360px]:w-28" viewBox="0 0 116 116">
        <g fill="none" strokeLinecap="round" strokeWidth={9} transform="rotate(-90 58 58)">
          {RINGS.map((ring) => (
            <g key={ring.radius}>
              <circle cx={58} cy={58} r={ring.radius} stroke="#d5dae3" />
              <circle cx={58} cy={58} pathLength={100} r={ring.radius} stroke={ring.color} strokeDasharray={`${ring.progress} 100`} />
            </g>
          ))}
        </g>
      </svg>
      <div className="flex max-w-56 min-w-0 flex-1 flex-col gap-2">
        <GoalRow button="#d93a55" fill="#f8d5da" name={text.water} progress={75} rest={`/ 8 ${text.glasses}`} value={6} />
        <GoalRow button="#0e8a61" fill="#cfeadf" name={text.workout} progress={67} rest="/ 3" value={2} />
      </div>
    </div>
  );
}

/** Her uygulamanın kendi ekranından, kendi renkleriyle küçük bir an. */
export const OTHER_APP_SCENES: Record<OtherAppId, () => ReactNode> = {
  sence: SenceScene,
  siralama: SiralamaScene,
  mangala: MangalaScene,
  ringful: RingfulScene,
};
