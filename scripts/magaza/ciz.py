"""Başlıklı App Store slaytlarını çizer: her slayt bir HTML sayfası, Chrome başsız modda PNG'ye çevrilir.

Sıralama Defteri, Hedef ve Mangala'daki çizicinin uyarlaması: açık, renkli zeminler; uygulamanın simgesi; başlıklar
uygulamanın başlık yazı tipiyle (Stack Sans Notch, out/ derlemesinden). Ham ekranlarda iPhone durum çubuğu olmadığından
telefonun içinde 09:41'li bir durum çubuğu çizilir; zemini ham ekranın en üst satırının rengidir.
Boyut 6,3 inç (iPhone 17 Pro): 1206x2622. Tasarım 1320x2868 ızgarasında yapılır, sayfa küçültülerek çizilir.

Takım = mağaza sayfası (dil + ülke; metinler.py). Japonca başlıklar boşluksuz yazıldığı için kelime değil karakter
sınırında bölünür ve Hiragino ile çizilir (başlık yazı tipinde Japonca yok).

Kullanım: python3 scripts/magaza/ciz.py [takım ...]   (önce npm run build ve node scripts/magaza/cek.mjs)
  release/app-store/slayt/ham/<takım>/<ekran>.png  ->  release/app-store/slayt/<takım>/iphone-<takım>-<ekran>.png
  (+ release/app-store/slayt/<takım>-pafta.png, göz kontrolü için)
"""
import html
import subprocess
import sys
from pathlib import Path

from PIL import Image

from metinler import DIL, METIN, SIRA, ZEMIN

BURASI = Path(__file__).parent
KOK = BURASI.parent.parent
SLAYT = KOK / "release" / "app-store" / "slayt"
HAM = SLAYT / "ham"
MEDYA = KOK / "out" / "_next" / "static" / "media"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
W, H = 1206, 2622
DW, DH = 1320, 2868  # tasarım ızgarası


def medya(desen: str) -> list[Path]:
    dosyalar = sorted(MEDYA.glob(desen))
    if not dosyalar:
        raise SystemExit(f"{MEDYA}/{desen} yok: önce npm run build")
    return dosyalar


FONTLAR = "\n".join(
    f'@font-face {{ font-family: Notch; font-weight: 700; src: url("{f.as_uri()}") format("woff2"); }}' for f in medya("*.woff2")
)
SIMGE = medya("apple-icon*.png")[0].as_uri()

BAS = """<!doctype html>
<html lang="{dil}"><head><meta charset="utf-8"><style>
{fontlar}
* {{ margin: 0; box-sizing: border-box; }}
html {{ zoom: {zoom}; }}
html, body {{ overflow: hidden; }}
body {{
  width: {DW}px; height: {DH}px; position: relative;
  font-family: Notch, -apple-system, sans-serif;
  background:
    radial-gradient(1100px 900px at 95% -8%, {parilti}, transparent 70%),
    radial-gradient(900px 760px at -12% 30%, rgba(255, 255, 255, 0.85), transparent 70%),
    linear-gradient(180deg, {ust} 0%, {alt} 100%);
}}
.simge {{ position: absolute; left: 50%; top: 120px; transform: translateX(-50%); width: 112px; height: 112px;
  border-radius: 26px; box-shadow: 0 10px 24px rgba(10, 60, 90, 0.20); }}
h1 {{
  position: absolute; left: 90px; right: 90px; top: 250px; height: 420px;
  display: flex; align-items: center; justify-content: center; text-align: center;
  font-size: 124px; line-height: 1.04; font-weight: 700; letter-spacing: -0.015em; color: #0c2d48;
  text-wrap: balance; word-break: keep-all; overflow-wrap: anywhere;
}}
:lang(ja) h1 {{ font-family: "Hiragino Sans", "Hiragino Kaku Gothic ProN", sans-serif; font-weight: 800;
  word-break: normal; line-break: strict; letter-spacing: 0; line-height: 1.18; }}
h1 em {{
  font-style: normal; white-space: nowrap;
  background: linear-gradient(135deg, #0fb5d4 0%, #0e8fc6 50%, #1767c9 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}}
.telefon {{
  position: absolute; left: 50%; top: 720px; transform: translateX(-50%);
  width: 948px; padding: 22px; border-radius: 150px; background: #0b1622;
  box-shadow: 0 0 0 3px #2c3d4f inset, 0 70px 140px rgba(10, 50, 80, 0.26), 0 20px 40px rgba(10, 50, 80, 0.14);
}}
.ekran {{ position: relative; border-radius: 128px; overflow: hidden; background: {durum}; }}
.durum {{ height: 121px; position: relative; color: #fff; font: 600 40px/1 -apple-system, "SF Pro Text", sans-serif; }}
.durum .saat {{ position: absolute; left: 118px; top: 52px; letter-spacing: -0.01em; }}
.durum .ada {{ position: absolute; left: 50%; top: 26px; transform: translateX(-50%); width: 282px; height: 82px;
  border-radius: 41px; background: #000; }}
.durum .sag {{ position: absolute; right: 96px; top: 54px; display: flex; gap: 14px; align-items: center; }}
.ekran img {{ display: block; width: 100%; }}
</style></head><body>
<img class="simge" src="{simge}">
"""

