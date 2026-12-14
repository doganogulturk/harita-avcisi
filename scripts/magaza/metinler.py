"""App Store slaytlarının başlıkları. [köşeli parantez] içi vurgu rengiyle yazılır ve satır sonunda bölünmez.

Sıra mağazadaki sıradır; anahtar, release/app-store/slayt/ham/<dil>/ altındaki ham ekranın adıdır (scripts/magaza/cek.mjs).
Her slaytın zemini ZEMIN'deki açık tonlardan biridir; tonlar uygulamadaki karoların renklerinden (Oyna yeşili, Antrenman
sarısı, Arkadaşlarla turuncusu, Ülkeler moru, İller mavisi, İlçeler camgöbeği, Günün meydan okuması pembesi).
"""

SIRA = ["01-ana", "02-dokun", "03-sikli", "04-komsuluk", "05-modlar", "06-sonuc", "07-tamamla", "08-ilceler", "09-arkadaslar", "10-gunluk"]

# (üst ton, alt ton, köşe parıltısı)
ZEMIN = {
    "01-ana": ("#e9f8f9", "#bfe9f0", "rgba(40, 190, 215, 0.30)"),
    "02-dokun": ("#eafaf2", "#c3eed8", "rgba(30, 190, 120, 0.28)"),
    "03-sikli": ("#f1efff", "#d9d3fb", "rgba(120, 100, 240, 0.26)"),
    "04-komsuluk": ("#fff6e3", "#ffe2a6", "rgba(250, 180, 40, 0.32)"),
    "05-modlar": ("#eaf3fd", "#c8def7", "rgba(50, 130, 225, 0.26)"),
    "06-sonuc": ("#fff8df", "#ffe69a", "rgba(255, 195, 40, 0.34)"),
    "07-tamamla": ("#f1efff", "#dcd5fb", "rgba(110, 95, 240, 0.26)"),
    "08-ilceler": ("#e7f8f5", "#bfeae2", "rgba(20, 180, 160, 0.28)"),
    "09-arkadaslar": ("#fff1e6", "#ffd3b3", "rgba(255, 120, 40, 0.30)"),
    "10-gunluk": ("#fcedf8", "#f4cde9", "rgba(200, 60, 180, 0.24)"),
}

METIN = {
    "tr": {
        "01-ana": "Haritayı ne kadar [iyi biliyorsun?]",
        "02-dokun": "İli bul, [haritaya dokun]",
        "03-sikli": "Bu hangi ülke? [Dört şıktan] seç",
        "04-komsuluk": "[Komşuları] biliyor musun?",
        "05-modlar": "İller, plakalar, [bayraklar, başkentler]",
        "06-sonuc": "[10'da 10] yapabilir misin?",
        "07-tamamla": "Haritayı [parça parça] tamamla",
        "08-ilceler": "Türkiye'nin [bütün ilçeleri]",
        "09-arkadaslar": "Arkadaşlarınla [yarış]",
        "10-gunluk": "Her gün [yeni meydan okuma]",
    },
    "en": {
        "01-ana": "How well do you [know the map?]",
        "02-dokun": "Find it, [tap the map]",
        "03-sikli": "Which country? [Pick from four]",
        "04-komsuluk": "Do you know [the neighbours?]",
        "05-modlar": "Countries, [flags, capitals]",
        "06-sonuc": "Can you get [10 out of 10?]",
        "07-tamamla": "Fill the map, [piece by piece]",
        "08-ilceler": "Every [district of Turkey]",
        "09-arkadaslar": "Challenge [your friends]",
        "10-gunluk": "A [new challenge] every day",
    },
}
