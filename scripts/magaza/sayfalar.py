"""App Store sayfalarının metinleri (2.0.0'dan beri dokuz yerelleştirme). Kaynak burası; App Store Connect'e buradan girilir.

Anahtar takımdır (metinler.py): her takımın App Store Connect dili ve slayt klasörü var. İngilizce iki sayfada (U.K. ve U.S.)
aynı metin ve aynı (ABD'li) slaytlar kullanılır. Sınırlar App Store Connect'inkiler: ad 30, alt başlık 30, tanıtım metni
170, açıklama 4000, anahtar kelimeler 100 karakter. Anahtar kelimeler virgülle ayrılır, boşluk yok; addaki ve alt
başlıktaki kelimeler zaten aranır. Açıklamada emoji yok (App Store Connect kaydetmiyor).

Denetim: python3 scripts/magaza/sayfalar.py   (her alanın uzunluğunu ve sınırı aşanı yazar)
Sürüm notları ("What's New") lib/versions.ts'teki en üst sürümün maddelerinden, başlarına "• " konarak.
"""

SINIR = {"ad": 30, "alt": 30, "tanitim": 170, "aciklama": 4000, "anahtar": 100}

# App Store Connect dili -> takım (slayt klasörü ve metin).
ASC_DILLERI = {
    "Turkish": "tr",
    "English (U.K.)": "en",
    "English (U.S.)": "en",
    "German": "de",
    "French": "fr",
    "Italian": "it",
    "Spanish (Spain)": "es",
    "Spanish (Mexico)": "mx",
    "Portuguese (Brazil)": "pt",
    "Japanese": "ja",
}

