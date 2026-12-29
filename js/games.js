(function (WK) {
  /* ==================== OFFLINE PRATİK GAMES ENGINE ==================== */
  // 1. Artikel Oyunu (der / die / das) — 1.500+ A1–B1 isim + Defterim + Hatalarım
  // 2. Fiil & Zamanlar — 686 yerel fiil (Präsens, Präteritum, Perfekt) + Şahıs Çekimleri
  // 3. Bağlaç & Edat — Kasus, Wechselpräposition, Bağlaç Anlamı, Kelime Sırası (Satzbau)

  const state = {
    initialized: false,
    activeGame: 'artikel', // 'artikel' | 'verb' | 'grammar'

    artikel: {
      level: 'all', // 'all' | 'A1' | 'A2' | 'B1' | 'saved' | 'todo' | 'mistakes'
      current: null,
      answered: false,
      chosen: '',
      recentKeys: []
    },

    verb: {
      mode: 'mixed', // 'mixed' | 'perfekt' | 'prateritum' | 'praesens'
      level: 'all',  // 'all' | 'A1' | 'A2' | 'B1' | 'mistakes'
      current: null,
      answered: false,
      chosen: '',
      recentKeys: []
    },

    grammar: {
      mode: 'mixed', // 'mixed' | 'prep' | 'conj' | 'wordorder' | 'mistakes'
      level: 'all',  // 'all' | 'A1' | 'A2' | 'B1'
      current: null,
      answered: false,
      chosen: '',
      recentIds: [],
      showSheet: false
    }
  };

  let nounPoolCache = null;
  let verbPoolCache = null;
  let rootEl = null;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = copy[i];
      copy[i] = copy[j];
      copy[j] = t;
    }
    return copy;
  }

  function stripLeadingArtikel(word) {
    const w = String(word || '').trim();
    return (
      w
        .replace(/^(?:(?:der|die|das)(?:\s*\/\s*(?:der|die|das))*(?:\s*\(Pl\.?\))?)\s+/i, '')
        .trim() || w
    );
  }

  function getSettingsRate() {
    return WK.getSettings ? WK.getSettings().speechRate : 0.92;
  }

  function speakText(text) {
    if (!text || !WK.speakGerman) return;
    WK.speakGerman(text, getSettingsRate());
  }

  /* ==================== PERSISTENT STATS & MISTAKES ==================== */
  function recordAnswer(gameKey, itemKey, isCorrect) {
    const gs = WK.getGameState();
    const st = gs.stats[gameKey];
    const mistakes = gs.mistakes[gameKey];

    if (isCorrect) {
      st.correct += 1;
      st.streak += 1;
      if (st.streak > st.best) st.best = st.streak;
      const idx = mistakes.indexOf(itemKey);
      if (idx !== -1) mistakes.splice(idx, 1);
    } else {
      st.wrong += 1;
      st.streak = 0;
      if (itemKey && !mistakes.includes(itemKey)) {
        mistakes.unshift(itemKey);
        if (mistakes.length > 150) mistakes.length = 150;
      }
    }
    WK.saveGameState(gs);
  }

  function resetGameStats(gameKey) {
    const gs = WK.getGameState();
    gs.stats[gameKey] = { streak: 0, best: 0, correct: 0, wrong: 0 };
    WK.saveGameState(gs);
  }

  function clearGameMistakes(gameKey) {
    const gs = WK.getGameState();
    gs.mistakes[gameKey] = [];
    WK.saveGameState(gs);
  }

  function togglePref(prefKey) {
    const gs = WK.getGameState();
    gs.prefs[prefKey] = !gs.prefs[prefKey];
    WK.saveGameState(gs);
    return gs.prefs[prefKey];
  }

  /* ==================== DATA POOLS ==================== */
  function getNounPool() {
    if (nounPoolCache) return nounPoolCache;
    const raw = WK.OFFLINE_POOL || WK.B1_RAW || [];
    const seen = new Set();
    const list = [];

    for (let i = 0; i < raw.length; i++) {
      const [word, type, art, plural, tr, example, cefr] = raw[i];
      if (type !== 'n') continue;
      const artLower = String(art || '').trim().toLowerCase();
      // Only unambiguous singular der / die / das nouns
      if (artLower !== 'der' && artLower !== 'die' && artLower !== 'das') continue;
      const cleanWord = stripLeadingArtikel(word);
      const key = cleanWord.toLowerCase();
      if (!cleanWord || seen.has(key)) continue;
      seen.add(key);

      list.push({
        key,
        word: cleanWord,
        artikel: artLower,
        plural: plural || '',
        tr: tr || '',
        example: example || '',
        cefr: cefr || 'B1'
      });
    }
    nounPoolCache = list;
    return nounPoolCache;
  }

  function getVerbPool() {
    if (verbPoolCache) return verbPoolCache;
    const raw = WK.OFFLINE_POOL || WK.B1_RAW || [];
    const seen = new Set();
    const list = [];

    for (let i = 0; i < raw.length; i++) {
      const [word, type, forms, _plural, tr, example, cefr] = raw[i];
      if (type !== 'v' || !forms) continue;
      const parts = String(forms)
        .split('·')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length !== 3) continue;

      const [praesens3, prateritum, perfekt] = parts;
      const key = String(word).trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);

      const auxMatch = perfekt.match(/^(hat\/ist|ist\/hat|hat|ist)\s+(.+)$/i);
      const hilfsverb = auxMatch ? auxMatch[1].toLowerCase() : 'hat';
      const partizip2 = auxMatch ? auxMatch[2].trim() : perfekt;

      // Detect separable prefix (e.g. "fährt ab" -> prefix "ab")
      const prTokens = praesens3.split(/\s+/);
      const lastTok = prTokens.length >= 2 ? prTokens[prTokens.length - 1] : '';
      const isReflexive = key.startsWith('sich ') || lastTok === 'sich';
      const sepPrefix =
        !isReflexive &&
        prTokens.length === 2 &&
        lastTok.length >= 2 &&
        key.startsWith(lastTok.toLowerCase())
          ? lastTok
          : '';

      list.push({
        key,
        infinitiv: String(word).trim(),
        praesens3,
        prateritum,
        perfekt,
        hilfsverb,
        partizip2,
        sepPrefix,
        isReflexive,
        tr: tr || '',
        example: example || '',
        cefr: cefr || 'B1'
      });
    }
    verbPoolCache = list;
    return verbPoolCache;
  }

  /* ==================== ARTIKEL RULE HINTS ==================== */
  function getArtikelTip(word, artikel) {
    const w = String(word || '').trim();
    const low = w.toLowerCase();

    if (artikel === 'die') {
      if (low.endsWith('ung')) return 'İpucu: "-ung" ile biten isimler neredeyse her zaman "die" alır.';
      if (low.endsWith('heit') || low.endsWith('keit')) return 'İpucu: "-heit" ve "-keit" ekli isimler daima "die" alır.';
      if (low.endsWith('schaft')) return 'İpucu: "-schaft" ile biten isimler daima "die" alır.';
      if (low.endsWith('tion') || low.endsWith('sion')) return 'İpucu: "-tion / -sion" ile biten isimler daima "die" alır.';
      if (low.endsWith('tät')) return 'İpucu: "-tät" ile biten isimler her zaman "die" alır.';
      if (low.endsWith('ik')) return 'İpucu: "-ik" ile biten kelimelerin büyük çoğunluğu "die" alır.';
      if (low.endsWith('ie')) return 'İpucu: "-ie" ile biten isimler genelde "die" alır.';
      if (low.endsWith('enz') || low.endsWith('anz')) return 'İpucu: "-enz / -anz" ile biten isimler genelde "die" alır.';
      if (low.endsWith('ur')) return 'İpucu: "-ur" ile biten isimler çoğunlukla "die" alır.';
      if (low.endsWith('in') && low.length > 4) return 'İpucu: Kadın meslek/kişi belirten "-in" ekli isimler daima "die" alır.';
      if (low.endsWith('e') && low.length >= 4) return 'İpucu: "-e" ile biten iki heceli isimlerin çok büyük bölümü "die" alır.';
    }

    if (artikel === 'das') {
      if (low.endsWith('chen') || low.endsWith('lein')) return 'İpucu: Küçültme eki "-chen / -lein" alan tüm isimler daima "das" alır.';
      if (low.endsWith('ment')) return 'İpucu: "-ment" ile biten isimler neredeyse her zaman "das" alır.';
      if (low.endsWith('um')) return 'İpucu: "-um" ile biten isimler (Zentrum, Museum...) genelde "das" alır.';
      if (low.endsWith('tum')) return 'İpucu: "-tum" ile biten isimler genelde "das" alır.';
      if (low.endsWith('nis')) return 'İpucu: "-nis" ile biten isimlerin çoğu "das" alır (istisna: die Erlaubnis, die Kenntnis).';
      if (low.endsWith('ma')) return 'İpucu: "-ma" ile biten isimler (Thema, Klima, Drama...) genelde "das" alır.';
      if (/^ge[a-zäöüß]{3,}/i.test(w)) return 'İpucu: "Ge-" önekiyle başlayan birçok isim "das" alır (das Gespräch, das Gebäude...).';
    }

    if (artikel === 'der') {
      if (low.endsWith('ismus')) return 'İpucu: "-ismus" ile biten tüm isimler daima "der" alır.';
      if (low.endsWith('ling')) return 'İpucu: "-ling" ile biten isimler neredeyse her zaman "der" alır.';
      if (low.endsWith('ig') || low.endsWith('ich')) return 'İpucu: "-ig / -ich" ile biten isimler genelde "der" alır.';
      if (low.endsWith('or') && low.length > 4) return 'İpucu: "-or" ile biten isimler (Motor, Doktor...) çoğunlukla "der" alır.';
      if (low.endsWith('ist') || low.endsWith('ant') || low.endsWith('ent')) return 'İpucu: "-ist / -ant / -ent" bitişli isimler genelde "der" alır.';
      if (low.endsWith('er') && low.length > 4) return 'İpucu: Kişi veya alet belirten "-er" ekli isimler çoğunlukla "der" alır.';
    }

    return '';
  }

  /* ==================== GAME 1: ARTIKEL ==================== */
  function getFilteredArtikelPool() {
    const lvl = state.artikel.level;
    const gs = WK.getGameState();
    const mistakesSet = new Set(gs.mistakes.artikel);

    if (lvl === 'saved') {
      const saved = WK.getSavedWords ? WK.getSavedWords() : [];
      const list = [];
      const seen = new Set();
      for (let i = 0; i < saved.length; i++) {
        const it = saved[i];
        const art = String(it?.noun?.artikel || '').trim().toLowerCase();
        if (it?.wordType !== 'noun' || (art !== 'der' && art !== 'die' && art !== 'das')) continue;
        const cleanW = stripLeadingArtikel(it.word);
        const k = cleanW.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        list.push({
          key: k,
          word: cleanW,
          artikel: art,
          plural: it.noun?.plural || '',
          tr: it.turkishMeaning || '',
          example: it.examples?.[0]?.de || '',
          cefr: it.cefr || 'Defterim'
        });
      }
      return list;
    }

    const all = getNounPool();
    if (lvl === 'mistakes') {
      return all.filter((n) => mistakesSet.has(n.key));
    }
    if (lvl === 'todo') {
      const customMap = WK.getB1CustomMap ? WK.getB1CustomMap() : {};
      return all.filter((n) => !customMap[n.key]?.learned);
    }
    if (lvl === 'A1' || lvl === 'A2' || lvl === 'B1') {
      return all.filter((n) => n.cefr === lvl);
    }
    return all;
  }

  function nextArtikelQuestion() {
    const pool = getFilteredArtikelPool();
    state.artikel.answered = false;
    state.artikel.chosen = '';

    if (!pool.length) {
      state.artikel.current = null;
      return;
    }

    const gs = WK.getGameState();
    const recent = state.artikel.recentKeys;

    // Smart repetition: 35% chance to pull from mistakes inside active pool
    let chosenItem = null;
    if (state.artikel.level !== 'mistakes' && gs.mistakes.artikel.length > 0 && Math.random() < 0.35) {
      const mistakePool = pool.filter(
        (n) => gs.mistakes.artikel.includes(n.key) && !recent.slice(-4).includes(n.key)
      );
      if (mistakePool.length) {
        chosenItem = mistakePool[Math.floor(Math.random() * mistakePool.length)];
      }
    }

    if (!chosenItem) {
      const fresh = pool.filter((n) => !recent.includes(n.key));
      const candidates = fresh.length ? fresh : pool;
      chosenItem = candidates[Math.floor(Math.random() * candidates.length)];
    }

    recent.push(chosenItem.key);
    if (recent.length > 25) recent.shift();
    state.artikel.current = chosenItem;
  }

  function answerArtikel(chosenArt) {
    const item = state.artikel.current;
    if (!item || state.artikel.answered) return;

    state.artikel.answered = true;
    state.artikel.chosen = chosenArt;
    const isCorrect = chosenArt === item.artikel;
    recordAnswer('artikel', item.key, isCorrect);

    if (WK.getGameState().prefs.autoSpeak) {
      speakText(`${item.artikel} ${item.word}`);
    }
    renderPractice();
  }

  /* ==================== GAME 2: VERB & ZAMANLAR ==================== */
  function mutatePartizip(p2, infinitiv) {
    const cleanInf = infinitiv.replace(/^sich\s+/i, '');
    const stem = cleanInf.replace(/en$|n$/i, '');
    const variants = [];

    if (/en$/i.test(p2)) {
      variants.push(p2.replace(/en$/i, 't'));
    } else if (/t$/i.test(p2)) {
      variants.push(p2.replace(/t$/i, 'en'));
    }
    if (stem.length >= 2) {
      variants.push(`ge${stem}t`);
      variants.push(`ge${stem}en`);
    }
    if (/^ge/i.test(p2)) {
      variants.push(p2.replace(/^ge/i, ''));
    } else if (p2.includes('ge')) {
      variants.push(`ge${p2.replace('ge', '')}`);
    }

    return variants.filter((v) => v && v.toLowerCase() !== p2.toLowerCase());
  }

  function buildVerbQuestionFromPool(verb, subType, allVerbs) {
    if (subType === 'perfekt') {
      const answer = verb.perfekt;
      const isDual = verb.hilfsverb.includes('/');
      const mainAux = verb.hilfsverb.startsWith('ist') ? 'ist' : 'hat';
      const altAux = mainAux === 'ist' ? 'hat' : 'ist';
      const distractorSet = new Set();

      if (!isDual) {
        distractorSet.add(`${altAux} ${verb.partizip2}`);
      }
      const p2Muts = mutatePartizip(verb.partizip2, verb.infinitiv);
      for (const m of p2Muts) {
        if (distractorSet.size < 3) distractorSet.add(`${mainAux} ${m}`);
        if (!isDual && distractorSet.size < 3) distractorSet.add(`${altAux} ${m}`);
      }
      // Fallback from other verbs if still under 3 distractors
      let guard = 0;
      while (distractorSet.size < 3 && guard < 30) {
        guard++;
        const other = allVerbs[Math.floor(Math.random() * allVerbs.length)];
        if (other && other.perfekt !== answer) distractorSet.add(other.perfekt);
      }

      const options = shuffle([answer, ...Array.from(distractorSet).slice(0, 3)]);
      let tip =
        mainAux === 'ist'
          ? 'Hareket, yer veya durum değişimi fiilleri Perfekt\'te "sein" (ist) yardımcı fiilini alır.'
          : 'Çoğu fiil (özellikle nesne alan ve dönüşlü fiiller) Perfekt\'te "haben" (hat) ile kurulur.';
      if (verb.sepPrefix) {
        tip += ` Ayrılabilen fiilde (${verb.sepPrefix}-) "-ge-" önekle kök arasına girer.`;
      }

      return {
        key: verb.key,
        subType: 'perfekt',
        tag: 'Perfekt (er/sie/es)',
        cefr: verb.cefr,
        promptTitle: verb.infinitiv,
        promptSub: 'Perfekt (geçmiş zaman — er/sie/es) biçimi hangisi?',
        tr: verb.tr,
        options,
        answer,
        speak: `${verb.infinitiv}, ${verb.perfekt}`,
        stammformen: `${verb.praesens3} · ${verb.prateritum} · ${verb.perfekt}`,
        example: verb.example,
        tip,
        lookupWord: verb.infinitiv
      };
    }

    if (subType === 'prateritum') {
      const answer = verb.prateritum;
      const distractorSet = new Set();

      // Trap 1: Präsens 3rd person
      if (verb.praesens3 && verb.praesens3 !== answer) {
        distractorSet.add(verb.praesens3);
      }

      // Trap 2: Unseparated separable verb (e.g. "anfing" instead of "fing an")
      if (verb.sepPrefix && answer.endsWith(` ${verb.sepPrefix}`)) {
        const core = answer.slice(0, answer.length - verb.sepPrefix.length - 1);
        distractorSet.add(`${verb.sepPrefix}${core}`);
      }

      // Trap 3: Regularized weak form (stem + te) or mutated vowel
      const cleanInf = verb.infinitiv.replace(/^sich\s+/i, '');
      const coreInf = verb.sepPrefix ? cleanInf.slice(verb.sepPrefix.length) : cleanInf;
      const stem = coreInf.replace(/en$|n$/i, '');
      if (stem.length >= 2) {
        const weakForm = verb.sepPrefix
          ? `${stem}te ${verb.sepPrefix}`
          : verb.isReflexive
            ? `${stem}te sich`
            : `${stem}te`;
        if (weakForm.toLowerCase() !== answer.toLowerCase()) {
          distractorSet.add(weakForm);
        }
        const weakFormE = verb.sepPrefix
          ? `${stem}ete ${verb.sepPrefix}`
          : verb.isReflexive
            ? `${stem}ete sich`
            : `${stem}ete`;
        if (distractorSet.size < 3 && weakFormE.toLowerCase() !== answer.toLowerCase()) {
          distractorSet.add(weakFormE);
        }
      }

      // Trap 4: Pull Präteritum from similarly structured verbs
      const samePrefixVerbs = verb.sepPrefix
        ? allVerbs.filter((v) => v.sepPrefix === verb.sepPrefix && v.prateritum !== answer)
        : allVerbs.filter((v) => !v.sepPrefix && v.prateritum !== answer);

      let guard = 0;
      while (distractorSet.size < 3 && guard < 35) {
        guard++;
        const src = samePrefixVerbs.length ? samePrefixVerbs : allVerbs;
        const other = src[Math.floor(Math.random() * src.length)];
        if (other && other.prateritum !== answer) distractorSet.add(other.prateritum);
      }

      const options = shuffle([answer, ...Array.from(distractorSet).slice(0, 3)]);
      const tip = verb.sepPrefix
        ? `Ayrılabilen fiilde (${verb.sepPrefix}-) Präteritum'da da ön ek cümle sonuna gider: "${answer}".`
        : 'Präteritum hikâye, haber ve yazılı anlatımda kullanılır (ich ve er/sie/es biçimleri aynıdır).';

      return {
        key: verb.key,
        subType: 'prateritum',
        tag: 'Präteritum (er/sie/es)',
        cefr: verb.cefr,
        promptTitle: verb.infinitiv,
        promptSub: 'Präteritum (er/sie/es) çekimi hangisi?',
        tr: verb.tr,
        options,
        answer,
        speak: `${verb.infinitiv}, ${verb.prateritum}`,
        stammformen: `${verb.praesens3} · ${verb.prateritum} · ${verb.perfekt}`,
        example: verb.example,
        tip,
        lookupWord: verb.infinitiv
      };
    }

    // subType === 'praesens3' (from A1-B1 686-verb pool — prefer irregular/separable/stem-changing verbs)
    const answer = verb.praesens3;
    const distractorSet = new Set();

    // Trap 1: Unseparated separable form ("abfährt" instead of "fährt ab")
    if (verb.sepPrefix && answer.endsWith(` ${verb.sepPrefix}`)) {
      const core = answer.slice(0, answer.length - verb.sepPrefix.length - 1);
      distractorSet.add(`${verb.sepPrefix}${core}`);
    }

    // Trap 2: Regularized no-umlaut / no-vowel-change form
    const cleanInf = verb.infinitiv.replace(/^sich\s+/i, '');
    const coreInf = verb.sepPrefix ? cleanInf.slice(verb.sepPrefix.length) : cleanInf;
    const stem = coreInf.replace(/en$|n$/i, '');
    if (stem.length >= 2) {
      const regT = verb.sepPrefix
        ? `${stem}t ${verb.sepPrefix}`
        : verb.isReflexive
          ? `${stem}t sich`
          : `${stem}t`;
      const regEt = verb.sepPrefix
        ? `${stem}et ${verb.sepPrefix}`
        : verb.isReflexive
          ? `${stem}et sich`
          : `${stem}et`;
      if (regT.toLowerCase() !== answer.toLowerCase()) distractorSet.add(regT);
      if (distractorSet.size < 3 && regEt.toLowerCase() !== answer.toLowerCase()) distractorSet.add(regEt);
    }

    // Trap 3: Präteritum form
    if (distractorSet.size < 3 && verb.prateritum !== answer) {
      distractorSet.add(verb.prateritum);
    }

    // Trap 4: Stem + en (infinitive confusion)
    const infTrap = verb.sepPrefix ? `${coreInf} ${verb.sepPrefix}` : cleanInf;
    if (distractorSet.size < 3 && infTrap.toLowerCase() !== answer.toLowerCase()) {
      distractorSet.add(infTrap);
    }

    let guard = 0;
    while (distractorSet.size < 3 && guard < 30) {
      guard++;
      const other = allVerbs[Math.floor(Math.random() * allVerbs.length)];
      if (other && other.praesens3 !== answer) distractorSet.add(other.praesens3);
    }

    const options = shuffle([answer, ...Array.from(distractorSet).slice(0, 3)]);
    const tip = verb.sepPrefix
      ? `Ayrılabilen fiil (${verb.sepPrefix}-): Präsens'te ön ek ayrılıp cümle sonuna gider.`
      : 'Düzensiz fiillerde "du" ve "er/sie/es" çekimlerinde kök seslisi değişebilir (a→ä, e→i/ie, au→äu).';

    return {
      key: verb.key,
      subType: 'praesens',
      tag: 'Präsens (er/sie/es)',
      cefr: verb.cefr,
      promptTitle: `er / sie / es ___ (${verb.infinitiv})`,
      promptSub: 'Şimdiki zaman (Präsens) 3. tekil çekimi hangisi?',
      tr: verb.tr,
      options,
      answer,
      speak: `er ${answer}`,
      stammformen: `${verb.praesens3} · ${verb.prateritum} · ${verb.perfekt}`,
      example: verb.example,
      tip,
      lookupWord: verb.infinitiv
    };
  }

  function buildPersonConjugationQuestion(entry) {
    const [inf, tr, cefr, forms, prat, perf, tip] = entry;
    const pronouns = [
      { key: 'du', label: 'du' },
      { key: 'er', label: 'er / sie / es' },
      { key: 'ich', label: 'ich' },
      { key: 'ihr', label: 'ihr' },
      { key: 'wir', label: 'wir' }
    ];
    // Weight tricky pronouns (du, er, ich, ihr) higher
    const weighted = [pronouns[0], pronouns[0], pronouns[1], pronouns[1], pronouns[2], pronouns[3], pronouns[4]];
    const picked = weighted[Math.floor(Math.random() * weighted.length)];
    const answer = forms[picked.key];

    const distractorSet = new Set();
    // Pull other person forms of the same verb as realistic distractors!
    for (const p of ['ich', 'du', 'er', 'wir', 'ihr', 'sie']) {
      if (forms[p] && forms[p] !== answer) distractorSet.add(forms[p]);
    }
    // Also add a regularized trap (stem + t/st)
    const clean = inf.replace(/^sich\s+/i, '');
    const stem = clean.replace(/en$|n$/i, '');
    const regMap = { ich: `${stem}e`, du: `${stem}st`, er: `${stem}t`, ihr: `${stem}t`, wir: clean };
    if (regMap[picked.key] && regMap[picked.key] !== answer) {
      distractorSet.add(regMap[picked.key]);
    }

    const options = shuffle([answer, ...shuffle(Array.from(distractorSet)).slice(0, 3)]);
    const spokenPronoun = picked.key === 'er' ? 'er' : picked.label;

    return {
      key: inf.toLowerCase(),
      subType: 'praesens',
      tag: `Şahıs Çekimi · ${picked.label}`,
      cefr,
      promptTitle: `${picked.label} ___ (${inf})`,
      promptSub: `Präsens (şimdiki zaman) "${picked.label}" çekimi hangisi?`,
      tr,
      options,
      answer,
      speak: `${spokenPronoun} ${answer}`,
      stammformen: `ich ${forms.ich} · du ${forms.du} · er ${forms.er} · ${prat} · ${perf}`,
      example: '',
      tip,
      lookupWord: inf
    };
  }

  function nextVerbQuestion() {
    const allVerbs = getVerbPool();
    const essentials = WK.ESSENTIAL_CONJUGATIONS || [];
    const gs = WK.getGameState();
    const mistakesSet = new Set(gs.mistakes.verb);
    const lvl = state.verb.level;
    const mode = state.verb.mode;

    state.verb.answered = false;
    state.verb.chosen = '';

    // Filter verbs by level or mistakes
    let filteredVerbs = allVerbs;
    let filteredEssentials = essentials;
    if (lvl === 'mistakes') {
      filteredVerbs = allVerbs.filter((v) => mistakesSet.has(v.key));
      filteredEssentials = essentials.filter((e) => mistakesSet.has(e[0].toLowerCase()));
    } else if (lvl === 'A1' || lvl === 'A2' || lvl === 'B1') {
      filteredVerbs = allVerbs.filter((v) => v.cefr === lvl);
      filteredEssentials = essentials.filter((e) => e[2] === lvl);
    }

    if (!filteredVerbs.length && !filteredEssentials.length) {
      state.verb.current = null;
      return;
    }

    // Choose sub-mode
    let subType = mode;
    if (mode === 'mixed') {
      const roll = Math.random();
      if (roll < 0.38) subType = 'perfekt';
      else if (roll < 0.70) subType = 'prateritum';
      else subType = 'praesens';
    }

    // For Präsens mode, 65% full person-conjugation (ich/du/er/ihr/wir) when available
    if (subType === 'praesens' && filteredEssentials.length && (!filteredVerbs.length || Math.random() < 0.65)) {
      const freshEss = filteredEssentials.filter((e) => !state.verb.recentKeys.includes(e[0].toLowerCase()));
      const src = freshEss.length ? freshEss : filteredEssentials;
      const picked = src[Math.floor(Math.random() * src.length)];
      state.verb.recentKeys.push(picked[0].toLowerCase());
      if (state.verb.recentKeys.length > 20) state.verb.recentKeys.shift();
      state.verb.current = buildPersonConjugationQuestion(picked);
      return;
    }

    // Fallback if filteredVerbs is empty (e.g. mistake was only in essentials)
    if (!filteredVerbs.length && filteredEssentials.length) {
      const picked = filteredEssentials[Math.floor(Math.random() * filteredEssentials.length)];
      state.verb.current = buildPersonConjugationQuestion(picked);
      return;
    }

    // For Präsens from 686 pool, prefer irregular/separable verbs (more educational!)
    let poolForSub = filteredVerbs;
    if (subType === 'praesens') {
      const interesting = filteredVerbs.filter((v) => {
        const stem = v.infinitiv.replace(/^sich\s+/i, '').replace(/en$|n$/i, '');
        return v.sepPrefix || !v.praesens3.toLowerCase().startsWith(stem.slice(0, 3).toLowerCase());
      });
      if (interesting.length >= 10) poolForSub = interesting;
    }

    // Smart mistake resurfacing (30%)
    let chosenVerb = null;
    if (lvl !== 'mistakes' && gs.mistakes.verb.length && Math.random() < 0.3) {
      const mPool = poolForSub.filter(
        (v) => mistakesSet.has(v.key) && !state.verb.recentKeys.slice(-4).includes(v.key)
      );
      if (mPool.length) chosenVerb = mPool[Math.floor(Math.random() * mPool.length)];
    }

    if (!chosenVerb) {
      const fresh = poolForSub.filter((v) => !state.verb.recentKeys.includes(v.key));
      const cands = fresh.length ? fresh : poolForSub;
      chosenVerb = cands[Math.floor(Math.random() * cands.length)];
    }

    state.verb.recentKeys.push(chosenVerb.key);
    if (state.verb.recentKeys.length > 20) state.verb.recentKeys.shift();

    state.verb.current = buildVerbQuestionFromPool(chosenVerb, subType, allVerbs);
  }

  function answerVerb(choice) {
    const q = state.verb.current;
    if (!q || state.verb.answered) return;

    state.verb.answered = true;
    state.verb.chosen = choice;
    const isCorrect = choice === q.answer;
    recordAnswer('verb', q.key, isCorrect);

    if (WK.getGameState().prefs.autoSpeak) {
      speakText(q.speak);
    }
    renderPractice();
  }

  /* ==================== GAME 3: BAĞLAÇ & EDAT ==================== */
  function getFilteredGrammarPool() {
    const all = WK.GRAMMAR_QUESTIONS || [];
    const gs = WK.getGameState();
    const mistakesSet = new Set(gs.mistakes.grammar);
    const mode = state.grammar.mode;
    const lvl = state.grammar.level;

    return all.filter((q) => {
      if (mode === 'mistakes') {
        if (!mistakesSet.has(q.id)) return false;
      } else if (mode !== 'mixed' && q.category !== mode) {
        return false;
      }
      if (lvl !== 'all' && q.cefr !== lvl) return false;
      return true;
    });
  }

  function nextGrammarQuestion() {
    const pool = getFilteredGrammarPool();
    state.grammar.answered = false;
    state.grammar.chosen = '';

    if (!pool.length) {
      state.grammar.current = null;
      return;
    }

    const gs = WK.getGameState();
    const recent = state.grammar.recentIds;

    let picked = null;
    if (state.grammar.mode !== 'mistakes' && gs.mistakes.grammar.length && Math.random() < 0.35) {
      const mPool = pool.filter((q) => gs.mistakes.grammar.includes(q.id) && !recent.slice(-4).includes(q.id));
      if (mPool.length) picked = mPool[Math.floor(Math.random() * mPool.length)];
    }

    if (!picked) {
      const fresh = pool.filter((q) => !recent.includes(q.id));
      const cands = fresh.length ? fresh : pool;
      picked = cands[Math.floor(Math.random() * cands.length)];
    }

    recent.push(picked.id);
    if (recent.length > Math.min(20, Math.max(4, pool.length - 2))) recent.shift();

    state.grammar.current = {
      ...picked,
      shuffledOptions: shuffle(picked.options)
    };
  }

  function answerGrammar(choice) {
    const q = state.grammar.current;
    if (!q || state.grammar.answered) return;

    state.grammar.answered = true;
    state.grammar.chosen = choice;
    const isCorrect = choice === q.answer;
    recordAnswer('grammar', q.id, isCorrect);

    if (WK.getGameState().prefs.autoSpeak && q.speak) {
      speakText(q.speak);
    }
    renderPractice();
  }

  /* ==================== RENDERING ==================== */
  function renderStatsStrip(gameKey) {
    const gs = WK.getGameState();
    const st = gs.stats[gameKey];
    const mCount = gs.mistakes[gameKey].length;
    const total = st.correct + st.wrong;
    const pct = total ? Math.round((st.correct / total) * 100) : 0;

    return `
      <div class="game-stats-bar">
        <div class="game-stat-pill streak">🔥 Seri: <strong>${st.streak}</strong> <span class="stat-dim">(En iyi ${st.best})</span></div>
        <div class="game-stat-pill">✅ <strong>${st.correct}</strong> · ❌ <strong>${st.wrong}</strong>${total ? ` <span class="stat-dim">(%${pct})</span>` : ''}</div>
        <div class="game-stat-actions">
          <button type="button" class="mini-toggle-btn ${gs.prefs.autoSpeak ? 'active' : ''}" data-game-toggle="autoSpeak" title="Cevap sonrası otomatik seslendir">🔊</button>
          ${total > 0 ? `<button type="button" class="mini-toggle-btn" data-game-reset="${gameKey}" title="Skoru sıfırla">↺</button>` : ''}
        </div>
      </div>
      ${mCount > 0 ? `<div class="game-mistake-hint">🔁 Tekrar bekleyen hata: <strong>${mCount}</strong> (doğru bildikçe listeden silinir)</div>` : ''}
    `;
  }

  function cefrBadgeClass(cefr) {
    const low = String(cefr || '').toLowerCase();
    if (low === 'a1' || low === 'a2' || low === 'b1') return `badge-${low}`;
    return 'badge-cefr';
  }

  function renderArtikelGame() {
    const gs = WK.getGameState();
    const mCount = gs.mistakes.artikel.length;
    const savedNouns = (WK.getSavedWords ? WK.getSavedWords() : []).filter((w) => {
      const a = String(w?.noun?.artikel || '').toLowerCase();
      return w?.wordType === 'noun' && (a === 'der' || a === 'die' || a === 'das');
    }).length;
    const lvl = state.artikel.level;
    const hideTr = gs.prefs.hideTr;

    if (!state.artikel.current) nextArtikelQuestion();
    const item = state.artikel.current;
    const poolCount = getFilteredArtikelPool().length;

    const filterRow = `
      <div class="filter-pills game-filter-row" data-game-filter="artikel-level">
        <button type="button" class="filter-pill ${lvl === 'all' ? 'active' : ''}" data-val="all">Tümü</button>
        <button type="button" class="filter-pill level-pill-a1 ${lvl === 'A1' ? 'active' : ''}" data-val="A1">A1</button>
        <button type="button" class="filter-pill level-pill-a2 ${lvl === 'A2' ? 'active' : ''}" data-val="A2">A2</button>
        <button type="button" class="filter-pill level-pill-b1 ${lvl === 'B1' ? 'active' : ''}" data-val="B1">B1</button>
        <button type="button" class="filter-pill ${lvl === 'todo' ? 'active' : ''}" data-val="todo">Öğrenmediklerim</button>
        <button type="button" class="filter-pill ${lvl === 'saved' ? 'active' : ''}" data-val="saved">Defterim (${savedNouns})</button>
        <button type="button" class="filter-pill ${lvl === 'mistakes' ? 'active' : ''}" data-val="mistakes">Hatalarım (${mCount})</button>
      </div>
    `;

    if (!item) {
      const emptyMsg =
        lvl === 'mistakes'
          ? 'Tebrikler! Hatalı artikel listen boş 🎉'
          : lvl === 'saved'
            ? 'Defterinde henüz der/die/das artikelli isim yok. Kelime arayıp 🔖 ile kaydedebilirsin.'
            : 'Bu filtrede gösterilecek isim bulunamadı.';
      return `
        ${renderStatsStrip('artikel')}
        ${filterRow}
        <div class="game-card empty-state">
          <strong>Soru havuzu boş</strong>
          ${emptyMsg}
        </div>
      `;
    }

    const answered = state.artikel.answered;
    const chosen = state.artikel.chosen;
    const isCorrect = answered && chosen === item.artikel;
    const tip = answered ? getArtikelTip(item.word, item.artikel) : '';
    const artClass = `art-${item.artikel}`;

    const btnClass = (art) => {
      const base = `artikel-choice-btn choice-${art}`;
      if (!answered) return base;
      if (art === item.artikel) return `${base} is-correct`;
      if (art === chosen && art !== item.artikel) return `${base} is-wrong`;
      return `${base} is-dim`;
    };

    return `
      ${renderStatsStrip('artikel')}
      ${filterRow}

      <div class="game-card ${answered ? (isCorrect ? 'card-correct' : 'card-wrong') : ''}">
        <div class="game-card-top">
          <div class="game-card-badges">
            <span class="badge ${cefrBadgeClass(item.cefr)}">${escapeHtml(item.cefr)}</span>
            <span class="game-pool-count">${poolCount} isim</span>
          </div>
          <div class="game-card-tools">
            <button type="button" class="mini-pill-btn ${hideTr ? 'active' : ''}" data-game-toggle="hideTr">
              ${hideTr ? '👁️ Anlamı Göster' : '🙈 Anlamı Gizle'}
            </button>
            <button type="button" class="mini-speak-btn" data-game-speak="${escapeHtml(answered ? `${item.artikel} ${item.word}` : item.word)}" title="Dinle" aria-label="Dinle">🔊</button>
          </div>
        </div>

        <div class="game-prompt-area">
          <div class="game-artikel-word">
            ${answered ? `<span class="hero-artikel ${artClass}">${escapeHtml(item.artikel)}</span>` : '<span class="artikel-blank">___</span>'}
            <span>${escapeHtml(item.word)}</span>
          </div>
          ${item.plural ? `<div class="game-plural-line">Çoğul: <strong>${escapeHtml(item.plural)}</strong></div>` : ''}
          ${
            !hideTr || answered
              ? `<div class="game-tr-line">${escapeHtml(item.tr)}</div>`
              : `<div class="game-tr-line tr-hidden-hint">Anlam gizli (cevaplayınca açılır)</div>`
          }
        </div>

        <div class="artikel-choices">
          <button type="button" class="${btnClass('der')}" data-artikel-ans="der" ${answered ? 'disabled' : ''}>
            <span class="art-big">der</span>
            <span class="art-sub">Eril</span>
          </button>
          <button type="button" class="${btnClass('die')}" data-artikel-ans="die" ${answered ? 'disabled' : ''}>
            <span class="art-big">die</span>
            <span class="art-sub">Dişil</span>
          </button>
          <button type="button" class="${btnClass('das')}" data-artikel-ans="das" ${answered ? 'disabled' : ''}>
            <span class="art-big">das</span>
            <span class="art-sub">Nötr</span>
          </button>
        </div>

        ${
          answered
            ? `
          <div class="game-feedback ${isCorrect ? 'fb-ok' : 'fb-err'}">
            <div class="fb-head">
              <strong>${isCorrect ? '✅ Doğru!' : `❌ Doğrusu: ${item.artikel} ${item.word}`}</strong>
              <button type="button" class="text-btn" data-game-open-word="${escapeHtml(item.word)}">Detay →</button>
            </div>
            ${tip ? `<p class="fb-rule">💡 ${escapeHtml(tip)}</p>` : ''}
            ${
              item.example
                ? `
              <div class="fb-example">
                <span>${escapeHtml(item.example)}</span>
                <button type="button" class="mini-speak-btn" data-game-speak="${escapeHtml(item.example)}" aria-label="Örneği dinle">🔊</button>
              </div>
            `
                : ''
            }
            <button type="button" class="btn-primary game-next-btn" data-game-next="artikel">Sonraki Kelime →</button>
          </div>
        `
            : ''
        }
      </div>
    `;
  }

  function renderVerbGame() {
    const gs = WK.getGameState();
    const mCount = gs.mistakes.verb.length;
    const mode = state.verb.mode;
    const lvl = state.verb.level;

    if (!state.verb.current) nextVerbQuestion();
    const q = state.verb.current;

    const modeRow = `
      <div class="filter-pills game-filter-row" data-game-filter="verb-mode">
        <button type="button" class="filter-pill ${mode === 'mixed' ? 'active' : ''}" data-val="mixed">Karışık</button>
        <button type="button" class="filter-pill ${mode === 'perfekt' ? 'active' : ''}" data-val="perfekt">Perfekt (hat/ist)</button>
        <button type="button" class="filter-pill ${mode === 'prateritum' ? 'active' : ''}" data-val="prateritum">Präteritum</button>
        <button type="button" class="filter-pill ${mode === 'praesens' ? 'active' : ''}" data-val="praesens">Präsens &amp; Şahıs</button>
      </div>
    `;

    const levelRow = `
      <div class="filter-pills game-filter-row compact-row" data-game-filter="verb-level">
        <button type="button" class="filter-pill ${lvl === 'all' ? 'active' : ''}" data-val="all">Tümü (686 fiil)</button>
        <button type="button" class="filter-pill level-pill-a1 ${lvl === 'A1' ? 'active' : ''}" data-val="A1">A1</button>
        <button type="button" class="filter-pill level-pill-a2 ${lvl === 'A2' ? 'active' : ''}" data-val="A2">A2</button>
        <button type="button" class="filter-pill level-pill-b1 ${lvl === 'B1' ? 'active' : ''}" data-val="B1">B1</button>
        <button type="button" class="filter-pill ${lvl === 'mistakes' ? 'active' : ''}" data-val="mistakes">Hatalarım (${mCount})</button>
      </div>
    `;

    if (!q) {
      return `
        ${renderStatsStrip('verb')}
        ${modeRow}
        ${levelRow}
        <div class="game-card empty-state">
          <strong>${lvl === 'mistakes' ? 'Harika! Hatalı fiil listen boş 🎉' : 'Fiil bulunamadı'}</strong>
          ${lvl === 'mistakes' ? 'Tüm yanlış yaptığın fiilleri temizledin.' : 'Başka bir seviye seçebilirsin.'}
        </div>
      `;
    }

    const answered = state.verb.answered;
    const chosen = state.verb.chosen;
    const isCorrect = answered && chosen === q.answer;

    const optClass = (opt) => {
      if (!answered) return 'quiz-opt-btn';
      if (opt === q.answer) return 'quiz-opt-btn is-correct';
      if (opt === chosen && opt !== q.answer) return 'quiz-opt-btn is-wrong';
      return 'quiz-opt-btn is-dim';
    };

    return `
      ${renderStatsStrip('verb')}
      ${modeRow}
      ${levelRow}

      <div class="game-card ${answered ? (isCorrect ? 'card-correct' : 'card-wrong') : ''}">
        <div class="game-card-top">
          <div class="game-card-badges">
            <span class="badge badge-verb">${escapeHtml(q.tag)}</span>
            <span class="badge ${cefrBadgeClass(q.cefr)}">${escapeHtml(q.cefr)}</span>
          </div>
          <button type="button" class="mini-speak-btn" data-game-speak="${escapeHtml(answered ? q.speak : q.lookupWord)}" title="Dinle" aria-label="Dinle">🔊</button>
        </div>

        <div class="game-prompt-area">
          <div class="game-verb-title">${escapeHtml(q.promptTitle)}</div>
          <div class="game-tr-line">${escapeHtml(q.tr)}</div>
          <div class="game-prompt-sub">${escapeHtml(q.promptSub)}</div>
        </div>

        <div class="quiz-options-grid">
          ${q.options
            .map(
              (opt) => `
            <button type="button" class="${optClass(opt)}" data-verb-ans="${escapeHtml(opt)}" ${answered ? 'disabled' : ''}>
              ${escapeHtml(opt)}
            </button>
          `
            )
            .join('')}
        </div>

        ${
          answered
            ? `
          <div class="game-feedback ${isCorrect ? 'fb-ok' : 'fb-err'}">
            <div class="fb-head">
              <strong>${isCorrect ? '✅ Doğru!' : `❌ Doğru cevap: ${q.answer}`}</strong>
              <button type="button" class="text-btn" data-game-open-word="${escapeHtml(q.lookupWord)}">Detay →</button>
            </div>
            <div class="fb-stamm"><strong>Çekim Özeti:</strong> ${escapeHtml(q.stammformen)}</div>
            ${q.tip ? `<p class="fb-rule">💡 ${escapeHtml(q.tip)}</p>` : ''}
            ${
              q.example
                ? `
              <div class="fb-example">
                <span>${escapeHtml(q.example)}</span>
                <button type="button" class="mini-speak-btn" data-game-speak="${escapeHtml(q.example)}" aria-label="Örneği dinle">🔊</button>
              </div>
            `
                : ''
            }
            <button type="button" class="btn-primary game-next-btn" data-game-next="verb">Sonraki Fiil →</button>
          </div>
        `
            : ''
        }
      </div>
    `;
  }

  function renderGrammarGame() {
    const gs = WK.getGameState();
    const mCount = gs.mistakes.grammar.length;
    const mode = state.grammar.mode;
    const lvl = state.grammar.level;

    if (!state.grammar.current) nextGrammarQuestion();
    const q = state.grammar.current;
    const poolCount = getFilteredGrammarPool().length;

    const modeRow = `
      <div class="filter-pills game-filter-row" data-game-filter="grammar-mode">
        <button type="button" class="filter-pill ${mode === 'mixed' ? 'active' : ''}" data-val="mixed">Karışık</button>
        <button type="button" class="filter-pill ${mode === 'prep' ? 'active' : ''}" data-val="prep">Edatlar (Kasus)</button>
        <button type="button" class="filter-pill ${mode === 'conj' ? 'active' : ''}" data-val="conj">Bağlaçlar</button>
        <button type="button" class="filter-pill ${mode === 'wordorder' ? 'active' : ''}" data-val="wordorder">Kelime Sırası</button>
        <button type="button" class="filter-pill ${mode === 'mistakes' ? 'active' : ''}" data-val="mistakes">Hatalarım (${mCount})</button>
      </div>
    `;

    const levelRow = `
      <div class="grammar-subbar">
        <div class="filter-pills compact-row" data-game-filter="grammar-level">
          <button type="button" class="filter-pill ${lvl === 'all' ? 'active' : ''}" data-val="all">Tümü (${poolCount})</button>
          <button type="button" class="filter-pill level-pill-a1 ${lvl === 'A1' ? 'active' : ''}" data-val="A1">A1</button>
          <button type="button" class="filter-pill level-pill-a2 ${lvl === 'A2' ? 'active' : ''}" data-val="A2">A2</button>
          <button type="button" class="filter-pill level-pill-b1 ${lvl === 'B1' ? 'active' : ''}" data-val="B1">B1</button>
        </div>
        <button type="button" class="mini-pill-btn ${state.grammar.showSheet ? 'active' : ''}" data-grammar-sheet>
          📌 Kural Özeti
        </button>
      </div>
    `;

    const cheatSheet = state.grammar.showSheet
      ? `
      <div class="cheat-sheet-card">
        <div class="cheat-group">
          <strong>Edatlar &amp; Hâller (Kasus)</strong>
          <div><span class="badge badge-der">Akkusativ</span> durch, für, gegen, ohne, um</div>
          <div><span class="badge badge-die">Dativ</span> aus, bei, mit, nach, seit, von, zu</div>
          <div><span class="badge badge-das">Wechsel</span> in, an, auf, unter, über, vor, hinter, neben, zwischen <em>(Wo? → Dat · Wohin? → Akk)</em></div>
          <div><span class="badge badge-prep">Genitiv</span> wegen, trotz, während, statt</div>
        </div>
        <div class="cheat-group">
          <strong>Bağlaçlar &amp; Fiil Konumu (Satzbau)</strong>
          <div><span class="badge badge-conj">Pos. 0 (Düz)</span> <strong>aber, denn, und, sondern, oder</strong> (ADUSO) → Özne + Fiil</div>
          <div><span class="badge badge-adv">Pos. 1 (Devrik)</span> <strong>deshalb, trotzdem, danach, sonst</strong> → hemen ardından Fiil + Özne</div>
          <div><span class="badge badge-subj">Yan Cümle</span> <strong>weil, obwohl, dass, ob, wenn, als, damit, bevor, nachdem, während</strong> → Fiil EN SONA!</div>
        </div>
      </div>
    `
      : '';

    if (!q) {
      return `
        ${renderStatsStrip('grammar')}
        ${modeRow}
        ${levelRow}
        ${cheatSheet}
        <div class="game-card empty-state">
          <strong>${mode === 'mistakes' ? 'Süper! Hatalı gramer sorun kalmadı 🎉' : 'Bu filtrede soru yok'}</strong>
          ${mode === 'mistakes' ? 'Karışık moda dönerek yeni sorular çözebilirsin.' : 'Seviye filtresini "Tümü" yapabilirsin.'}
        </div>
      `;
    }

    const answered = state.grammar.answered;
    const chosen = state.grammar.chosen;
    const isCorrect = answered && chosen === q.answer;
    const isLongOpts = q.category === 'wordorder';

    const optClass = (opt) => {
      const base = isLongOpts ? 'quiz-opt-btn opt-wide' : 'quiz-opt-btn';
      if (!answered) return base;
      if (opt === q.answer) return `${base} is-correct`;
      if (opt === chosen && opt !== q.answer) return `${base} is-wrong`;
      return `${base} is-dim`;
    };

    const catBadgeClass =
      q.category === 'prep' ? 'badge-prep' : q.category === 'conj' ? 'badge-conj' : 'badge-subj';

    const formattedPrompt = escapeHtml(q.prompt).replace(
      /___/g,
      answered
        ? `<span class="blank-filled ${isCorrect ? 'ok' : 'err'}">${escapeHtml(q.answer)}</span>`
        : '<span class="blank-pill">___</span>'
    );

    return `
      ${renderStatsStrip('grammar')}
      ${modeRow}
      ${levelRow}
      ${cheatSheet}

      <div class="game-card ${answered ? (isCorrect ? 'card-correct' : 'card-wrong') : ''}">
        <div class="game-card-top">
          <div class="game-card-badges">
            <span class="badge ${catBadgeClass}">${escapeHtml(q.tag)}</span>
            <span class="badge ${cefrBadgeClass(q.cefr)}">${escapeHtml(q.cefr)}</span>
          </div>
          ${
            answered && q.speak
              ? `<button type="button" class="mini-speak-btn" data-game-speak="${escapeHtml(q.speak)}" title="Cümleyi dinle" aria-label="Cümleyi dinle">🔊</button>`
              : ''
          }
        </div>

        <div class="game-prompt-area grammar-prompt">
          <div class="game-sentence">${formattedPrompt}</div>
          <div class="game-tr-line">${escapeHtml(q.tr)}</div>
        </div>

        <div class="${isLongOpts ? 'quiz-options-stack' : 'quiz-options-grid'}">
          ${q.shuffledOptions
            .map(
              (opt) => `
            <button type="button" class="${optClass(opt)}" data-grammar-ans="${escapeHtml(opt)}" ${answered ? 'disabled' : ''}>
              ${escapeHtml(opt)}
            </button>
          `
            )
            .join('')}
        </div>

        ${
          answered
            ? `
          <div class="game-feedback ${isCorrect ? 'fb-ok' : 'fb-err'}">
            <div class="fb-head">
              <strong>${isCorrect ? '✅ Doğru!' : `❌ Doğrusu: ${q.answer}`}</strong>
              ${
                q.speak
                  ? `<button type="button" class="mini-speak-btn" data-game-speak="${escapeHtml(q.speak)}" aria-label="Dinle">🔊</button>`
                  : ''
              }
            </div>
            <p class="fb-rule">💡 ${escapeHtml(q.rule)}</p>
            <button type="button" class="btn-primary game-next-btn" data-game-next="grammar">Sonraki Soru →</button>
          </div>
        `
            : ''
        }
      </div>
    `;
  }

  function renderPractice() {
    if (!rootEl) return;

    const tabs = `
      <div class="practice-mode-tabs" role="tablist" aria-label="Oyun Modları">
        <button type="button" class="practice-mode-btn ${state.activeGame === 'artikel' ? 'active' : ''}" data-game-tab="artikel">
          <span class="pm-icon">🎨</span>
          <span class="pm-label">Artikel</span>
          <span class="pm-sub">der · die · das</span>
        </button>
        <button type="button" class="practice-mode-btn ${state.activeGame === 'verb' ? 'active' : ''}" data-game-tab="verb">
          <span class="pm-icon">⚡</span>
          <span class="pm-label">Fiiller</span>
          <span class="pm-sub">Zaman &amp; Çekim</span>
        </button>
        <button type="button" class="practice-mode-btn ${state.activeGame === 'grammar' ? 'active' : ''}" data-game-tab="grammar">
          <span class="pm-icon">🔗</span>
          <span class="pm-label">Bağlaç &amp; Edat</span>
          <span class="pm-sub">Kasus &amp; Sıra</span>
        </button>
      </div>
    `;

    let body = '';
    if (state.activeGame === 'artikel') body = renderArtikelGame();
    else if (state.activeGame === 'verb') body = renderVerbGame();
    else body = renderGrammarGame();

    rootEl.innerHTML = tabs + body;
  }

  function handlePracticeClick(e) {
    const tabBtn = e.target.closest('[data-game-tab]');
    if (tabBtn) {
      state.activeGame = tabBtn.dataset.gameTab;
      renderPractice();
      return;
    }

    const filterGroup = e.target.closest('[data-game-filter]');
    if (filterGroup) {
      const btn = e.target.closest('button[data-val]');
      if (!btn) return;
      const type = filterGroup.dataset.gameFilter;
      const val = btn.dataset.val;
      if (type === 'artikel-level') {
        state.artikel.level = val;
        state.artikel.recentKeys = [];
        nextArtikelQuestion();
      } else if (type === 'verb-mode') {
        state.verb.mode = val;
        nextVerbQuestion();
      } else if (type === 'verb-level') {
        state.verb.level = val;
        state.verb.recentKeys = [];
        nextVerbQuestion();
      } else if (type === 'grammar-mode') {
        state.grammar.mode = val;
        state.grammar.recentIds = [];
        nextGrammarQuestion();
      } else if (type === 'grammar-level') {
        state.grammar.level = val;
        state.grammar.recentIds = [];
        nextGrammarQuestion();
      }
      renderPractice();
      return;
    }

    const artAns = e.target.closest('[data-artikel-ans]');
    if (artAns) {
      answerArtikel(artAns.dataset.artikelAns);
      return;
    }

    const verbAns = e.target.closest('[data-verb-ans]');
    if (verbAns) {
      answerVerb(verbAns.dataset.verbAns);
      return;
    }

    const gramAns = e.target.closest('[data-grammar-ans]');
    if (gramAns) {
      answerGrammar(gramAns.dataset.grammarAns);
      return;
    }

    const nextBtn = e.target.closest('[data-game-next]');
    if (nextBtn) {
      const g = nextBtn.dataset.gameNext;
      if (g === 'artikel') nextArtikelQuestion();
      else if (g === 'verb') nextVerbQuestion();
      else if (g === 'grammar') nextGrammarQuestion();
      renderPractice();
      return;
    }

    const speakBtn = e.target.closest('[data-game-speak]');
    if (speakBtn) {
      speakText(speakBtn.dataset.gameSpeak);
      return;
    }

    const openBtn = e.target.closest('[data-game-open-word]');
    if (openBtn) {
      if (WK.openWordFromAnywhere) {
        WK.openWordFromAnywhere(openBtn.dataset.gameOpenWord);
      }
      return;
    }

    const toggleBtn = e.target.closest('[data-game-toggle]');
    if (toggleBtn) {
      const key = toggleBtn.dataset.gameToggle;
      const val = togglePref(key);
      if (WK.showToast) {
        if (key === 'autoSpeak') WK.showToast(val ? 'Otomatik seslendirme açıldı' : 'Otomatik seslendirme kapatıldı');
      }
      renderPractice();
      return;
    }

    const resetBtn = e.target.closest('[data-game-reset]');
    if (resetBtn) {
      const g = resetBtn.dataset.gameReset;
      if (confirm('Bu oyunun skor ve serisi sıfırlansın mı?')) {
        resetGameStats(g);
        renderPractice();
      }
      return;
    }

    if (e.target.closest('[data-grammar-sheet]')) {
      state.grammar.showSheet = !state.grammar.showSheet;
      renderPractice();
      return;
    }
  }

  function initPracticeTab() {
    rootEl = document.getElementById('practice-root');
    if (!rootEl) return;
    if (!state.initialized) {
      rootEl.addEventListener('click', handlePracticeClick);
      state.initialized = true;
    }
    renderPractice();
  }

  Object.assign(WK, {
    initPracticeTab,
    renderPractice,
    clearGameMistakes
  });
})(window.WK = window.WK || {});
