import { type Locale } from "@/lib/i18n";

/**
 * Bir sürüm: numarası, çıktığı ay ve öne çıkan değişiklikleri. Türkçe ve İngilizce her sürümde var; diğer diller
 * çıktıkları sürümden (2.0.0) itibaren. Dili olmayan eski sürüm İngilizce gösterilir.
 */
export type Version = {
  version: string;
  date: Record<"tr" | "en", string> & Partial<Record<Locale, string>>;
  notes: Record<"tr" | "en", string[]> & Partial<Record<Locale, string[]>>;
};

export function versionText(entry: Version, locale: Locale) {
  return { date: entry.date[locale] ?? entry.date.en, notes: entry.notes[locale] ?? entry.notes.en };
}

/**
 * Sürüm geçmişi (Hakkında sayfası), en yenisi başta. Yeni sürümde başa bir kayıt eklenir; package.json'daki sürüm,
 * Android'in versionName'i ve iOS'un MARKETING_VERSION'ı en üstteki numarayla aynı olmalı (tests/versions.test.ts
 * package.json'ı denetler). Maddeler mağaza sürüm notlarından (docs/GOOGLE-PLAY.md, docs/APP-STORE.md) kısaltılır.
 */
export const VERSIONS: Version[] = [
  {
    version: "2.1.1",
    date: { tr: "Aralık 2026", en: "December 2026", de: "Dezember 2026", fr: "Décembre 2026", it: "Dicembre 2026", es: "Diciembre de 2026", pt: "Dezembro de 2026", ja: "2026年12月" },
    notes: {
      tr: [
        "Paylaşım metinlerinde oyunun adı artık oyunun dilinde: Türkçede Harita Avcısı, diğer dillerde Map Hunter.",
        "Profil'in altında “Diğer uygulamalarım”: aynı geliştiriciden dört ücretsiz uygulama.",
      ],
      en: [
        "Shared scores and invites now use the game's name in your language: Harita Avcısı in Turkish, Map Hunter in every other language.",
        "“More apps by me” at the bottom of your profile: more free apps from the same developer.",
      ],
      de: [
        "Geteilte Ergebnisse nennen das Spiel jetzt in deiner Sprache: Harita Avcısı auf Türkisch, Map Hunter in allen anderen Sprachen.",
        "„Meine anderen Apps“ unten im Profil: weitere kostenlose Apps vom selben Entwickler.",
      ],
      fr: [
        "Les scores partagés utilisent maintenant le nom du jeu dans ta langue : Harita Avcısı en turc, Map Hunter dans les autres langues.",
        "« Mes autres applis » en bas de ton profil : d'autres applis gratuites du même développeur.",
      ],
      it: [
        "I punteggi condivisi ora usano il nome del gioco nella tua lingua: Harita Avcısı in turco, Map Hunter nelle altre lingue.",
        "“Le mie altre app” in fondo al profilo: altre app gratuite dello stesso sviluppatore.",
      ],
      es: [
        "Las puntuaciones compartidas ahora usan el nombre del juego en tu idioma: Harita Avcısı en turco, Map Hunter en los demás idiomas.",
        "«Mis otras apps» al final de tu perfil: más apps gratuitas del mismo desarrollador.",
      ],
      pt: [
        "As pontuações compartilhadas agora usam o nome do jogo no seu idioma: Harita Avcısı em turco, Map Hunter nos outros idiomas.",
        "“Meus outros apps” no fim do seu perfil: mais apps gratuitos do mesmo desenvolvedor.",
      ],
      ja: [
        "共有するスコアのゲーム名が言語に合わせて表示されます:トルコ語では「Harita Avcısı」、その他の言語では「Map Hunter」。",
        "プロフィールの一番下に「ほかのアプリ」を追加:同じ開発者の無料アプリを紹介しています。",
      ],
    },
  },
  {
    version: "2.1.0",
    date: { tr: "Aralık 2026", en: "December 2026", de: "Dezember 2026", fr: "Décembre 2026", it: "Dicembre 2026", es: "Diciembre de 2026", pt: "Dezembro de 2026", ja: "2026年12月" },
    notes: {
      tr: [
        "Düello ve Oda artık dokuz ülkenin haritasıyla da oynanır: eyaletler, iller, kısaltmalar, numaralar ve başkentler.",
        "Düello ve oda kurarken ülke menüden seçilir; ekran kendi ülkenle açılır ve son seçimini hatırlar.",
        "Yeni açılış tanıtımı: ilk yerini haritada kendin bul, dört soru biçimini ve düelloyu üç kısa ekranda gör. Profil'deki “Nasıl oynanır?” ile yeniden açılır.",
        "Düzeltme: Dünya'yı oynadıktan sonra ülken Türkiye'ye dönmüyor.",
      ],
      en: [
        "Duels and rooms now work with the maps of all nine countries: states, provinces, abbreviations, numbers and capitals.",
        "Pick the country from a menu when you set up a duel or room; it opens with your own country and remembers your last choice.",
        "New introduction: find your first place on the map yourself, then see the four ways to play and a duel, in three short screens. Reopen it from “How to play” in your profile.",
        "Fixed: your country no longer switches to Turkey after you play the World map.",
      ],
      de: [
        "Duelle und Räume gibt es jetzt mit den Karten aller neun Länder: Bundesstaaten, Provinzen, Abkürzungen, Nummern und Hauptstädte.",
        "Das Land wählst du beim Erstellen im Menü; es öffnet mit deinem eigenen Land und merkt sich deine letzte Wahl.",
        "Neue Einführung: Finde deinen ersten Ort selbst auf der Karte und sieh die vier Spielarten und ein Duell, auf drei kurzen Seiten. Im Profil unter „So wird gespielt“ jederzeit wieder da.",
        "Behoben: Nach einer Runde auf der Weltkarte springt dein Land nicht mehr auf Türkei.",
      ],
      fr: [
        "Les duels et les salons se jouent maintenant sur les cartes des neuf pays : États, départements, abréviations, numéros et capitales.",
        "Choisis le pays dans un menu en créant un duel ou un salon ; ton pays s'affiche d'abord et ton dernier choix est gardé.",
        "Nouvelle présentation : trouve toi-même ton premier lieu sur la carte, puis découvre les quatre façons de jouer et un duel, en trois écrans. À revoir dans ton profil : « Comment jouer ».",
        "Corrigé : ton pays ne passe plus à la Turquie après une partie sur la carte du monde.",
      ],
      it: [
        "Duelli e stanze ora si giocano con le mappe di tutti e nove i paesi: stati, province, sigle, numeri e capoluoghi.",
        "Scegli il paese da un menu quando crei un duello o una stanza; si apre con il tuo paese e ricorda l'ultima scelta.",
        "Nuova introduzione: trova tu il primo luogo sulla mappa, poi scopri i quattro modi di giocare e un duello, in tre schermate. La rivedi dal profilo, in “Come si gioca”.",
        "Corretto: il tuo paese non diventa più Turchia dopo una partita sulla mappa del mondo.",
      ],
      es: [
        "Los duelos y las salas ahora se juegan con los mapas de los nueve países: estados, provincias, abreviaturas, números y capitales.",
        "Elige el país en un menú al crear un duelo o una sala; se abre con tu país y recuerda tu última elección.",
        "Nueva introducción: encuentra por tu cuenta el primer lugar en el mapa y descubre las cuatro formas de jugar y un duelo, en tres pantallas. Vuelve a verla en tu perfil, en «Cómo se juega».",
        "Corregido: tu país ya no cambia a Turquía después de jugar en el mapa del mundo.",
      ],
      pt: [
        "Duelos e salas agora funcionam com os mapas dos nove países: estados, províncias, siglas, números e capitais.",
        "Escolha o país em um menu ao criar um duelo ou uma sala; ele abre com o seu país e lembra a sua última escolha.",
        "Nova introdução: encontre por conta própria o primeiro lugar no mapa e conheça as quatro formas de jogar e um duelo, em três telas. Reveja no seu perfil, em “Como jogar”.",
        "Corrigido: seu país não muda mais para a Turquia depois de jogar no mapa-múndi.",
      ],
      ja: [
        "対戦とルームが9か国すべての地図で遊べるようになりました:州、県、略号、番号、州都や県庁所在地。",
        "対戦やルームを作るときにメニューから国を選べます。最初は自分の国が表示され、前回の選択を記憶します。",
        "新しいチュートリアル:最初の場所を自分で地図から見つけ、4つの遊び方と対戦を3つの画面で確認できます。プロフィールの「遊び方」からいつでも見直せます。",
        "修正:世界地図で遊んだあとに自分の国がトルコに変わらなくなりました。",
      ],
    },
  },
  {
    version: "2.0.1",
    date: { tr: "Aralık 2026", en: "December 2026", de: "Dezember 2026", fr: "Décembre 2026", it: "Dicembre 2026", es: "Diciembre de 2026", pt: "Dezembro de 2026", ja: "2026年12月" },
    notes: {
      tr: [
        "Simgenin altındaki ad artık telefonunun dilinde: Türkçede Harita Avcısı, diğer dillerde Map Hunter.",
        "Oyunun dilini artık iPhone Ayarları'ndan da seçebilirsin.",
      ],
      en: [
        "The name under the icon now follows your phone's language: Harita Avcısı in Turkish, Map Hunter in every other language.",
        "You can now choose the game's language in iPhone Settings too.",
      ],
      de: [
        "Der Name unter dem Symbol richtet sich jetzt nach der Sprache deines Telefons: Harita Avcısı auf Türkisch, Map Hunter in allen anderen Sprachen.",
        "Die Sprache des Spiels lässt sich jetzt auch in den iPhone-Einstellungen wählen.",
      ],
      fr: [
        "Le nom sous l'icône suit maintenant la langue de ton téléphone : Harita Avcısı en turc, Map Hunter dans les autres langues.",
        "Tu peux maintenant choisir la langue du jeu aussi dans les réglages de l'iPhone.",
      ],
      it: [
        "Il nome sotto l'icona ora segue la lingua del telefono: Harita Avcısı in turco, Map Hunter nelle altre lingue.",
        "Ora puoi scegliere la lingua del gioco anche dalle Impostazioni dell'iPhone.",
      ],
      es: [
        "El nombre bajo el icono ahora sigue el idioma de tu teléfono: Harita Avcısı en turco, Map Hunter en los demás idiomas.",
        "Ahora también puedes elegir el idioma del juego en los Ajustes del iPhone.",
      ],
      pt: [
        "O nome sob o ícone agora segue o idioma do seu telefone: Harita Avcısı em turco, Map Hunter nos outros idiomas.",
        "Agora você também pode escolher o idioma do jogo nos Ajustes do iPhone.",
      ],
      ja: [
        "アイコンの下の名前が端末の言語に合わせて表示されます:トルコ語では「Harita Avcısı」、その他の言語では「Map Hunter」。",
        "ゲームの言語をiPhoneの「設定」からも選べるようになりました。",
      ],
    },
  },
  {
    version: "2.0.0",
    date: { tr: "Aralık 2026", en: "December 2026", de: "Dezember 2026", fr: "Décembre 2026", it: "Dicembre 2026", es: "Diciembre de 2026", pt: "Dezembro de 2026", ja: "2026年12月" },
    notes: {
      tr: [
        "Dokuz ülkenin haritası: Türkiye, ABD, Fransa, Almanya, İtalya, İspanya, Meksika, Japonya ve Brezilya.",
        "Sekiz dil: Türkçe, İngilizce, Almanca, Fransızca, İtalyanca, İspanyolca, Portekizce ve Japonca.",
        "Yeni ana ekran: canlı harita ve dört soru biçimine hızlı başla kartları.",
        "Haritayı tamamla, Oyna ekranında dördüncü soru biçimi; Antrenman orada bir anahtar.",
        "iPhone'da ekranın sol kenarından çekerek geri dönülür.",
      ],
      en: [
        "Maps of nine countries: Turkey, the US, France, Germany, Italy, Spain, Mexico, Japan and Brazil.",
        "Eight languages: English, Turkish, German, French, Italian, Spanish, Portuguese and Japanese.",
        "New home screen: a live map and quick-start cards for the four question styles.",
        "Fill the map is now the fourth question style on the Play screen; Practice is a switch there.",
        "On iPhone, swipe from the left edge to go back.",
      ],
      de: [
        "Karten von neun Ländern: Türkei, USA, Frankreich, Deutschland, Italien, Spanien, Mexiko, Japan und Brasilien.",
        "Acht Sprachen: Deutsch, Englisch, Türkisch, Französisch, Italienisch, Spanisch, Portugiesisch und Japanisch.",
        "Neuer Startbildschirm: eine lebendige Karte und Schnellstart-Karten für die vier Fragearten.",
        "Karte füllen ist jetzt die vierte Frageart auf dem Spielen-Bildschirm; Training ist dort ein Schalter.",
        "Auf dem iPhone geht es mit einem Wisch vom linken Rand zurück.",
      ],
      fr: [
        "Les cartes de neuf pays : Turquie, États-Unis, France, Allemagne, Italie, Espagne, Mexique, Japon et Brésil.",
        "Huit langues : français, anglais, turc, allemand, italien, espagnol, portugais et japonais.",
        "Nouvel écran d'accueil : une carte animée et des cartes de démarrage rapide pour les quatre types de questions.",
        "Remplir la carte devient le quatrième type de question de l'écran Jouer ; l'Entraînement y est un interrupteur.",
        "Sur iPhone, balaie depuis le bord gauche pour revenir en arrière.",
      ],
      it: [
        "Le mappe di nove paesi: Turchia, Stati Uniti, Francia, Germania, Italia, Spagna, Messico, Giappone e Brasile.",
        "Otto lingue: italiano, inglese, turco, tedesco, francese, spagnolo, portoghese e giapponese.",
        "Nuova schermata iniziale: una mappa animata e schede di avvio rapido per i quattro tipi di domanda.",
        "Completa la mappa è ora il quarto tipo di domanda nella schermata Gioca; l'Allenamento è lì un interruttore.",
        "Su iPhone, scorri dal bordo sinistro per tornare indietro.",
      ],
      es: [
        "Los mapas de nueve países: Turquía, Estados Unidos, Francia, Alemania, Italia, España, México, Japón y Brasil.",
        "Ocho idiomas: español, inglés, turco, alemán, francés, italiano, portugués y japonés.",
        "Nueva pantalla de inicio: un mapa animado y tarjetas de inicio rápido para los cuatro tipos de pregunta.",
        "Completar el mapa es ahora el cuarto tipo de pregunta en la pantalla Jugar; el Entrenamiento es allí un interruptor.",
        "En iPhone, desliza desde el borde izquierdo para volver.",
      ],
      pt: [
        "Os mapas de nove países: Turquia, Estados Unidos, França, Alemanha, Itália, Espanha, México, Japão e Brasil.",
        "Oito idiomas: português, inglês, turco, alemão, francês, italiano, espanhol e japonês.",
        "Nova tela inicial: um mapa animado e cartões de início rápido para os quatro tipos de pergunta.",
        "Completar o mapa agora é o quarto tipo de pergunta na tela Jogar; o Treino é um botão ali.",
        "No iPhone, deslize da borda esquerda para voltar.",
      ],
      ja: [
        "9か国の地図:トルコ、アメリカ、フランス、ドイツ、イタリア、スペイン、メキシコ、日本、ブラジル。",
        "8言語:日本語、英語、トルコ語、ドイツ語、フランス語、イタリア語、スペイン語、ポルトガル語。",
        "新しいホーム画面:動く地図と、4つの出題形式のクイックスタート。",
        "「地図を埋める」はプレイ画面の4つ目の出題形式に。練習はそこでスイッチ一つ。",
        "iPhoneでは画面の左端からスワイプして戻れます。",
      ],
    },
  },
  {
    version: "1.8.0",
    date: { tr: "Aralık 2026", en: "December 2026" },
    notes: {
      tr: ["Küçük illere ve ülkelere dokunmak daha kolay.", "Haritayı tamamla'da küçük parçaları seçmek daha kolay."],
      en: ["Small provinces and countries are easier to tap.", "Small pieces in Fill the map are easier to pick."],
    },
  },
  {
    version: "1.7.0",
    date: { tr: "Aralık 2026", en: "December 2026" },
    notes: {
      tr: [
        "Yeni simge: nişangah artık koyu zeminde.",
        "Profil, istatistikler ve Hakkında sayfaları ana ekran gibi koyu.",
        "Uygulama açılırken beyaz ekran görünmüyor.",
      ],
      en: [
        "New icon: the crosshair now sits on a dark background.",
        "Profile, statistics and About pages are now dark like the home screen.",
        "No more white flash while the app opens.",
      ],
    },
  },
  {
    version: "1.6.0",
    date: { tr: "Kasım 2026", en: "November 2026" },
    notes: {
      tr: [
        "Komşuluk artık beş modda: İller, Plakalar, Ülkeler, Bayraklar ve Başkentler.",
        "Yeni soru: \"komşu olmayan hangisi?\" Olumlu ve olumsuz sorular karışık gelir.",
        "Dünya turlarında yanlış cevaptan sonra doğru ülkenin komşuları da gösterilir.",
        "Soru biçimi seçiminde, biçimin nasıl oynandığını gösteren kısa bir animasyon.",
      ],
      en: [
        "Neighbours now works in all five modes: Provinces, Plates, Countries, Flags and Capitals.",
        "New question: \"which one doesn't border it?\" Positive and negative questions come mixed.",
        "In world rounds, a wrong answer now also shows the right country's neighbours.",
        "A short animation shows how the chosen question style is played.",
      ],
    },
  },
  {
    version: "1.5.0",
    date: { tr: "Kasım 2026", en: "November 2026" },
    notes: {
      tr: [
        "Oyna için giriş gerekmez; giriş yaparsan turların profilinde ve rozetlerinde birikir.",
        "Yeni soru biçimleri: Şıklı (işaretli yeri dört şıktan bul) ve Komşuluk (işaretli ille komşu olanı bul).",
        "Zayıf yerlerin: en çok yanlış yaptığın yerler sonuç ekranında; tek dokunuşla onlarla antrenman yap.",
        "Günün meydan okuması ana ekranın altında; herkese açık sıralama artık yalnızca günlük.",
      ],
      en: [
        "Play needs no sign-in; sign in and your rounds add up in your profile and badges.",
        "New question styles: Multiple choice (find the marked place among four options) and Neighbours (find the one that borders the marked province).",
        "Your weak spots: the places you miss most on the result screen; practise them with one tap.",
        "The daily challenge sits at the bottom of the home screen; the only public leaderboard is now the daily one.",
      ],
    },
  },
  {
    version: "1.4.0",
    date: { tr: "Kasım 2026", en: "November 2026" },
    notes: {
      tr: [
        "Yeni oyunlar: Ülkeler ve İller. Bütün dünyayı ya da bir kıtayı, bütün Türkiye'yi ya da bir bölgeyi haritaya yerleştir.",
        "OYNA'nın üstünde Yarış / Antrenman anahtarı.",
        "Arkadaşlarla: düello, oda ve kodla katılma tek yerde.",
        "Yeni Profil: dil, ses, Hakkında ve sürüm geçmişi; istatistikler ve rozetler ayrı sayfada.",
      ],
      en: [
        "New games: Countries and Provinces. Fill in the whole world or a continent, all of Turkey or a region.",
        "A Race / Practice switch above PLAY.",
        "With friends: duel, room and joining with a code in one place.",
        "New Profile: language, sound, About and version history; stats and badges on their own page.",
      ],
    },
  },
  {
    version: "1.3.0",
    date: { tr: "Kasım 2026", en: "November 2026" },
    notes: {
      tr: [
        "Yeni oyun: İlçeler. 81 ilin 973 ilçesini haritaya yerleştir.",
        "Silüetli il kartları; ada, plakaya, bölgeye ya da ilçe sayısına göre sıralama.",
        "Açılışta yeni animasyon: nişangâh hedefi buluyor.",
      ],
      en: [
        "New game: Districts. Place all 973 districts of Turkey's 81 provinces.",
        "Province cards with silhouettes; sort by name, plate, region or district count.",
        "New launch animation: the crosshair finds its target.",
      ],
    },
  },
  {
    version: "1.2.0",
    date: { tr: "Kasım 2026", en: "November 2026" },
    notes: {
      tr: [
        "Oyun gibi yeni görünüm: büyük OYNA tuşu, renkli mod kartları.",
        "Oyun sırasında seri rozeti ve doğru cevapta +1; yanlış cevapta dokunduğun yer net görünür.",
        "Ses efektleri, sonuçta yıldızlar ve konfeti.",
      ],
      en: [
        "A game-like new look: big PLAY button, colourful mode cards.",
        "Streak badge and +1 on correct answers; on a wrong answer the place you tapped is shown clearly.",
        "Sound effects, stars and confetti on results.",
      ],
    },
  },
  {
    version: "1.1.1",
    date: { tr: "Ekim 2026", en: "October 2026" },
    notes: {
      tr: ["App Store'da ilk sürüm: iPhone ve iPad, Apple ile giriş.", "Yenilenen ana ekran: Yarış, Antrenman ve arkadaşlarla oyunlar tek dokunuşla."],
      en: ["First release on the App Store: iPhone and iPad, Sign in with Apple.", "Refreshed home screen: Race, Practice and games with friends one tap away."],
    },
  },
  {
    version: "1.1.0",
    date: { tr: "Ekim 2026", en: "October 2026" },
    notes: {
      tr: [
        "Başkentler: başkent gelir, ülkesini bul.",
        "Günün meydan okuması: her gün herkese aynı sorular, gün serisi.",
        "17 rozet ve profil sayfası; İngilizce dil desteği.",
        "Skorlar sunucuda doğrulanıyor.",
      ],
      en: [
        "Capitals: a capital appears, find its country.",
        "Daily challenge: the same questions for everyone each day, with day streaks.",
        "17 badges and a profile page; English language support.",
        "Scores are verified on the server.",
      ],
    },
  },
  {
    version: "1.0.0",
    date: { tr: "Ekim 2026", en: "October 2026" },
    notes: {
      tr: [
        "Google Play'de ilk sürüm.",
        "Türkiye'nin 81 ili ve 179 ülke; plaka ve bayrak modları.",
        "Sıralamalı yarış, süresiz antrenman, düello ve oda.",
      ],
      en: [
        "First release on Google Play.",
        "Turkey's 81 provinces and 179 countries; plate and flag modes.",
        "Ranked races, untimed practice, duels and rooms.",
      ],
    },
  },
];

/** Uygulamanın şu anki sürümü: geçmişin en üstündeki. */
export const CURRENT_VERSION = VERSIONS[0].version;
