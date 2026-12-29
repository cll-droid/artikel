(function (WK) {
  /**
   * Offline grammar & conjugation data for the "Pratik" games tab:
   * 1. ESSENTIAL_CONJUGATIONS: High-frequency A1-B1 verbs with full Präsens person forms
   *    (ich, du, er/sie/es, wir, ihr, sie/Sie), Präteritum, Perfekt, and Turkish meaning.
   * 2. GRAMMAR_QUESTIONS: Curated A1-B1 Preposition (Kasus / Wechselpräposition),
   *    Conjunction (meaning & nuance), and Word-Order (Satzbau) questions.
   */

  // Format: [infinitiv, tr, cefr, {ich, du, er, wir, ihr, sie}, prateritum, perfekt, tip]
  const ESSENTIAL_CONJUGATIONS = [
    ['sein', 'olmak', 'A1', { ich: 'bin', du: 'bist', er: 'ist', wir: 'sind', ihr: 'seid', sie: 'sind' }, 'war', 'ist gewesen', 'En düzensiz temel fiil; Perfekt kendi yardımcı fiili olan "sein" ile kurulur.'],
    ['haben', 'sahip olmak', 'A1', { ich: 'habe', du: 'hast', er: 'hat', wir: 'haben', ihr: 'habt', sie: 'haben' }, 'hatte', 'hat gehabt', 'du/er formlarında "b" düşer: hast, hat.'],
    ['werden', 'olmak, -ecek (gelecek/edilgen)', 'A2', { ich: 'werde', du: 'wirst', er: 'wird', wir: 'werden', ihr: 'werdet', sie: 'werden' }, 'wurde', 'ist geworden', 'du wirst / er wird düzensizdir; durum değişimi olduğu için "sein" ile kurulur.'],
    ['können', '-ebilmek (yetenek/olasılık)', 'A1', { ich: 'kann', du: 'kannst', er: 'kann', wir: 'können', ihr: 'könnt', sie: 'können' }, 'konnte', 'hat gekonnt', 'Modal fiil: ich ve er/sie/es aynıdır (kann), ek almaz.'],
    ['müssen', '-meli, zorunda olmak', 'A1', { ich: 'muss', du: 'musst', er: 'muss', wir: 'müssen', ihr: 'müsst', sie: 'müssen' }, 'musste', 'hat gemusst', 'Modal fiil: tekilde ü → u olur (ich/er muss).'],
    ['dürfen', 'izinli olmak, -ebilmek', 'A1', { ich: 'darf', du: 'darfst', er: 'darf', wir: 'dürfen', ihr: 'dürft', sie: 'dürfen' }, 'durfte', 'hat gedurft', 'Modal fiil: tekilde ü → a olur (ich/er darf).'],
    ['wollen', 'istemek', 'A1', { ich: 'will', du: 'willst', er: 'will', wir: 'wollen', ihr: 'wollt', sie: 'wollen' }, 'wollte', 'hat gewollt', 'Modal fiil: tekilde o → i olur (ich/er will).'],
    ['sollen', '-meli (tavsiye/görev)', 'A1', { ich: 'soll', du: 'sollst', er: 'soll', wir: 'sollen', ihr: 'sollt', sie: 'sollen' }, 'sollte', 'hat gesollt', 'Modal fiil: kök değişmez ama ich ve er ek almaz (soll).'],
    ['mögen', 'sevmek, hoşlanmak', 'A1', { ich: 'mag', du: 'magst', er: 'mag', wir: 'mögen', ihr: 'mögt', sie: 'mögen' }, 'mochte', 'hat gemocht', 'Modal fiil: tekilde ö → a olur (ich/er mag).'],
    ['wissen', 'bilmek (bir bilgiyi)', 'A2', { ich: 'weiß', du: 'weißt', er: 'weiß', wir: 'wissen', ihr: 'wisst', sie: 'wissen' }, 'wusste', 'hat gewusst', 'Tekilde modal fiil gibi çekilir: ich/er weiß.'],
    ['fahren', 'gitmek (araçla), sürmek', 'A1', { ich: 'fahre', du: 'fährst', er: 'fährt', wir: 'fahren', ihr: 'fahrt', sie: 'fahren' }, 'fuhr', 'ist gefahren', 'du/er formlarında a → ä değişir; hareket fiili olduğu için "sein" alır.'],
    ['sprechen', 'konuşmak', 'A1', { ich: 'spreche', du: 'sprichst', er: 'spricht', wir: 'sprechen', ihr: 'sprecht', sie: 'sprechen' }, 'sprach', 'hat gesprochen', 'du/er formlarında e → i değişir (sprichst, spricht).'],
    ['nehmen', 'almak', 'A1', { ich: 'nehme', du: 'nimmst', er: 'nimmt', wir: 'nehmen', ihr: 'nehmt', sie: 'nehmen' }, 'nahm', 'hat genommen', 'du/er formlarında e → i olur ve "h" gider, çift "m" gelir (nimmst, nimmt).'],
    ['geben', 'vermek', 'A1', { ich: 'gebe', du: 'gibst', er: 'gibt', wir: 'geben', ihr: 'gebt', sie: 'geben' }, 'gab', 'hat gegeben', 'du/er formlarında e → i değişir (gibst, gibt).'],
    ['essen', 'yemek yemek', 'A1', { ich: 'esse', du: 'isst', er: 'isst', wir: 'essen', ihr: 'esst', sie: 'essen' }, 'aß', 'hat gegessen', 'du ve er/sie/es aynıdır: isst. Partizip II: gegessen.'],
    ['lesen', 'okumak', 'A1', { ich: 'lese', du: 'liest', er: 'liest', wir: 'lesen', ihr: 'lest', sie: 'lesen' }, 'las', 'hat gelesen', 'du ve er/sie/es aynıdır (e → ie): liest.'],
    ['sehen', 'görmek', 'A1', { ich: 'sehe', du: 'siehst', er: 'sieht', wir: 'sehen', ihr: 'seht', sie: 'sehen' }, 'sah', 'hat gesehen', 'du/er formlarında e → ie değişir (siehst, sieht).'],
    ['schlafen', 'uyumak', 'A1', { ich: 'schlafe', du: 'schläfst', er: 'schläft', wir: 'schlafen', ihr: 'schlaft', sie: 'schlafen' }, 'schlief', 'hat geschlafen', 'du/er formlarında a → ä değişir (schläfst, schläft).'],
    ['laufen', 'koşmak, yürümek', 'A1', { ich: 'laufe', du: 'läufst', er: 'läuft', wir: 'laufen', ihr: 'lauft', sie: 'laufen' }, 'lief', 'ist gelaufen', 'du/er formlarında au → äu olur; hareket fiili olduğu için "sein" alır.'],
    ['helfen', 'yardım etmek (+ Dativ)', 'A1', { ich: 'helfe', du: 'hilfst', er: 'hilft', wir: 'helfen', ihr: 'helft', sie: 'helfen' }, 'half', 'hat geholfen', 'du/er formlarında e → i olur (hilfst, hilft). Daima Dativ alır.'],
    ['treffen', 'buluşmak, rastlamak', 'A1', { ich: 'treffe', du: 'triffst', er: 'trifft', wir: 'treffen', ihr: 'trefft', sie: 'treffen' }, 'traf', 'hat getroffen', 'du/er formlarında e → i değişir (triffst, trifft).'],
    ['tragen', 'taşımak, giymek', 'A2', { ich: 'trage', du: 'trägst', er: 'trägt', wir: 'tragen', ihr: 'tragt', sie: 'tragen' }, 'trug', 'hat getragen', 'du/er formlarında a → ä değişir (trägst, trägt).'],
    ['waschen', 'yıkamak', 'A2', { ich: 'wasche', du: 'wäschst', er: 'wäscht', wir: 'waschen', ihr: 'wascht', sie: 'waschen' }, 'wusch', 'hat gewaschen', 'du/er formlarında a → ä değişir (wäschst, wäscht).'],
    ['lassen', 'bırakmak, yaptırmak', 'A2', { ich: 'lasse', du: 'lässt', er: 'lässt', wir: 'lassen', ihr: 'lasst', sie: 'lassen' }, 'ließ', 'hat gelassen', 'du ve er/sie/es aynıdır: lässt.'],
    ['halten', 'tutmak, durmak', 'A2', { ich: 'halte', du: 'hältst', er: 'hält', wir: 'halten', ihr: 'haltet', sie: 'halten' }, 'hielt', 'hat gehalten', 'er/sie/es formunda ekstra -t gelmez: hält.'],
    ['fallen', 'düşmek', 'A2', { ich: 'falle', du: 'fällst', er: 'fällt', wir: 'fallen', ihr: 'fallt', sie: 'fallen' }, 'fiel', 'ist gefallen', 'a → ä değişimi + durum/yer değişimi olduğu için "sein" alır.'],
    ['vergessen', 'unutmak', 'A2', { ich: 'vergesse', du: 'vergisst', er: 'vergisst', wir: 'vergessen', ihr: 'vergesst', sie: 'vergessen' }, 'vergaß', 'hat vergessen', 'Ayrılmaz ön ek (ver-) olduğu için Partizip II "ge-" almaz: vergessen.'],
    ['empfehlen', 'tavsiye etmek', 'B1', { ich: 'empfehle', du: 'empfiehlst', er: 'empfiehlt', wir: 'empfehlen', ihr: 'empfehlt', sie: 'empfehlen' }, 'empfahl', 'hat empfohlen', 'du/er: e → ie (empfiehlst, empfiehlt). Ayrılmaz ön ek: empfohlen.'],
    ['geschehen', 'olmak, meydana gelmek', 'B1', { ich: 'geschehe', du: 'geschiehst', er: 'geschieht', wir: 'geschehen', ihr: 'gescheht', sie: 'geschehen' }, 'geschah', 'ist geschehen', 'Genellikle 3. tekil kullanılır: es geschieht / es ist geschehen.'],
    ['anfangen', 'başlamak', 'A1', { ich: 'fange an', du: 'fängst an', er: 'fängt an', wir: 'fangen an', ihr: 'fangt an', sie: 'fangen an' }, 'fing an', 'hat angefangen', 'Ayrılabilen fiil (an-): düz cümlede "an" sona gider, du/er: fängst/fängt an.'],
    ['aufstehen', 'kalkmak (yataktan/ayağa)', 'A1', { ich: 'stehe auf', du: 'stehst auf', er: 'steht auf', wir: 'stehen auf', ihr: 'steht auf', sie: 'stehen auf' }, 'stand auf', 'ist aufgestanden', 'Ayrılabilen fiil + durum değişimi: "ist aufgestanden".'],
    ['einladen', 'davet etmek', 'A1', { ich: 'lade ein', du: 'lädst ein', er: 'lädt ein', wir: 'laden ein', ihr: 'ladet ein', sie: 'laden ein' }, 'lud ein', 'hat eingeladen', 'Ayrılabilen fiil + a → ä değişimi: du lädst ein, er lädt ein.'],
    ['mitnehmen', 'yanına almak', 'A1', { ich: 'nehme mit', du: 'nimmst mit', er: 'nimmt mit', wir: 'nehmen mit', ihr: 'nehmt mit', sie: 'nehmen mit' }, 'nahm mit', 'hat mitgenommen', 'Ayrılabilen fiil: nehmen gibi çekilir, "mit" sona gider.'],
    ['fernsehen', 'televizyon izlemek', 'A1', { ich: 'sehe fern', du: 'siehst fern', er: 'sieht fern', wir: 'sehen fern', ihr: 'seht fern', sie: 'sehen fern' }, 'sah fern', 'hat ferngesehen', 'Ayrılabilen fiil: sehen gibi çekilir (siehst/sieht fern).'],
    ['aussehen', 'görünmek (dış görünüş)', 'A2', { ich: 'sehe aus', du: 'siehst aus', er: 'sieht aus', wir: 'sehen aus', ihr: 'seht aus', sie: 'sehen aus' }, 'sah aus', 'hat ausgesehen', 'Ayrılabilen fiil: Du siehst gut aus!'],
    ['vorschlagen', 'önermek, teklif etmek', 'B1', { ich: 'schlage vor', du: 'schlägst vor', er: 'schlägt vor', wir: 'schlagen vor', ihr: 'schlagt vor', sie: 'schlagen vor' }, 'schlug vor', 'hat vorgeschlagen', 'Ayrılabilen fiil + a → ä: er schlägt vor, hat vorgeschlagen.'],
    ['sich treffen', 'buluşmak', 'A2', { ich: 'treffe mich', du: 'triffst dich', er: 'trifft sich', wir: 'treffen uns', ihr: 'trefft euch', sie: 'treffen sich' }, 'traf sich', 'hat sich getroffen', 'Dönüşlü fiil: özneye göre mich/dich/sich/uns/euch alır.'],
    ['sich waschen', 'yıkanmak', 'A2', { ich: 'wasche mich', du: 'wäschst dich', er: 'wäscht sich', wir: 'waschen uns', ihr: 'wascht euch', sie: 'waschen sich' }, 'wusch sich', 'hat sich gewaschen', 'Dönüşlü fiil + a → ä değişimi.']
  ];

  /**
   * GRAMMAR_QUESTIONS
   * category:
   *   - 'prep'      : Edatlar (doğru edat / artikel / kasus seçimi)
   *   - 'conj'      : Bağlaçlar (anlam ve doğru bağlaç seçimi)
   *   - 'wordorder' : Kelime sırası (Hauptsatz Pos. 0 vs Inversion vs Nebensatz Verb am Ende)
   */
  const GRAMMAR_QUESTIONS = [
    // ==================== EDATLAR (PREPOSITIONS: AKK / DAT / WECHSEL / GEN) ====================
    {
      id: 'p1', category: 'prep', cefr: 'A1', tag: 'Dativ Edatı',
      prompt: 'Ich fahre jeden Morgen ___ dem Bus zur Arbeit.',
      tr: 'Her sabah işe otobüsle gidiyorum.',
      options: ['mit', 'für', 'ohne', 'gegen'],
      answer: 'mit',
      speak: 'Ich fahre jeden Morgen mit dem Bus zur Arbeit.',
      rule: '"mit" (ile) daima Dativ alır (der Bus → dem Bus).'
    },
    {
      id: 'p2', category: 'prep', cefr: 'A1', tag: 'Akkusativ Edatı',
      prompt: 'Dieses Geschenk ist ___ meinen Bruder.',
      tr: 'Bu hediye erkek kardeşim için.',
      options: ['für', 'mit', 'bei', 'von'],
      answer: 'für',
      speak: 'Dieses Geschenk ist für meinen Bruder.',
      rule: '"für" (için) her zaman Akkusativ ister (mein Bruder → meinen Bruder).'
    },
    {
      id: 'p3', category: 'prep', cefr: 'A1', tag: 'Akkusativ Edatı',
      prompt: 'Ich trinke meinen Kaffee immer ___ Zucker.',
      tr: 'Kahvemi her zaman şekersiz içerim.',
      options: ['ohne', 'aus', 'nach', 'seit'],
      answer: 'ohne',
      speak: 'Ich trinke meinen Kaffee immer ohne Zucker.',
      rule: '"ohne" (-sız/-siz) daima Akkusativ alır.'
    },
    {
      id: 'p4', category: 'prep', cefr: 'A1', tag: 'Dativ Edatı',
      prompt: 'Wir wohnen ___ drei Jahren in Berlin.',
      tr: 'Üç yıldır Berlin\'de yaşıyoruz.',
      options: ['seit', 'für', 'durch', 'um'],
      answer: 'seit',
      speak: 'Wir wohnen seit drei Jahren in Berlin.',
      rule: '"seit" (-den beri) her zaman Dativ ister (drei Jahre → drei Jahren).'
    },
    {
      id: 'p5', category: 'prep', cefr: 'A1', tag: 'Dativ Edatı',
      prompt: '___ dem Unterricht gehen wir zusammen essen.',
      tr: 'Dersten sonra birlikte yemek yemeye gidiyoruz.',
      options: ['Nach', 'Für', 'Gegen', 'Um'],
      answer: 'Nach',
      speak: 'Nach dem Unterricht gehen wir zusammen essen.',
      rule: '"nach" (-den sonra) daima Dativ alır (der Unterricht → dem Unterricht).'
    },
    {
      id: 'p6', category: 'prep', cefr: 'A1', tag: 'Dativ Edatı',
      prompt: 'Am Wochenende bleibe ich oft ___ meinen Eltern.',
      tr: 'Hafta sonu sık sık anne babamın yanında kalıyorum.',
      options: ['bei', 'zu', 'durch', 'ohne'],
      answer: 'bei',
      speak: 'Am Wochenende bleibe ich oft bei meinen Eltern.',
      rule: '"bei" (yanında/evinde) her zaman Dativ alır (meine Eltern → meinen Eltern).'
    },
    {
      id: 'p7', category: 'prep', cefr: 'A1', tag: 'Dativ Edatı',
      prompt: 'Meine Kollegin kommt ___ der Türkei.',
      tr: 'İş arkadaşım Türkiye\'den geliyor.',
      options: ['aus', 'nach', 'für', 'gegen'],
      answer: 'aus',
      speak: 'Meine Kollegin kommt aus der Türkei.',
      rule: '"aus" (-den/-dan, köken/içinden çıkış) daima Dativ alır (die Türkei → der Türkei).'
    },
    {
      id: 'p8', category: 'prep', cefr: 'A1', tag: 'Akkusativ Edatı',
      prompt: 'Der Kurs beginnt pünktlich ___ 9 Uhr.',
      tr: 'Kurs tam saat 9\'da başlıyor.',
      options: ['um', 'am', 'im', 'bei'],
      answer: 'um',
      speak: 'Der Kurs beginnt pünktlich um 9 Uhr.',
      rule: 'Saatlerden önce daima "um" kullanılır (um 9 Uhr). Günlerde "am", aylarda "im" gelir.'
    },
    {
      id: 'p9', category: 'prep', cefr: 'A1', tag: 'Kasus Kuralı',
      prompt: '"durch, für, gegen, ohne, um" edatları hangi hâli ister?',
      tr: 'Bu 5 temel edat her zaman aynı Kasus ile kullanılır.',
      options: ['Akkusativ', 'Dativ', 'Genitiv', 'Nominativ'],
      answer: 'Akkusativ',
      speak: 'durch, für, gegen, ohne, um',
      rule: 'Akılda tutma formülü: F-U-D-G-O (für, um, durch, gegen, ohne) → her zaman Akkusativ!'
    },
    {
      id: 'p10', category: 'prep', cefr: 'A1', tag: 'Kasus Kuralı',
      prompt: '"aus, bei, mit, nach, seit, von, zu" edatları hangi hâli ister?',
      tr: 'Bu 7 temel edat her zaman aynı Kasus ile kullanılır.',
      options: ['Dativ', 'Akkusativ', 'Genitiv', 'Nominativ'],
      answer: 'Dativ',
      speak: 'aus, bei, mit, nach, seit, von, zu',
      rule: 'Klasik tekerleme: "Aus, bei, mit, nach, seit, von, zu — führen immer Dativ zu!"'
    },
    {
      id: 'p11', category: 'prep', cefr: 'A2', tag: 'Wechsel (Wo? → Dat)',
      prompt: 'Das Buch liegt auf ___ Tisch. (Wo? — Nerede?)',
      tr: 'Kitap masanın üzerinde duruyor.',
      options: ['dem', 'den', 'der', 'das'],
      answer: 'dem',
      speak: 'Das Buch liegt auf dem Tisch.',
      rule: '"liegen" hareketsiz konum bildirir (Wo? = Nerede?). Wechselpräposition + Wo? → Dativ (der Tisch → dem Tisch).'
    },
    {
      id: 'p12', category: 'prep', cefr: 'A2', tag: 'Wechsel (Wohin? → Akk)',
      prompt: 'Ich lege das Buch auf ___ Tisch. (Wohin? — Nereye?)',
      tr: 'Kitabı masanın üzerine koyuyorum.',
      options: ['den', 'dem', 'der', 'des'],
      answer: 'den',
      speak: 'Ich lege das Buch auf den Tisch.',
      rule: '"legen" yön/hareket bildirir (Wohin? = Nereye?). Wechselpräposition + Wohin? → Akkusativ (der Tisch → den Tisch).'
    },
    {
      id: 'p13', category: 'prep', cefr: 'A2', tag: 'Wechsel (Wo? → Dat)',
      prompt: 'Das Bild hängt an ___ Wand. (Wo?)',
      tr: 'Tablo duvarda asılı duruyor.',
      options: ['der', 'die', 'dem', 'den'],
      answer: 'der',
      speak: 'Das Bild hängt an der Wand.',
      rule: 'Konum (Wo?) → Dativ. "die Wand" Dativ hâlde "der Wand" olur.'
    },
    {
      id: 'p14', category: 'prep', cefr: 'A2', tag: 'Wechsel (Wohin? → Akk)',
      prompt: 'Er hängt das Bild an ___ Wand. (Wohin?)',
      tr: 'O, tabloyu duvara asıyor.',
      options: ['die', 'der', 'dem', 'den'],
      answer: 'die',
      speak: 'Er hängt das Bild an die Wand.',
      rule: 'Yön/hareket (Wohin?) → Akkusativ. "die Wand" Akkusativ hâlde "die Wand" kalır.'
    },
    {
      id: 'p15', category: 'prep', cefr: 'A2', tag: 'Wechsel (Wohin? → Akk)',
      prompt: 'Heute Abend gehen wir in ___ Kino. (Wohin?)',
      tr: 'Bu akşam sinemaya gidiyoruz.',
      options: ['das', 'dem', 'den', 'der'],
      answer: 'das',
      speak: 'Heute Abend gehen wir ins Kino.',
      rule: 'Wohin? → Akkusativ. "das Kino" Akkusativ\'de "das Kino" olur (kısa biçim: ins Kino).'
    },
    {
      id: 'p16', category: 'prep', cefr: 'A2', tag: 'Wechsel (Wo? → Dat)',
      prompt: 'Die Kinder spielen in ___ Garten. (Wo?)',
      tr: 'Çocuklar bahçede oynuyorlar.',
      options: ['dem', 'den', 'das', 'der'],
      answer: 'dem',
      speak: 'Die Kinder spielen im Garten.',
      rule: 'Wo? (konum) → Dativ. "der Garten" Dativ\'de "dem Garten" olur (kısa biçim: im Garten).'
    },
    {
      id: 'p17', category: 'prep', cefr: 'A2', tag: 'Wechsel (Wo? → Dat)',
      prompt: 'Die Apotheke ist neben ___ Bahnhof. (Wo?)',
      tr: 'Eczane tren istasyonunun yanında.',
      options: ['dem', 'den', 'des', 'der'],
      answer: 'dem',
      speak: 'Die Apotheke ist neben dem Bahnhof.',
      rule: '"neben" Wechselpräposition\'dur. Sabit yer (Wo?) → Dativ (der Bahnhof → dem Bahnhof).'
    },
    {
      id: 'p18', category: 'prep', cefr: 'A2', tag: 'Wechsel (Wohin? → Akk)',
      prompt: 'Stell die Schuhe bitte unter ___ Bett! (Wohin?)',
      tr: 'Ayakkabıları lütfen yatağın altına koy!',
      options: ['das', 'dem', 'den', 'der'],
      answer: 'das',
      speak: 'Stell die Schuhe bitte unter das Bett!',
      rule: '"stellen" (koymak) hareket/yön bildirir (Wohin?) → Akkusativ (das Bett → das Bett).'
    },
    {
      id: 'p19', category: 'prep', cefr: 'A2', tag: 'Akkusativ Edatı',
      prompt: 'Wir spazieren gemütlich ___ den Park.',
      tr: 'Parkın içinden rahatça yürüyüş yapıyoruz.',
      options: ['durch', 'aus', 'bei', 'mit'],
      answer: 'durch',
      speak: 'Wir spazieren gemütlich durch den Park.',
      rule: '"durch" (içinden, boyunca) her zaman Akkusativ alır (der Park → den Park).'
    },
    {
      id: 'p20', category: 'prep', cefr: 'A2', tag: 'Akkusativ Edatı',
      prompt: 'Ich bin ___ diesen Vorschlag.',
      tr: 'Bu öneriye karşıyım.',
      options: ['gegen', 'seit', 'nach', 'zu'],
      answer: 'gegen',
      speak: 'Ich bin gegen diesen Vorschlag.',
      rule: '"gegen" (-e karşı) daima Akkusativ ister (dieser Vorschlag → diesen Vorschlag).'
    },
    {
      id: 'p21', category: 'prep', cefr: 'B1', tag: 'Genitiv Edatı',
      prompt: '___ des schlechten Wetters bleiben wir zu Hause.',
      tr: 'Kötü hava yüzünden evde kalıyoruz.',
      options: ['Wegen', 'Trotz', 'Während', 'Ohne'],
      answer: 'Wegen',
      speak: 'Wegen des schlechten Wetters bleiben wir zu Hause.',
      rule: '"wegen" (yüzünden, -den dolayı) sebep bildirir ve standart Almancada Genitiv alır (des schlechten Wetters).'
    },
    {
      id: 'p22', category: 'prep', cefr: 'B1', tag: 'Genitiv Edatı',
      prompt: '___ des Regens sind wir spazieren gegangen.',
      tr: 'Yağmura rağmen yürüyüşe çıktık.',
      options: ['Trotz', 'Wegen', 'Statt', 'Durch'],
      answer: 'Trotz',
      speak: 'Trotz des Regens sind wir spazieren gegangen.',
      rule: '"trotz" (-e rağmen) zıtlık bildirir ve Genitiv ister (der Regen → des Regens).'
    },
    {
      id: 'p23', category: 'prep', cefr: 'B1', tag: 'Genitiv Edatı',
      prompt: '___ der Prüfung darf man kein Handy benutzen.',
      tr: 'Sınav sırasında cep telefonu kullanmak yasaktır.',
      options: ['Während', 'Wegen', 'Trotz', 'Statt'],
      answer: 'Während',
      speak: 'Während der Prüfung darf man kein Handy benutzen.',
      rule: '"während" (sırasında, esnasında) zaman bildirir ve Genitiv alır (die Prüfung → der Prüfung).'
    },
    {
      id: 'p24', category: 'prep', cefr: 'B1', tag: 'Genitiv Edatı',
      prompt: '___ eines Autos kaufte er sich ein E-Bike.',
      tr: 'Bir araba yerine kendine elektrikli bisiklet aldı.',
      options: ['Statt', 'Trotz', 'Während', 'Wegen'],
      answer: 'Statt',
      speak: 'Statt eines Autos kaufte er sich ein E-Bike.',
      rule: '"statt / anstatt" (yerine) Genitiv alır (ein Auto → eines Autos).'
    },
    {
      id: 'p25', category: 'prep', cefr: 'B1', tag: 'Kasus Kuralı',
      prompt: '"wegen, trotz, während, statt" edatları standart Almancada hangi hâli ister?',
      tr: 'B1 sınavlarının en sık çıkan 4 edatı.',
      options: ['Genitiv', 'Akkusativ', 'Dativ', 'Nominativ'],
      answer: 'Genitiv',
      speak: 'wegen, trotz, während, statt',
      rule: 'Bu 4 B1 edatı (wegen, trotz, während, statt) standart Almancada Genitiv ile kullanılır.'
    },
    {
      id: 'p26', category: 'prep', cefr: 'B1', tag: 'Fiil + Edat (Rektion)',
      prompt: 'Ich warte schon seit 20 Minuten ___ den Bus.',
      tr: '20 dakikadır otobüsü bekliyorum.',
      options: ['auf', 'für', 'über', 'an'],
      answer: 'auf',
      speak: 'Ich warte schon seit 20 Minuten auf den Bus.',
      rule: 'Sabit kalıp: "warten auf + Akkusativ" (birini/bir şeyi beklemek).'
    },
    {
      id: 'p27', category: 'prep', cefr: 'B1', tag: 'Fiil + Edat (Rektion)',
      prompt: 'Er interessiert sich sehr ___ Geschichte.',
      tr: 'Tarihle çok ilgileniyor.',
      options: ['für', 'auf', 'mit', 'an'],
      answer: 'für',
      speak: 'Er interessiert sich sehr für Geschichte.',
      rule: 'Sabit kalıp: "sich interessieren für + Akkusativ" (-e ilgi duymak).'
    },
    {
      id: 'p28', category: 'prep', cefr: 'B1', tag: 'Fiil + Edat (Rektion)',
      prompt: 'Ich freue mich schon ___ den Urlaub! (gelecekteki şey)',
      tr: 'Tatil için şimdiden seviniyorum / dört gözle bekliyorum!',
      options: ['auf', 'über', 'für', 'an'],
      answer: 'auf',
      speak: 'Ich freue mich schon auf den Urlaub!',
      rule: '"sich freuen auf + Akk" gelecekteki bir şeye sevinmek; "sich freuen über + Akk" olmuş/mevcut bir şeye sevinmektir.'
    },
    {
      id: 'p29', category: 'prep', cefr: 'B1', tag: 'Fiil + Edat (Rektion)',
      prompt: 'Das hängt ganz ___ dem Wetter ab.',
      tr: 'Bu tamamen havaya bağlı.',
      options: ['von', 'auf', 'für', 'mit'],
      answer: 'von',
      speak: 'Das hängt ganz von dem Wetter ab.',
      rule: 'Sabit kalıp: "abhängen von + Dativ" (-e bağlı olmak).'
    },
    {
      id: 'p30', category: 'prep', cefr: 'B1', tag: 'Fiil + Edat (Rektion)',
      prompt: 'Ich muss immer ___ meinen ersten Schultag denken.',
      tr: 'Hep ilk okul günümü hatırlamak/düşünmek zorunda kalıyorum.',
      options: ['an', 'über', 'für', 'von'],
      answer: 'an',
      speak: 'Ich muss immer an meinen ersten Schultag denken.',
      rule: 'Sabit kalıp: "denken an + Akkusativ" (birini/bir şeyi düşünmek).'
    },

    // ==================== BAĞLAÇLAR (CONJUNCTIONS: ANLAM & NUANS) ====================
    {
      id: 'c1', category: 'conj', cefr: 'A1', tag: 'Sebep (Nebensatz)',
      prompt: 'Ich bleibe heute zu Hause, ___ ich krank bin.',
      tr: 'Bugün evde kalıyorum çünkü hastayım.',
      options: ['weil', 'obwohl', 'aber', 'oder'],
      answer: 'weil',
      speak: 'Ich bleibe heute zu Hause, weil ich krank bin.',
      rule: '"weil" (çünkü) sebep bildirir ve fiili yan cümlenin sonuna atar (..., weil ich krank bin).'
    },
    {
      id: 'c2', category: 'conj', cefr: 'A1', tag: 'Zıtlık (Pos. 0)',
      prompt: 'Das Hotel ist schön, ___ es ist sehr teuer.',
      tr: 'Otel güzel ama çok pahalı.',
      options: ['aber', 'weil', 'obwohl', 'dass'],
      answer: 'aber',
      speak: 'Das Hotel ist schön, aber es ist sehr teuer.',
      rule: '"aber" (ama/fakat) 0. konumdadır; arkasından normal düz cümle gelir (es ist...).'
    },
    {
      id: 'c3', category: 'conj', cefr: 'A2', tag: 'Sebep (Pos. 0)',
      prompt: 'Er kommt heute nicht, ___ er hat Fieber.',
      tr: 'Bugün gelmiyor çünkü ateşi var.',
      options: ['denn', 'weil', 'deshalb', 'obwohl'],
      answer: 'denn',
      speak: 'Er kommt heute nicht, denn er hat Fieber.',
      rule: 'Fiil 2. sırada kaldığı için ("er hat") "weil" olmaz; 0. konumda duran "denn" kullanılır!'
    },
    {
      id: 'c4', category: 'conj', cefr: 'A2', tag: 'Sonuç (Pos. 1)',
      prompt: 'Es regnet stark, ___ nehme ich einen Regenschirm mit.',
      tr: 'Şiddetli yağmur yağıyor, bu yüzden yanıma şemsiye alıyorum.',
      options: ['deshalb', 'weil', 'denn', 'obwohl'],
      answer: 'deshalb',
      speak: 'Es regnet stark, deshalb nehme ich einen Regenschirm mit.',
      rule: '"deshalb" (bu yüzden) 1. pozisyonu tutar ve hemen ardından fiil gelir (Inversion: deshalb nehme ich).'
    },
    {
      id: 'c5', category: 'conj', cefr: 'A2', tag: 'Zıtlık (Nebensatz)',
      prompt: 'Er geht spazieren, ___ es in Strömen regnet.',
      tr: 'Sağanak yağmur yağmasına rağmen yürüyüşe çıkıyor.',
      options: ['obwohl', 'weil', 'deshalb', 'damit'],
      answer: 'obwohl',
      speak: 'Er geht spazieren, obwohl es in Strömen regnet.',
      rule: '"obwohl" (-mesine rağmen) zıtlık bildirir ve fiili sona gönderir (... regnet).'
    },
    {
      id: 'c6', category: 'conj', cefr: 'A2', tag: 'Zıtlık (Pos. 1)',
      prompt: 'Sie war sehr müde, ___ hat sie weitergearbeitet.',
      tr: 'Çok yorgundu, yine de çalışmaya devam etti.',
      options: ['trotzdem', 'obwohl', 'weil', 'denn'],
      answer: 'trotzdem',
      speak: 'Sie war sehr müde, trotzdem hat sie weitergearbeitet.',
      rule: '"trotzdem" (yine de / buna rağmen) 1. pozisyondadır; hemen ardından fiil gelir (trotzdem hat sie...).'
    },
    {
      id: 'c7', category: 'conj', cefr: 'A2', tag: 'dass vs ob',
      prompt: 'Ich weiß nicht, ___ der Zug pünktlich ankommt.',
      tr: 'Trenin zamanında varıp varmayacağını bilmiyorum.',
      options: ['ob', 'dass', 'weil', 'als'],
      answer: 'ob',
      speak: 'Ich weiß nicht, ob der Zug pünktlich ankommt.',
      rule: 'Belirsizlik / Evet-Hayır sorusu ("-ip -mediği") için daima "ob" kullanılır, "dass" değil!'
    },
    {
      id: 'c8', category: 'conj', cefr: 'A2', tag: 'dass vs ob',
      prompt: 'Ich glaube, ___ wir morgen gutes Wetter haben.',
      tr: 'Yarın havanın güzel olacağına inanıyorum.',
      options: ['dass', 'ob', 'als', 'damit'],
      answer: 'dass',
      speak: 'Ich glaube, dass wir morgen gutes Wetter haben.',
      rule: 'Düşünce, bilgi veya ifade aktarırken ("-diğini / -eceğini") "dass" kullanılır.'
    },
    {
      id: 'c9', category: 'conj', cefr: 'A2', tag: 'wenn vs als',
      prompt: '___ ich ein Kind war, lebten wir auf dem Land.',
      tr: 'Çocukken köyde yaşıyorduk.',
      options: ['Als', 'Wenn', 'Wann', 'Ob'],
      answer: 'Als',
      speak: 'Als ich ein Kind war, lebten wir auf dem Land.',
      rule: 'Geçmişte TEK SEFERLİK bir dönem veya olay için her zaman "als" kullanılır!'
    },
    {
      id: 'c10', category: 'conj', cefr: 'A2', tag: 'wenn vs als',
      prompt: 'Immer ___ ich Zeit habe, lese ich ein Buch.',
      tr: 'Ne zaman vaktim olsa bir kitap okurum.',
      options: ['wenn', 'als', 'wann', 'ob'],
      answer: 'wenn',
      speak: 'Immer wenn ich Zeit habe, lese ich ein Buch.',
      rule: 'Şimdiki zaman, gelecek zaman veya tekrarlanan olaylarda ("immer") daima "wenn" kullanılır.'
    },
    {
      id: 'c11', category: 'conj', cefr: 'B1', tag: 'Amaç (damit)',
      prompt: 'Ich erkläre es langsam, ___ alle es gut verstehen.',
      tr: 'Herkes iyi anlasın diye yavaş anlatıyorum.',
      options: ['damit', 'weil', 'obwohl', 'bevor'],
      answer: 'damit',
      speak: 'Ich erkläre es langsam, damit alle es gut verstehen.',
      rule: 'İki cümlenin özneleri FARKLIYSA (ich ↔ alle) amaç bildirmek için "damit" (-sin diye) kullanılır.'
    },
    {
      id: 'c12', category: 'conj', cefr: 'B1', tag: 'Amaç (um...zu)',
      prompt: 'Ich lerne Deutsch, ___ in Deutschland ___ studieren.',
      tr: 'Almanya\'da üniversite okumak için Almanca öğreniyorum.',
      options: ['um ... zu', 'damit ... zu', 'weil ... zu', 'ohne ... dass'],
      answer: 'um ... zu',
      speak: 'Ich lerne Deutsch, um in Deutschland zu studieren.',
      rule: 'İki cümlenin öznesi AYNIYSA (ich = ich) amaç için "um ... zu + Infinitiv" en doğal yapıdır.'
    },
    {
      id: 'c13', category: 'conj', cefr: 'B1', tag: 'Zaman (bevor)',
      prompt: '___ du das Haus verlässt, mach bitte das Licht aus.',
      tr: 'Evden çıkmadan önce lütfen ışığı kapat.',
      options: ['Bevor', 'Nachdem', 'Seitdem', 'Während'],
      answer: 'Bevor',
      speak: 'Bevor du das Haus verlässt, mach bitte das Licht aus.',
      rule: '"bevor" (-meden önce) zaman yan cümlesi kurar; fiil yan cümle sonuna gider.'
    },
    {
      id: 'c14', category: 'conj', cefr: 'B1', tag: 'Zaman (nachdem)',
      prompt: '___ er gegessen hatte, trank er einen Espresso.',
      tr: 'Yemeğini yedikten sonra bir espresso içti.',
      options: ['Nachdem', 'Bevor', 'Während', 'Bis'],
      answer: 'Nachdem',
      speak: 'Nachdem er gegessen hatte, trank er einen Espresso.',
      rule: '"nachdem" (-dikten sonra) öncelik bildirir: yan cümle bir derece daha geçmiş zaman (Plusquamperfekt/Perfekt) alır.'
    },
    {
      id: 'c15', category: 'conj', cefr: 'B1', tag: 'Zaman (während)',
      prompt: '___ ich koche, höre ich gerne Podcasts.',
      tr: 'Yemek pişirirken podcast dinlemeyi severim.',
      options: ['Während', 'Nachdem', 'Bevor', 'Seitdem'],
      answer: 'Während',
      speak: 'Während ich koche, höre ich gerne Podcasts.',
      rule: '"während" (-iken) aynı anda gerçekleşen iki eylemi bağlar.'
    },
    {
      id: 'c16', category: 'conj', cefr: 'B1', tag: 'Zaman (seitdem)',
      prompt: '___ ich regelmäßig Sport mache, schlafe ich viel besser.',
      tr: 'Düzenli spor yaptığımdan beri çok daha iyi uyuyorum.',
      options: ['Seitdem', 'Bevor', 'Obwohl', 'Falls'],
      answer: 'Seitdem',
      speak: 'Seitdem ich regelmäßig Sport mache, schlafe ich viel besser.',
      rule: '"seitdem" (-diğinden beri) geçmişte başlayıp hâlâ süren durumları bağlar.'
    },
    {
      id: 'c17', category: 'conj', cefr: 'B1', tag: 'Zaman (sobald)',
      prompt: 'Ruf mich bitte an, ___ du am Flughafen ankommst.',
      tr: 'Havalimanına varır varmaz lütfen beni ara.',
      options: ['sobald', 'obwohl', 'seitdem', 'damit'],
      answer: 'sobald',
      speak: 'Ruf mich bitte an, sobald du am Flughafen ankommst.',
      rule: '"sobald" (-er -mez, olur olmaz) anında takip eden eylemi ifade eder.'
    },
    {
      id: 'c18', category: 'conj', cefr: 'B1', tag: 'Koşul (falls)',
      prompt: '___ es morgen regnet, verschieben wir das Picknick.',
      tr: 'Eğer yarın yağmur yağarsa pikniği erteleriz.',
      options: ['Falls', 'Als', 'Obwohl', 'Seitdem'],
      answer: 'Falls',
      speak: 'Falls es morgen regnet, verschieben wir das Picknick.',
      rule: '"falls" (eğer, olması hâlinde) güçlü bir olasılık/koşul bağlacıdır.'
    },
    {
      id: 'c19', category: 'conj', cefr: 'B1', tag: 'Çift Bağlaç',
      prompt: 'Sie spricht ___ Deutsch ___ Englisch fließend.',
      tr: 'Hem Almanca hem de İngilizceyi akıcı konuşuyor.',
      options: ['sowohl ... als auch', 'weder ... noch', 'entweder ... oder', 'je ... desto'],
      answer: 'sowohl ... als auch',
      speak: 'Sie spricht sowohl Deutsch als auch Englisch fließend.',
      rule: '"sowohl ... als auch" = hem ... hem de (ikisi birden).'
    },
    {
      id: 'c20', category: 'conj', cefr: 'B1', tag: 'Çift Bağlaç',
      prompt: 'Ich habe heute ___ Zeit ___ Lust auf eine Party.',
      tr: 'Bugün ne vaktim ne de partiye hevesim var.',
      options: ['weder ... noch', 'sowohl ... als auch', 'entweder ... oder', 'zwar ... aber'],
      answer: 'weder ... noch',
      speak: 'Ich habe heute weder Zeit noch Lust auf eine Party.',
      rule: '"weder ... noch" = ne ... ne de (ikisi de olumsuz; cümlede ekstra nicht/kein kullanılmaz).'
    },
    {
      id: 'c21', category: 'conj', cefr: 'B1', tag: 'Çift Bağlaç',
      prompt: 'Wir können ___ mit dem Zug ___ mit dem Flugzeug reisen.',
      tr: 'Ya trenle ya da uçakla seyahat edebiliriz.',
      options: ['entweder ... oder', 'weder ... noch', 'zwar ... aber', 'sowohl ... als auch'],
      answer: 'entweder ... oder',
      speak: 'Wir können entweder mit dem Zug oder mit dem Flugzeug reisen.',
      rule: '"entweder ... oder" = ya ... ya da (iki seçenekten biri).'
    },
    {
      id: 'c22', category: 'conj', cefr: 'B1', tag: 'Çift Bağlaç',
      prompt: 'Die Wohnung ist ___ klein, ___ sie liegt sehr zentral.',
      tr: 'Daire gerçi küçük, ama çok merkezi bir konumda.',
      options: ['zwar ... aber', 'weder ... noch', 'entweder ... oder', 'je ... desto'],
      answer: 'zwar ... aber',
      speak: 'Die Wohnung ist zwar klein, aber sie liegt sehr zentral.',
      rule: '"zwar ... aber" = gerçi ... ama (kabul edip ardından olumlu/zıt yönü vurgulamak için).'
    },
    {
      id: 'c23', category: 'conj', cefr: 'B1', tag: 'Çift Bağlaç',
      prompt: '___ mehr man übt, ___ sicherer spricht man.',
      tr: 'Ne kadar çok pratik yapılırsa o kadar özgüvenli konuşulur.',
      options: ['Je ... desto', 'Zwar ... aber', 'Weder ... noch', 'Sowohl ... als auch'],
      answer: 'Je ... desto',
      speak: 'Je mehr man übt, desto sicherer spricht man.',
      rule: '"je + Komparativ ... (fiil sona), desto + Komparativ + fiil" = ne kadar ... o kadar.'
    },
    {
      id: 'c24', category: 'conj', cefr: 'B1', tag: 'Aksi hâlde (sonst)',
      prompt: 'Beeil dich, ___ verpassen wir den Zug!',
      tr: 'Acele et, yoksa treni kaçıracağız!',
      options: ['sonst', 'weil', 'obwohl', 'denn'],
      answer: 'sonst',
      speak: 'Beeil dich, sonst verpassen wir den Zug!',
      rule: '"sonst" (yoksa, aksi takdirde) 1. pozisyonda durur ve fiil hemen ardından gelir (sonst verpassen wir).'
    },

    // ==================== KELİME SIRASI / SATZBAU ====================
    {
      id: 'w1', category: 'wordorder', cefr: 'A2', tag: 'Satzbau · weil',
      prompt: '"weil" ile doğru cümle dizilimi hangisidir?',
      tr: 'Çünkü yarın erken kalkmam gerekiyor.',
      options: [
        '..., weil ich morgen früh aufstehen muss.',
        '..., weil ich muss morgen früh aufstehen.',
        '..., weil muss ich morgen früh aufstehen.',
        '..., weil morgen früh ich aufstehen muss.'
      ],
      answer: '..., weil ich morgen früh aufstehen muss.',
      speak: 'Ich gehe früh ins Bett, weil ich morgen früh aufstehen muss.',
      rule: '"weil" bir yan cümle bağlacıdır (Subjunktion): çekimli fiil (muss) EN SONA gider!'
    },
    {
      id: 'w2', category: 'wordorder', cefr: 'A2', tag: 'Satzbau · denn',
      prompt: '"denn" ile doğru cümle dizilimi hangisidir?',
      tr: 'Çünkü bugün hiç vaktim yok.',
      options: [
        '..., denn ich habe heute keine Zeit.',
        '..., denn ich heute keine Zeit habe.',
        '..., denn habe ich heute keine Zeit.',
        '..., denn heute keine Zeit ich habe.'
      ],
      answer: '..., denn ich habe heute keine Zeit.',
      rule: '"denn" 0. konumdadır (ADUSO: aber, denn, und, sondern, oder). Cümle düzeni hiç bozulmaz: Özne + Fiil!'
    },
    {
      id: 'w3', category: 'wordorder', cefr: 'A2', tag: 'Satzbau · deshalb',
      prompt: '"deshalb" ile doğru cümle dizilimi hangisidir?',
      tr: 'Bu yüzden evde kalıyorum.',
      options: [
        '..., deshalb bleibe ich zu Hause.',
        '..., deshalb ich bleibe zu Hause.',
        '..., deshalb ich zu Hause bleibe.',
        '..., deshalb zu Hause bleibe ich.'
      ],
      answer: '..., deshalb bleibe ich zu Hause.',
      rule: '"deshalb" bir bağlaç zarfıdır (Konjunktionaladverb) ve 1. konumu kaplar → 2. konumda hemen FİİL gelir (bleibe ich).'
    },
    {
      id: 'w4', category: 'wordorder', cefr: 'A2', tag: 'Satzbau · obwohl',
      prompt: '"obwohl" ile doğru cümle dizilimi hangisidir?',
      tr: 'Çok yorgun olmasına rağmen konsere geliyor.',
      options: [
        'Obwohl er sehr müde ist, kommt er zum Konzert.',
        'Obwohl er ist sehr müde, er kommt zum Konzert.',
        'Obwohl ist er sehr müde, kommt er zum Konzert.',
        'Obwohl er sehr müde ist, er kommt zum Konzert.'
      ],
      answer: 'Obwohl er sehr müde ist, kommt er zum Konzert.',
      rule: 'Yan cümle başa gelirse "Fiil, Fiil" kuralı işler: ... müde IST, KOMMT er... (iki fiil virgülün iki yanında buluşur).'
    },
    {
      id: 'w5', category: 'wordorder', cefr: 'B1', tag: 'Satzbau · trotzdem',
      prompt: '"trotzdem" ile doğru cümle dizilimi hangisidir?',
      tr: 'Yine de bu teklifi kabul ediyor.',
      options: [
        'Trotzdem nimmt er das Angebot an.',
        'Trotzdem er nimmt das Angebot an.',
        'Trotzdem er das Angebot annimmt.',
        'Trotzdem annimmt er das Angebot.'
      ],
      answer: 'Trotzdem nimmt er das Angebot an.',
      rule: '"trotzdem" 1. konumdadır → Inversion (nimmt er) ve ayrılabilen "an" en sona gider.'
    },
    {
      id: 'w6', category: 'wordorder', cefr: 'B1', tag: 'Satzbau · Ayrılabilen Fiil',
      prompt: '"wenn" yan cümlesinde ayrılabilen "aufstehen" fiili nasıl yazılır?',
      tr: 'Sabah erken kalktığımda...',
      options: [
        'Wenn ich morgens früh aufstehe, ...',
        'Wenn ich morgens früh stehe auf, ...',
        'Wenn stehe ich morgens früh auf, ...',
        'Wenn ich aufstehe morgens früh, ...'
      ],
      answer: 'Wenn ich morgens früh aufstehe, ...',
      rule: 'Yan cümlede (weil, wenn, dass, obwohl...) ayrılabilen fiil BİTİŞİK olarak en sonda durur: aufstehe!'
    },
    {
      id: 'w7', category: 'wordorder', cefr: 'B1', tag: 'Satzbau · dass + Perfekt',
      prompt: '"dass" yan cümlesinde Perfekt nasıl dizilir?',
      tr: 'Onun sınavı geçtiğini duydum.',
      options: [
        'Ich habe gehört, dass er die Prüfung bestanden hat.',
        'Ich habe gehört, dass er hat die Prüfung bestanden.',
        'Ich habe gehört, dass hat er die Prüfung bestanden.',
        'Ich habe gehört, dass er bestanden die Prüfung hat.'
      ],
      answer: 'Ich habe gehört, dass er die Prüfung bestanden hat.',
      rule: 'Yan cümlede Perfekt kurulurken Partizip II sondan bir önceki, yardımcı fiil (hat/ist) EN SON sözcüktür: bestanden hat.'
    },
    {
      id: 'w8', category: 'wordorder', cefr: 'B1', tag: 'Satzbau · Kural',
      prompt: 'Hangi bağlaç grubunda fiil HİÇ yer değiştirmez (Position 0)?',
      tr: 'ADUSO kuralı olarak bilinen 5 koordinasyon bağlacı.',
      options: [
        'aber, denn, und, sondern, oder',
        'weil, obwohl, dass, wenn, ob',
        'deshalb, trotzdem, dann, sonst',
        'bevor, nachdem, während, sobald'
      ],
      answer: 'aber, denn, und, sondern, oder',
      rule: 'ADUSO = aber, denn, und, sondern, oder → daima Position 0 (Özne + Fiil düzeni korunur).'
    },
    {
      id: 'w9', category: 'wordorder', cefr: 'B1', tag: 'Satzbau · Kural',
      prompt: 'Hangi grupta kelimeden HEMEN sonra fiil gelir (Inversion / Position 1)?',
      tr: 'Bağlaç zarfları (Konjunktionaladverbien).',
      options: [
        'deshalb, trotzdem, danach, sonst',
        'weil, obwohl, dass, damit',
        'und, oder, aber, denn',
        'als, wenn, bevor, bis'
      ],
      answer: 'deshalb, trotzdem, danach, sonst',
      rule: 'Konjunktionaladverbien 1. sırayı doldurur; Almancada düz cümlede fiil hep 2. sıradadır → "deshalb gehe ich".'
    },
    {
      id: 'w10', category: 'wordorder', cefr: 'B1', tag: 'Satzbau · obwohl vs trotzdem',
      prompt: '"obwohl" ve "trotzdem" arasındaki yapısal fark nedir?',
      tr: 'İkisi de zıtlık bildirir ama cümle dizilimleri farklıdır.',
      options: [
        'obwohl → fiil sona; trotzdem → hemen sonra fiil',
        'obwohl → hemen sonra fiil; trotzdem → fiil sona',
        'İkisi de fiili cümle sonuna atar',
        'İkisi de 0. konumdadır, dizilimi değiştirmez'
      ],
      answer: 'obwohl → fiil sona; trotzdem → hemen sonra fiil',
      rule: 'Örnek: "Obwohl es regnet (fiil sonda)..." ↔ "Es regnet, trotzdem gehe ich (hemen fiil)..."'
    }
  ];

  Object.assign(WK, {
    ESSENTIAL_CONJUGATIONS,
    GRAMMAR_QUESTIONS
  });
})(window.WK = window.WK || {});