SAYFA = {
    "tr": {
        "ad": "Harita Avcısı: Coğrafya Oyunu",
        "alt": "İl, şehir, ülke, bayrak bulma",
        "tanitim": "2.0 ile dokuz ülke ve sekiz dil: Türkiye'nin illeri ve ilçelerinin yanında ABD'nin eyaletleri, Almanya, Fransa, Japonya ve dahası. Haritayı ne kadar iyi biliyorsun?",
        "anahtar": "türkiye,dünya,haritası,iller,plaka,ilçe,başkent,ülkeler,bulmaca,yapboz,81,bilgi,yarışması,kpss,quiz",
        "aciklama": """Sorulan ili, plakayı, ülkeyi, bayrağı ya da başkenti haritada ne kadar hızlı bulursun? Harita Avcısı, Türkiye'nin 81 ili ve 973 ilçesi, sekiz ülke daha ve bütün dünyayla tek başına ya da arkadaşlarınla oynanan bir harita oyunu.

DOKUZ ÜLKE VE DÜNYA
• Türkiye: 81 il, plakalar ve 973 ilçe
• ABD, Almanya, Fransa, İtalya, İspanya, Meksika, Japonya ve Brezilya: her birinin kendi haritası, eyaletleri ya da illeri, varsa kodları ve merkezleri
• Dünya: 179 ülke, bayrakları ve başkentleri

DÖRT OYUN BİÇİMİ
• Dokun: ad gelir, haritada yerini bul
• Şıklı: haritada bir yer işaretlenir, adını dört şıktan seç
• Komşuluk: işaretli yerle komşu olanı bul
• Tamamla: haritanın bütün parçalarını adlarıyla yerine yerleştir

TEK BAŞINA
• Oyna: 10 soru, 120 saniye. Giriş gerekmez; giriş yaparsan turların profilinde ve rozetlerinde birikir.
• Antrenman: süre yok, sınırsız soru. Kıtaları tek tek çalış.

ARKADAŞLARINLA
• Düello: bir arkadaşına kod gönder, aynı sorulara aynı anda cevap verin.
• Oda: bir grupla birkaç tur boyunca yarışın, oda sıralamasında kim önde görün.

HER GÜN YENİ BİR MEYDAN OKUMA
Her gün herkese aynı 10 soru, günde bir hak. Günün sıralamasında yerini gör, gün serini sürdür, sonucunu renkli karelerle paylaş.

ÖĞRETEN HARİTA
Yanlış cevapta dokunduğun yerin adı yazar, doğru yer küçükse harita oraya yakınlaşır. Tur sonunda soru soru dökümü ve en çok yanlış yaptığın yerler.

• Sekiz dil: Türkçe, İngilizce, Almanca, Fransızca, İtalyanca, İspanyolca, Portekizce ve Japonca
• iPhone ve iPad'de dikey ve yatay oynanır; telefonda yatayda harita iki kat büyür
• Apple ile, Google ile ya da misafir olarak giriş; Oyna ve Antrenman için giriş gerekmez
• Reklam yok, izleme yok""",
    },
    "en": {
        "ad": "Map Hunter: Geography Quiz",
        "alt": "Find states, countries & flags",
        "tanitim": "New in 2.0: nine countries and eight languages. Find the US states, Germany's Länder, Japan's prefectures and every country in the world. How well do you know the map?",
        "anahtar": "map,states,capitals,countries,world,trivia,atlas,usa,learn,education,game,europe,japan,brazil",
        "aciklama": """How fast can you find a state, a country, a flag or a capital on the map? Map Hunter is a map game with nine countries and the whole world, to play on your own or with friends.

NINE COUNTRIES AND THE WORLD
• United States: 50 states, their abbreviations and capitals
• Turkey, Germany, France, Italy, Spain, Mexico, Japan and Brazil, each with its own map, its states or provinces and, where they exist, their codes and capitals
• World: 179 countries, their flags and capitals

FOUR WAYS TO PLAY
• Tap: a name appears, find it on the map
• Choices: a place is marked, pick its name from four
• Neighbours: find the place that borders the marked one
• Fill in: put every piece of the map in its place by name

ON YOUR OWN
• Play: 10 questions in 120 seconds. No sign-in needed; sign in and your rounds add up in your profile and badges.
• Practice: no timer, as many questions as you like. Study one continent at a time.

WITH FRIENDS
• Duel: send a friend a code and answer the same questions at the same time.
• Room: play a few rounds with a group and see who leads the room.

A NEW CHALLENGE EVERY DAY
The same 10 questions for everyone, one try a day. See your place on today's leaderboard, keep your streak going and share your result as coloured squares.

A MAP THAT TEACHES
When you answer wrong, the place you tapped is named, and the map zooms in if the right place is small. After each round you get a question-by-question review and the places you miss most.

• Eight languages: English, Turkish, German, French, Italian, Spanish, Portuguese and Japanese
• Play in portrait or landscape on iPhone and iPad; on a phone the map is twice as big in landscape
• Sign in with Apple, with Google or as a guest; Play and Practice need no account
• No ads, no tracking""",
    },
    "de": {
        "ad": "Map Hunter: Geografie-Quiz",
        "alt": "Bundesländer & Länder finden",
        "tanitim": "Neu in 2.0: neun Länder und acht Sprachen. Finde die Bundesländer und ihre Hauptstädte, die US-Bundesstaaten und jedes Land der Welt. Wie gut kennst du die Karte?",
        "anahtar": "erdkunde,karte,hauptstädte,flaggen,welt,deutschland,europa,staaten,wissen,lernen,schule,spiel,atlas",
        "aciklama": """Wie schnell findest du ein Bundesland, ein Land, eine Flagge oder eine Hauptstadt auf der Karte? Map Hunter ist ein Kartenspiel mit neun Ländern und der ganzen Welt, allein oder mit Freunden.

NEUN LÄNDER UND DIE WELT
• Deutschland: 16 Bundesländer und ihre Hauptstädte
• USA, Türkei, Frankreich, Italien, Spanien, Mexiko, Japan und Brasilien, jedes mit eigener Karte, seinen Bundesstaaten oder Provinzen und, wo es sie gibt, ihren Kürzeln und Hauptstädten
• Welt: 179 Länder, ihre Flaggen und Hauptstädte

VIER ARTEN ZU SPIELEN
• Antippen: ein Name erscheint, finde ihn auf der Karte
• Auswahl: ein Ort ist markiert, wähle seinen Namen aus vier
• Nachbarn: finde den Ort, der an den markierten grenzt
• Füllen: setze jedes Teil der Karte mit seinem Namen an seinen Platz

ALLEIN
• Spielen: 10 Fragen in 120 Sekunden. Keine Anmeldung nötig; angemeldet sammeln sich deine Runden in Profil und Abzeichen.
• Training: ohne Zeitlimit, so viele Fragen du willst. Lerne Kontinent für Kontinent.

MIT FREUNDEN
• Duell: schick einem Freund einen Code und beantwortet gleichzeitig dieselben Fragen.
• Raum: spielt in einer Gruppe ein paar Runden und schaut, wer im Raum vorne liegt.

JEDEN TAG EINE NEUE HERAUSFORDERUNG
Dieselben 10 Fragen für alle, ein Versuch pro Tag. Sieh deinen Platz in der Tageswertung, halte deine Serie und teile dein Ergebnis als bunte Quadrate.

EINE KARTE, DIE LEHRT
Bei einer falschen Antwort wird der angetippte Ort genannt, und die Karte zoomt hinein, wenn der richtige Ort klein ist. Nach jeder Runde siehst du jede Frage einzeln und die Orte, die du am häufigsten verfehlst.

• Acht Sprachen: Deutsch, Englisch, Türkisch, Französisch, Italienisch, Spanisch, Portugiesisch und Japanisch
• Hoch- und Querformat auf iPhone und iPad; auf dem Telefon ist die Karte quer doppelt so groß
• Anmeldung mit Apple, mit Google oder als Gast; Spielen und Training ohne Konto
• Keine Werbung, kein Tracking""",
    },
    "fr": {
        "ad": "Map Hunter : Quiz géographie",
        "alt": "Départements, pays, drapeaux",
        "tanitim": "Nouveau dans la 2.0 : neuf pays et huit langues. Trouve les départements, leurs numéros et préfectures, les États américains et tous les pays du monde.",
        "anahtar": "carte,france,préfectures,numéros,capitales,monde,europe,culture,générale,jeu,école,atlas,apprendre",
        "aciklama": """À quelle vitesse trouves-tu un département, un pays, un drapeau ou une capitale sur la carte ? Map Hunter est un jeu de cartes avec neuf pays et le monde entier, à jouer seul ou entre amis.

NEUF PAYS ET LE MONDE
• France : 96 départements, leurs numéros et leurs préfectures
• États-Unis, Turquie, Allemagne, Italie, Espagne, Mexique, Japon et Brésil, chacun avec sa carte, ses États ou provinces et, quand ils existent, leurs codes et chefs-lieux
• Monde : 179 pays, leurs drapeaux et capitales

QUATRE FAÇONS DE JOUER
• Toucher : un nom apparaît, trouve-le sur la carte
• Choix : un lieu est marqué, choisis son nom parmi quatre
• Voisins : trouve le lieu qui touche celui qui est marqué
• Remplir : place chaque pièce de la carte grâce à son nom

EN SOLO
• Jouer : 10 questions en 120 secondes. Sans inscription ; connecté, tes parties s'ajoutent à ton profil et à tes badges.
• Entraînement : sans chrono, autant de questions que tu veux. Révise un continent à la fois.

ENTRE AMIS
• Duel : envoie un code à un ami et répondez aux mêmes questions en même temps.
• Salon : jouez quelques manches en groupe et voyez qui mène le salon.

UN NOUVEAU DÉFI CHAQUE JOUR
Les mêmes 10 questions pour tout le monde, un essai par jour. Vois ta place au classement du jour, garde ta série et partage ton résultat en carrés de couleur.

UNE CARTE QUI ENSEIGNE
En cas d'erreur, le lieu touché est nommé, et la carte zoome si le bon lieu est petit. Après chaque partie, le détail question par question et les lieux que tu rates le plus.

• Huit langues : français, anglais, turc, allemand, italien, espagnol, portugais et japonais
• Portrait ou paysage sur iPhone et iPad ; sur téléphone, la carte est deux fois plus grande en paysage
• Connexion avec Apple, avec Google ou en invité ; Jouer et Entraînement sans compte
• Sans publicité, sans pistage""",
    },
    "it": {
        "ad": "Map Hunter: Quiz di geografia",
        "alt": "Province, paesi e bandiere",
        "tanitim": "Novità della 2.0: nove paesi e otto lingue. Trova le province italiane e le loro sigle, gli stati americani e ogni paese del mondo. Quanto conosci la mappa?",
        "anahtar": "mappa,sigle,capitali,mondo,italia,regioni,europa,cultura,generale,gioco,scuola,atlas,imparare",
        "aciklama": """Quanto velocemente trovi una provincia, un paese, una bandiera o una capitale sulla mappa? Map Hunter è un gioco di mappe con nove paesi e il mondo intero, da giocare da solo o con gli amici.

NOVE PAESI E IL MONDO
• Italia: 110 province e le loro sigle
• Stati Uniti, Turchia, Germania, Francia, Spagna, Messico, Giappone e Brasile, ognuno con la sua mappa, i suoi stati o province e, dove esistono, le sigle e i capoluoghi
• Mondo: 179 paesi, le loro bandiere e capitali

QUATTRO MODI DI GIOCARE
• Tocca: appare un nome, trovalo sulla mappa
• Opzioni: un luogo è segnato, scegli il suo nome tra quattro
• Confinanti: trova il luogo che confina con quello segnato
• Completa: metti ogni pezzo della mappa al suo posto in base al nome

DA SOLO
• Gioca: 10 domande in 120 secondi. Senza registrazione; se accedi, le tue partite si sommano nel profilo e nei badge.
• Allenamento: senza tempo, tutte le domande che vuoi. Studia un continente alla volta.

CON GLI AMICI
• Duello: manda un codice a un amico e rispondete alle stesse domande nello stesso momento.
• Stanza: giocate qualche turno in gruppo e guardate chi è in testa.

UNA NUOVA SFIDA OGNI GIORNO
Le stesse 10 domande per tutti, un tentativo al giorno. Guarda la tua posizione nella classifica del giorno, mantieni la serie e condividi il risultato con quadratini colorati.

UNA MAPPA CHE INSEGNA
Se sbagli, il luogo toccato viene nominato e la mappa si avvicina se il luogo giusto è piccolo. Alla fine di ogni partita, il riepilogo domanda per domanda e i luoghi che sbagli di più.

• Otto lingue: italiano, inglese, turco, tedesco, francese, spagnolo, portoghese e giapponese
• Verticale o orizzontale su iPhone e iPad; sul telefono in orizzontale la mappa è grande il doppio
• Accesso con Apple, con Google o come ospite; Gioca e Allenamento senza account
• Niente pubblicità, nessun tracciamento""",
    },
    "es": {
        "ad": "Map Hunter: Quiz de geografía",
        "alt": "Provincias, países y banderas",
        "tanitim": "Novedad en la 2.0: nueve países y ocho idiomas. Encuentra las provincias de España, los estados de EE. UU. y de México y todos los países del mundo.",
        "anahtar": "mapa,capitales,mundo,españa,comunidades,europa,cultura,general,juego,trivia,escuela,atlas,aprender",
        "aciklama": """¿Qué tan rápido encuentras una provincia, un país, una bandera o una capital en el mapa? Map Hunter es un juego de mapas con nueve países y el mundo entero, para jugar solo o con amigos.

NUEVE PAÍSES Y EL MUNDO
• España: 50 provincias
• Estados Unidos, Turquía, Alemania, Francia, Italia, México, Japón y Brasil, cada uno con su mapa, sus estados o provincias y, donde existen, sus códigos y capitales
• Mundo: 179 países, sus banderas y capitales

CUATRO FORMAS DE JUGAR
• Tocar: aparece un nombre, encuéntralo en el mapa
• Opciones: un lugar está marcado, elige su nombre entre cuatro
• Vecinos: encuentra el lugar que limita con el marcado
• Completar: coloca cada pieza del mapa en su sitio por su nombre

SOLO
• Jugar: 10 preguntas en 120 segundos. Sin registro; si inicias sesión, tus partidas se suman a tu perfil y tus insignias.
• Entrenamiento: sin tiempo, todas las preguntas que quieras. Estudia un continente cada vez.

CON AMIGOS
• Duelo: envía un código a un amigo y respondan las mismas preguntas al mismo tiempo.
• Sala: jueguen unas rondas en grupo y vean quién va primero en la sala.

UN NUEVO RETO CADA DÍA
Las mismas 10 preguntas para todos, un intento al día. Mira tu puesto en la clasificación del día, mantén tu racha y comparte tu resultado con cuadros de colores.

UN MAPA QUE ENSEÑA
Si fallas, se muestra el nombre del lugar que tocaste, y el mapa se acerca si el lugar correcto es pequeño. Al final de cada partida, el repaso pregunta por pregunta y los lugares que más fallas.

• Ocho idiomas: español, inglés, turco, alemán, francés, italiano, portugués y japonés
• En vertical u horizontal en iPhone y iPad; en el teléfono, en horizontal el mapa es el doble de grande
• Inicia sesión con Apple, con Google o como invitado; Jugar y Entrenamiento sin cuenta
• Sin anuncios, sin rastreo""",
    },
    "pt": {
        "ad": "Map Hunter: Quiz de geografia",
        "alt": "Estados, países e bandeiras",
        "tanitim": "Novidade na 2.0: nove países e oito idiomas. Ache os estados do Brasil, suas siglas e capitais, os estados dos EUA e todos os países do mundo.",
        "anahtar": "mapa,siglas,capitais,mundo,brasil,regiões,cultura,geral,jogo,escola,enem,atlas,aprender,educação",
        "aciklama": """Com que rapidez você acha um estado, um país, uma bandeira ou uma capital no mapa? Map Hunter é um jogo de mapas com nove países e o mundo inteiro, para jogar sozinho ou com amigos.

NOVE PAÍSES E O MUNDO
• Brasil: 27 estados, suas siglas e capitais
• Estados Unidos, Turquia, Alemanha, França, Itália, Espanha, México e Japão, cada um com seu mapa, seus estados ou províncias e, quando existem, seus códigos e capitais
• Mundo: 179 países, suas bandeiras e capitais

QUATRO JEITOS DE JOGAR
• Tocar: aparece um nome, ache-o no mapa
• Opções: um lugar é marcado, escolha o nome entre quatro
• Vizinhos: ache o lugar que faz fronteira com o marcado
• Completar: coloque cada peça do mapa no lugar pelo nome

SOZINHO
• Jogar: 10 perguntas em 120 segundos. Sem cadastro; entrando, suas partidas se somam no perfil e nas medalhas.
• Treino: sem tempo, quantas perguntas quiser. Estude um continente de cada vez.

COM AMIGOS
• Duelo: mande um código para um amigo e respondam às mesmas perguntas ao mesmo tempo.
• Sala: joguem algumas rodadas em grupo e vejam quem lidera a sala.

UM NOVO DESAFIO TODO DIA
As mesmas 10 perguntas para todos, uma tentativa por dia. Veja sua posição no ranking do dia, mantenha sua sequência e compartilhe o resultado em quadradinhos coloridos.

UM MAPA QUE ENSINA
Quando você erra, o lugar tocado aparece com o nome, e o mapa se aproxima se o lugar certo for pequeno. No fim de cada partida, a revisão pergunta por pergunta e os lugares que você mais erra.

• Oito idiomas: português, inglês, turco, alemão, francês, italiano, espanhol e japonês
• Na vertical ou na horizontal no iPhone e no iPad; no celular, na horizontal o mapa fica duas vezes maior
• Entre com a Apple, com o Google ou como convidado; Jogar e Treino sem conta
• Sem anúncios, sem rastreamento""",
    },
    "ja": {
        "ad": "Map Hunter: 地図クイズ",
        "alt": "都道府県・世界の国・国旗を当てよう",
        "tanitim": "2.0で9か国・8言語に対応。47都道府県と県庁所在地、アメリカの州、世界179か国の国旗と首都まで。あなたはどこまで地図を知っている?",
        "anahtar": "地理,都道府県,県庁所在地,国旗,首都,世界地図,日本地図,社会,勉強,ゲーム,受験,県,アトラス",
        "aciklama": """都道府県、国、国旗、首都を地図の上でどれだけ速く見つけられますか? Map Hunter は9か国と世界全体の地図で遊べる地図クイズです。ひとりでも、友だちとも楽しめます。

9か国と世界
• 日本:47都道府県と県庁所在地
• アメリカ、トルコ、ドイツ、フランス、イタリア、スペイン、メキシコ、ブラジル:それぞれの地図と州・県、あればコードや州都も
• 世界:179か国、その国旗と首都

4つの遊び方
• タップ:名前が出たら地図で探す
• 4択:地図で示された場所の名前を4つから選ぶ
• となり:示された場所ととなり合う場所を探す
• 完成:地図のピースを名前どおりにはめていく

ひとりで
• プレイ:10問を120秒で。登録不要。サインインすればプロフィールとバッジに記録が残ります。
• 練習:時間制限なし、好きなだけ。大陸ごとに覚えられます。

友だちと
• 対戦:友だちにコードを送り、同じ問題に同時に答えます。
• ルーム:グループで何ラウンドか遊び、誰がトップか競います。

毎日のチャレンジ
毎日全員に同じ10問、1日1回。今日のランキングで順位を確認し、連続記録を伸ばし、結果をカラーの四角でシェアできます。

学べる地図
間違えると、タップした場所の名前が表示され、正解の場所が小さければ地図が拡大されます。各ラウンドのあとに1問ずつの振り返りと、よく間違える場所を確認できます。

• 8言語:日本語、英語、トルコ語、ドイツ語、フランス語、イタリア語、スペイン語、ポルトガル語
• iPhoneとiPadで縦向き・横向きに対応。スマートフォンを横にすると地図が2倍に
• Appleでサインイン、Googleでサインイン、ゲストで参加。プレイと練習はアカウント不要
• 広告なし、トラッキングなし""",
    },
}