DURUM = """<div class="durum"><span class="saat">09:41</span><span class="ada"></span><span class="sag">
<svg width="46" height="30" viewBox="0 0 18 12"><g fill="#fff"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></g></svg>
<svg width="42" height="30" viewBox="0 0 16 12"><g fill="#fff"><path d="M8 2.2c2.4 0 4.6.9 6.2 2.4l1.2-1.3C13.5 1.5 10.9.4 8 .4S2.5 1.5.6 3.3l1.2 1.3C3.4 3.1 5.6 2.2 8 2.2z"/><path d="M8 5.6c1.5 0 2.8.5 3.8 1.4l1.2-1.3C11.7 4.5 9.9 3.8 8 3.8s-3.7.7-5 1.9L4.2 7C5.2 6.1 6.5 5.6 8 5.6z"/><path d="M8 9.2c.6 0 1.1.2 1.5.5L8 11.3 6.5 9.7c.4-.3.9-.5 1.5-.5z"/></g></svg>
<svg width="66" height="30" viewBox="0 0 27 12"><rect x="0.5" y="0.5" width="23" height="11" rx="3.3" fill="none" stroke="#fff" stroke-opacity=".4"/><rect x="2" y="2" width="20" height="8" rx="2" fill="#fff"/><path d="M25 4v4c.8-.3 1.3-1.1 1.3-2S25.8 4.3 25 4z" fill="#fff" fill-opacity=".4"/></svg>
</span></div>"""

SIGDIR = """<script>
  // Uzun başlık kutuya sığana kadar küçülür.
  const h = document.querySelector("h1"), t = document.getElementById("baslik");
  let boy = 124;
  while ((t.offsetHeight > h.clientHeight || t.scrollWidth > h.clientWidth) && boy > 56) {
    boy -= 2; h.style.fontSize = boy + "px";
  }
</script></body></html>"""


def baslik_html(metin: str) -> str:
    """[…] vurgulu kısım, | satır sonu (Japoncada kelime araları olmadığından satırı elle kırmak için)."""
    return html.escape(metin).replace("[", "<em>").replace("]", "</em>").replace("|", "<br>")


def ust_renk(ham: Path) -> str:
    """Ham ekranın en üst satırının ortalama rengi: durum çubuğunun zemini."""
    resim = Image.open(ham).convert("RGB")
    serit = resim.crop((0, 0, resim.width, 6)).resize((1, 1), Image.Resampling.BOX)
    r, g, b = serit.getpixel((0, 0))
    return f"#{r:02x}{g:02x}{b:02x}"


def ciz(dil: str, ekran: str) -> Path:
    ham = HAM / dil / f"{ekran}.png"
    sayfa = BURASI / f"_slayt-{dil}-{ekran}.html"
    ust, alt, parilti = ZEMIN[ekran]
    govde = (
        f'<h1><span id="baslik">{baslik_html(METIN[dil][ekran])}</span></h1>\n'
        f'<div class="telefon"><div class="ekran">{DURUM}<img src="{ham.as_uri()}"></div></div>'
    )
    bas = BAS.format(
        dil=DIL[dil], zoom=W / DW, DW=DW, DH=DH, fontlar=FONTLAR, simge=SIMGE,
        ust=ust, alt=alt, parilti=parilti, durum=ust_renk(ham),
    )
    sayfa.write_text(bas + govde + SIGDIR, encoding="utf-8")
    cikti = SLAYT / dil / f"iphone-{dil}-{ekran}.png"
    cikti.parent.mkdir(parents=True, exist_ok=True)
    try:
        subprocess.run(
            [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
             f"--window-size={W},{H}", "--allow-file-access-from-files", "--virtual-time-budget=4000",
             f"--screenshot={cikti}", sayfa.as_uri()],
            check=True, capture_output=True,
        )
    finally:
        sayfa.unlink(missing_ok=True)
    resim = Image.open(cikti)
    if resim.size != (W, H):
        raise SystemExit(f"{cikti}: beklenen {W}x{H}, çıkan {resim.size}")
    resim.convert("RGB").save(cikti)  # Mağaza saydamlık kabul etmez.
    return cikti


def pafta(dil: str) -> Path:
    """Bir dilin bütün slaytları yan yana, küçük (göz kontrolü için)."""
    dosyalar = [SLAYT / dil / f"iphone-{dil}-{e}.png" for e in SIRA if (SLAYT / dil / f"iphone-{dil}-{e}.png").exists()]
    kucukler = [Image.open(d).resize((W // 4, H // 4)) for d in dosyalar]
    tuval = Image.new("RGB", (len(kucukler) * (W // 4 + 16), H // 4), "white")
    for i, k in enumerate(kucukler):
        tuval.paste(k, (i * (W // 4 + 16), 0))
    cikti = SLAYT / f"{dil}-pafta.png"
    tuval.save(cikti)
    return cikti


if __name__ == "__main__":
    for dil in sys.argv[1:] or list(METIN):
        for eski in (SLAYT / dil).glob("*.png"):
            eski.unlink()
        for ekran in SIRA:
            if not (HAM / dil / f"{ekran}.png").exists():
                print(f"atlandı (ham yok): {dil}/{ekran}")
                continue
            ciz(dil, ekran)
        print(pafta(dil))
