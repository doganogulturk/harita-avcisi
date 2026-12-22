"""App Store slaytlarının başlıkları. [köşeli parantez] içi vurgu rengiyle yazılır ve satır sonunda bölünmez; | satırı kırar.

Sıra mağazadaki sıradır; anahtar, release/app-store/slayt/ham/<takım>/ altındaki ham ekranın adıdır (scripts/magaza/cek.mjs).
Takım bir mağaza sayfasıdır: dil + o sayfanın ülkesi (tr Türkiye, en ABD, de Almanya, fr Fransa, it İtalya, es İspanya,
mx Meksika, pt Brezilya, ja Japonya). Başlıklar o ülkenin oyununu anlatır (eyalet, departman, il, prefektörlük).
Her slaytın zemini ZEMIN'deki açık tonlardan biridir; tonlar uygulamadaki karoların renklerinden.
"""

SIRA = ["01-ana", "02-dokun", "03-sikli", "04-komsuluk", "05-modlar", "06-sonuc", "07-tamamla", "08-ulkeler", "09-arkadaslar", "10-gunluk"]

# (üst ton, alt ton, köşe parıltısı)
ZEMIN = {
    "01-ana": ("#e9f8f9", "#bfe9f0", "rgba(40, 190, 215, 0.30)"),
    "02-dokun": ("#eafaf2", "#c3eed8", "rgba(30, 190, 120, 0.28)"),
    "03-sikli": ("#f1efff", "#d9d3fb", "rgba(120, 100, 240, 0.26)"),
    "04-komsuluk": ("#fff6e3", "#ffe2a6", "rgba(250, 180, 40, 0.32)"),
    "05-modlar": ("#eaf3fd", "#c8def7", "rgba(50, 130, 225, 0.26)"),
    "06-sonuc": ("#fff8df", "#ffe69a", "rgba(255, 195, 40, 0.34)"),
    "07-tamamla": ("#f1efff", "#dcd5fb", "rgba(110, 95, 240, 0.26)"),
    "08-ulkeler": ("#e7f8f5", "#bfeae2", "rgba(20, 180, 160, 0.28)"),
    "09-arkadaslar": ("#fff1e6", "#ffd3b3", "rgba(255, 120, 40, 0.30)"),
    "10-gunluk": ("#fcedf8", "#f4cde9", "rgba(200, 60, 180, 0.24)"),
}

# Sayfanın dil etiketi (HTML lang; yazı tipi ve satır bölme buna göre).
DIL = {"tr": "tr", "en": "en", "de": "de", "fr": "fr", "it": "it", "es": "es", "mx": "es-MX", "pt": "pt-BR", "ja": "ja"}

_ES = {
    "01-ana": "¿Cuánto conoces [el mapa?]",
    "03-sikli": "¿Qué país es? [Elige entre cuatro]",
    "04-komsuluk": "¿Conoces [a los vecinos?]",
    "06-sonuc": "¿Puedes sacar [10 de 10?]",
    "08-ulkeler": "Nueve países y [el mundo entero]",
    "09-arkadaslar": "Reta a [tus amigos]",
    "10-gunluk": "Un [nuevo reto] cada día",
}