# Meksika sayfası İspanyolca sayfanın Meksika'ya göre çevrilmişi: ülke satırı başta, alt başlık eyaletler.
SAYFA["mx"] = {
    **SAYFA["es"],
    "alt": "Estados, países y banderas",
    "tanitim": "Novedad en la 2.0: nueve países y ocho idiomas. Encuentra los 32 estados de México y sus capitales, los estados de EE. UU. y todos los países del mundo.",
    "anahtar": "mapa,capitales,mundo,méxico,provincias,américa,cultura,general,juego,trivia,escuela,atlas,aprender",
    "aciklama": SAYFA["es"]["aciklama"]
    .replace("una provincia, un país", "un estado, un país")
    .replace(
        "• España: 50 provincias\n• Estados Unidos, Turquía, Alemania, Francia, Italia, México, Japón y Brasil",
        "• México: 32 estados y sus capitales\n• Estados Unidos, Turquía, Alemania, Francia, Italia, España, Japón y Brasil",
    ),
}


if __name__ == "__main__":
    asan = 0
    for takim, alanlar in SAYFA.items():
        for alan, sinir in SINIR.items():
            uzunluk = len(alanlar[alan])
            isaret = "  <-- SINIRI AŞIYOR" if uzunluk > sinir else ""
            asan += bool(isaret)
            if alan != "aciklama" or isaret:
                print(f"{takim:3} {alan:9} {uzunluk:4}/{sinir}{isaret}")
        if " " in alanlar["anahtar"]:
            print(f"{takim:3} anahtar kelimelerde boşluk var")
            asan += 1
    raise SystemExit(1 if asan else 0)