METIN = {
    "tr": {
        "01-ana": "Haritayı ne kadar [iyi biliyorsun?]",
        "02-dokun": "İli bul, [haritaya dokun]",
        "03-sikli": "Bu hangi ülke? [Dört şıktan] seç",
        "04-komsuluk": "[Komşuları] biliyor musun?",
        "05-modlar": "İller, plakalar, [bayraklar, başkentler]",
        "06-sonuc": "[10'da 10] yapabilir misin?",
        "07-tamamla": "Türkiye'nin [bütün ilçeleri]",
        "08-ulkeler": "Dokuz ülke ve [bütün dünya]",
        "09-arkadaslar": "Arkadaşlarınla [yarış]",
        "10-gunluk": "Her gün [yeni meydan okuma]",
    },
    "en": {
        "01-ana": "How well do you [know the map?]",
        "02-dokun": "Find the state, [tap the map]",
        "03-sikli": "Which country? [Pick from four]",
        "04-komsuluk": "Which state [borders it?]",
        "05-modlar": "States, capitals, [countries, flags]",
        "06-sonuc": "Can you get [10 out of 10?]",
        "07-tamamla": "Fill the map, [piece by piece]",
        "08-ulkeler": "Nine countries and [the whole world]",
        "09-arkadaslar": "Challenge [your friends]",
        "10-gunluk": "A [new challenge] every day",
    },
    "de": {
        "01-ana": "Wie gut kennst du [die Karte?]",
        "02-dokun": "Bundesland finden, [Karte antippen]",
        "03-sikli": "Welches Land? [Wähle aus vier]",
        "04-komsuluk": "Kennst du [die Nachbarn?]",
        "05-modlar": "Bundesländer, Hauptstädte, [Länder, Flaggen]",
        "06-sonuc": "Schaffst du [10 von 10?]",
        "07-tamamla": "Füll die Karte [Stück für Stück]",
        "08-ulkeler": "Neun Länder und [die ganze Welt]",
        "09-arkadaslar": "Fordere [deine Freunde] heraus",
        "10-gunluk": "Jeden Tag eine [neue Herausforderung]",
    },
    "fr": {
        "01-ana": "Connais-tu vraiment [la carte\u00a0?]",
        "02-dokun": "Trouve le département, [touche la carte]",
        "03-sikli": "Quel pays\u00a0? [Choisis parmi quatre]",
        "04-komsuluk": "Connais-tu [les voisins\u00a0?]",
        "05-modlar": "Départements, numéros, [pays, drapeaux]",
        "06-sonuc": "Feras-tu [10 sur 10\u00a0?]",
        "07-tamamla": "Remplis la carte [pièce par pièce]",
        "08-ulkeler": "Neuf pays et [le monde entier]",
        "09-arkadaslar": "Défie [tes amis]",
        "10-gunluk": "Un [nouveau défi] chaque jour",
    },
    "it": {
        "01-ana": "Quanto conosci [la mappa?]",
        "02-dokun": "Trova la provincia, [tocca la mappa]",
        "03-sikli": "Che paese è? [Scegli tra quattro]",
        "04-komsuluk": "Conosci [i confinanti?]",
        "05-modlar": "Province, sigle, [paesi, bandiere]",
        "06-sonuc": "Riesci a fare [10 su 10?]",
        "07-tamamla": "Completa la mappa [pezzo per pezzo]",
        "08-ulkeler": "Nove paesi e [il mondo intero]",
        "09-arkadaslar": "Sfida [i tuoi amici]",
        "10-gunluk": "Una [nuova sfida] ogni giorno",
    },
    "es": {
        **_ES,
        "02-dokun": "Encuentra la provincia, [toca el mapa]",
        "05-modlar": "Provincias, [países y banderas]",
        "07-tamamla": "Completa el mapa [pieza a pieza]",
    },
    "mx": {
        **_ES,
        "02-dokun": "Encuentra el estado, [toca el mapa]",
        "05-modlar": "Estados, capitales, [países, banderas]",
        "07-tamamla": "Completa el mapa [pieza por pieza]",
    },
    "pt": {
        "01-ana": "Você conhece bem [o mapa?]",
        "02-dokun": "Ache o estado, [toque no mapa]",
        "03-sikli": "Que país é? [Escolha entre quatro]",
        "04-komsuluk": "Conhece [os vizinhos?]",
        "05-modlar": "Estados, siglas, [países, bandeiras]",
        "06-sonuc": "Consegue [10 de 10?]",
        "07-tamamla": "Complete o mapa [peça por peça]",
        "08-ulkeler": "Nove países e [o mundo inteiro]",
        "09-arkadaslar": "Desafie [seus amigos]",
        "10-gunluk": "Um [novo desafio] todo dia",
    },
    "ja": {
        "01-ana": "地図、[どこまで知ってる?]",
        "02-dokun": "都道府県を探して|[地図をタップ]",
        "03-sikli": "この国はどこ?[4択から選ぼう]",
        "04-komsuluk": "[となりの県]を|知ってる?",
        "05-modlar": "[47都道府県]と|世界の国と国旗",
        "06-sonuc": "[10問全問正解]できる?",
        "07-tamamla": "地図を[ひとつずつ]完成させよう",
        "08-ulkeler": "9か国と[世界中の地図]",
        "09-arkadaslar": "[友だちと]対戦しよう",
        "10-gunluk": "毎日[新しいチャレンジ]",
    },
}
