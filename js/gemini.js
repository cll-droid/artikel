(function (WK) {
  const { getSettings, saveSettings, getActiveModel, DEFAULT_MODEL, isLegacyModel } = WK;

  const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
  const REQUEST_TIMEOUT_MS = 18000;
  const TOTAL_FALLBACK_BUDGET_MS = 26000;
  const PRIMARY_DEFAULT_MODEL = DEFAULT_MODEL || 'gemini-3.5-flash-lite';

  const FALLBACK_MODELS = [
    PRIMARY_DEFAULT_MODEL,
    'gemini-3.1-flash-lite',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-2.5-flash'
  ];

  let sessionDiscoveredModels = null;

  // Compact, token-efficient system instruction (never includes search history or saved words)
  const SYSTEM_INSTRUCTION = `Almanca-Türkçe uzman dilbilimcisiniz. SADECE geçerli saf JSON döndürün (markdown/açıklama yok).
Kurallar:
- Türkçe kelime girilirse en doğal Almanca karşılığını analiz et ve "inputNote" alanına kısaca belirt.
- Çekimli/çoğul form girilirse temel halini (Infinitiv/Tekil İsim) analiz et ve "inputNote" alanına belirt.
- İSİM (noun): "word" alanına KESİNLİKLE artikel (der/die/das) YAZMA, sadece yalın ismi yaz; artikel ("der"|"die"|"das"|"die (Pl.)"), genus, plural, genitiv, artikelTip ve en önemli 4-5 Nomen-Verb kalıbı ("collocations", her birinde "partnerWord").
- FİİL (verb): praesens3, praeteritum, perfekt ("hat/ist ..."), hilfsverb, partizip2, verbFlags, tam çekim tablosu (praesens, praeteritum, perfekt, imperativ), rektion (edat+hal) ve sık isim kalıpları ("collocations").
- SIFAT/DİĞER: sıfat ise positiv/komparativ/superlativ; rektion (edat+hal) ve kalıplar ("collocations").
- "examples": 2 doğal günlük konuşma cümlesi + Türkçe çevirisi (ilk cümle ana kalıbı içersin).
- "pronunciation": Türkçe okunuş ipucu. "usageTip": Türk öğrenciler için 1 cümlelik pratik ipucu.

JSON şeması:
{"word":"","wordType":"noun|verb|adjective|adverb|preposition|conjunction|subjunction|pronoun|particle|interjection|numeral|other","wordTypeTr":"İsim|Fiil|Dönüşlü Fiil|Sıfat|Zarf|Edat|Bağlaç|Yan Cümle Bağlacı|Zamir|Vurgu / Edatcık|Ünlem|Sayı|Kalıp","cefr":"A1-C2","pronunciation":"","turkishMeaning":"","otherMeanings":[],"inputNote":"","noun":{"artikel":"","genus":"","plural":"","genitiv":"","artikelTip":""}|null,"verb":{"infinitiv":"","praesens3":"","praeteritum":"","perfekt":"","hilfsverb":"","partizip2":"","verbFlags":[],"conjugation":{"praesens":{"ich":"","du":"","er_sie_es":"","wir":"","ihr":"","sie_Sie":""},"praeteritum":{"ich":"","du":"","er_sie_es":"","wir":"","ihr":"","sie_Sie":""},"perfekt":{"ich":"","du":"","er_sie_es":"","wir":"","ihr":"","sie_Sie":""},"imperativ":{"du":"","ihr":"","Sie":""}}}|null,"adjective":{"positiv":"","komparativ":"","superlativ":""}|null,"collocations":[{"phrase":"","turkish":"","partnerWord":"","note":""}],"rektion":[{"pattern":"","turkish":""}],"examples":[{"de":"","tr":""}],"synonyms":[],"antonyms":[],"usageTip":""}`;

  /**
   * Fetch wrapper with strict per-request AbortController timeout (max 10s) and external abort propagation.
   */
  async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS, externalSignal = null) {
    const controller = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        const abortErr = new Error('İstek iptal edildi.');
        abortErr.name = 'AbortError';
        abortErr.isUserCancel = true;
        throw abortErr;
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const boundedMs = Math.max(1500, Math.min(REQUEST_TIMEOUT_MS, timeoutMs || REQUEST_TIMEOUT_MS));
    const timerId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, boundedMs);

    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (timedOut) {
        const timeoutErr = new Error('Bağlantı zaman aşımına uğradı. İnternet bağlantını kontrol edip tekrar dene.');
        timeoutErr.isTimeout = true;
        timeoutErr.status = 408;
        throw timeoutErr;
      }
      if (externalSignal?.aborted || err?.name === 'AbortError') {
        const cancelErr = new Error('İstek iptal edildi.');
        cancelErr.name = 'AbortError';
        cancelErr.isUserCancel = true;
        throw cancelErr;
      }
      throw err;
    } finally {
      clearTimeout(timerId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  function isUsableTextModel(name) {
    const n = String(name || '').toLowerCase();
    if (!n || !n.includes('gemini')) return false;
    if (/^gemini-(helium|carbon|neon|hydrogen)/i.test(n)) return false;
    if (/embedding|imagen|veo|tts|audio|robotics|computer-use|image|gemma|learnlm|live|dialog|native|banana|deep-research|customtools|aqa|vision/i.test(n)) {
      return false;
    }
    return true;
  }

  function sortFlashFirst(models) {
    const score = (name) => {
      const n = name.toLowerCase();
      if (n === PRIMARY_DEFAULT_MODEL) return 1000;
      let s = 0;
      if (n.includes('flash-lite')) s += 60;
      else if (n.includes('flash')) s += 50;
      else if (n.includes('pro')) s += 10;

      if (n.includes('preview') || n.includes('exp') || n.includes('thinking')) s -= 45;
      if (n.includes('latest')) s += 6;

      const verMatch = n.match(/gemini-(\d+(?:\.\d+)?)/);
      if (verMatch) {
        s += parseFloat(verMatch[1]) * 10;
      }
      return s;
    };
    return [...new Set(models)].sort((a, b) => score(b) - score(a));
  }

  function isApiKeyError(err) {
    if (!err) return false;
    if (err.status === 401 || err.status === 403) return true;
    const msg = String(err.message || '').toLowerCase();
    return /api key not valid|api_key_invalid|invalid api key|permission denied|unauthenticated/i.test(msg);
  }

  function isRetryableModelError(err) {
    if (!err || err.isUserCancel || isApiKeyError(err)) return false;
    if (err.isParseError || err.isTimeout) return true;
    if ([400, 404, 429, 500, 502, 503, 504].includes(err.status)) return true;
    const msg = String(err.message || '').toLowerCase();
    return /high demand|overloaded|unavailable|temporarily|not found|not supported|deprecated|quota|resource_exhausted/i.test(msg);
  }

  async function safeReadError(res) {
    try {
      const j = await res.json();
      return j?.error?.message || '';
    } catch {
      return '';
    }
  }

  async function fetchAvailableModels(apiKey, signal = null) {
    const key = (apiKey || '').trim();
    if (!key) throw new Error('API anahtarı boş.');

    const res = await fetchWithTimeout(
      `${BASE_URL}/models`,
      { method: 'GET', headers: { 'x-goog-api-key': key } },
      6000,
      signal
    );

    if (!res.ok) {
      const errText = await safeReadError(res);
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        const err = new Error('API anahtarı geçersiz veya yetkisiz görünüyor. Google AI Studio anahtarını kontrol et.');
        err.status = res.status;
        throw err;
      }
      const err = new Error(errText || `Model listesi alınamadı (HTTP ${res.status}).`);
      err.status = res.status;
      throw err;
    }

    const data = await res.json();
    const models = (data.models || [])
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent') &&
          isUsableTextModel(m.name)
      )
      .map((m) => m.name.replace(/^models\//, ''));

    return sortFlashFirst(models);
  }

  async function resolveActiveModel(apiKey, settingsObj, signal = null) {
    const settings = settingsObj || getSettings();
    if (settings.model && settings.model !== 'auto' && !isLegacyModel(settings.model)) {
      return settings.model;
    }
    if (settings.resolvedModel && !isLegacyModel(settings.resolvedModel)) {
      return settings.resolvedModel;
    }
    try {
      if (!sessionDiscoveredModels) {
        sessionDiscoveredModels = await fetchAvailableModels(apiKey, signal);
      }
      if (sessionDiscoveredModels.length) {
        saveSettings({ resolvedModel: sessionDiscoveredModels[0] });
        return sessionDiscoveredModels[0];
      }
    } catch (err) {
      if (err?.isUserCancel || isApiKeyError(err)) throw err;
    }
    return PRIMARY_DEFAULT_MODEL;
  }

  function parseGeminiJson(rawText) {
    const cleaned = String(rawText || '')
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const tryParse = (str) => {
      try {
        return JSON.parse(str);
      } catch {
        // Fix occasional trailing commas before } or ]
        const repaired = str.replace(/,\s*([}\]])/g, '$1');
        return JSON.parse(repaired);
      }
    };

    try {
      return tryParse(cleaned);
    } catch {
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start >= 0 && end > start) {
        try {
          return tryParse(cleaned.slice(start, end + 1));
        } catch {
          // fall through
        }
      }
      const parseErr = new Error('Gemini yanıtı okunamadı. Lütfen tekrar dene.');
      parseErr.isParseError = true;
      throw parseErr;
    }
  }

  async function callGenerateContent(apiKey, model, singleWord, timeoutMs, signal, allowThinkingConfig = true) {
    const url = `${BASE_URL}/models/${encodeURIComponent(model)}:generateContent`;

    const generationConfig = {
      temperature: 0.2,
      maxOutputTokens: 2800,
      responseMimeType: 'application/json'
    };

    // Minimize internal thinking latency so dictionary lookups respond in ~1-3s instead of timing out
    if (allowThinkingConfig) {
      if (/gemini-(3|4)/i.test(model)) {
        generationConfig.thinkingConfig = { thinkingLevel: 'minimal' };
      } else if (/gemini-2\.5/i.test(model)) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }
    }

    // Strictly send ONLY the single queried word — never history or saved words
    const body = {
      system_instruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }]
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: singleWord }]
        }
      ],
      generationConfig
    };

    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(body)
      },
      timeoutMs,
      signal
    );

    if (!res.ok) {
      const errMsg = await safeReadError(res);
      // If thinkingConfig caused a 400 on a variant model, retry immediately without thinkingConfig
      if (res.status === 400 && allowThinkingConfig && generationConfig.thinkingConfig) {
        return callGenerateContent(apiKey, model, singleWord, timeoutMs, signal, false);
      }
      const error = new Error(errMsg || `HTTP ${res.status}`);
      error.status = res.status;
      error.model = model;
      throw error;
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const answerParts = parts.filter((p) => !p.thought && typeof p.text === 'string');
    const text = (answerParts.length ? answerParts : parts)
      .map((p) => p.text || '')
      .join('')
      .trim();

    if (!text) {
      const emptyErr = new Error('Gemini boş bir yanıt döndürdü. Lütfen tekrar dene.');
      emptyErr.isParseError = true;
      emptyErr.model = model;
      throw emptyErr;
    }

    try {
      return parseGeminiJson(text);
    } catch (e) {
      e.model = model;
      throw e;
    }
  }

  /**
   * Analyze a single German or Turkish word with per-fetch 10s AbortController timeout
   * and automatic self-healing live model fallback.
   */
  async function analyzeWordWithGemini(query, externalSignal = null) {
    const settings = getSettings();
    const apiKey = (settings.apiKey || '').trim();
    if (!apiKey) {
      throw new Error('Gemini API anahtarı henüz girilmemiş. Ayarlar sekmesinden ücretsiz anahtarını ekleyebilirsin.');
    }

    if (!navigator.onLine) {
      throw new Error('İnternet bağlantın kapalı görünüyor. A1–B1, Sözlük ve önbellekteki kelimelere çevrimdışı bakabilirsin.');
    }

    const singleWord = String(query || '').trim();
    const totalDeadline = Date.now() + TOTAL_FALLBACK_BUDGET_MS;
    const primaryModel = await resolveActiveModel(apiKey, settings, externalSignal);

    const tried = new Set();
    const tryQueue = [
      primaryModel,
      ...(sessionDiscoveredModels || []),
      ...FALLBACK_MODELS
    ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

    let lastError = null;
    let lastModel = primaryModel;
    let discoveredDuringRetry = Boolean(sessionDiscoveredModels && sessionDiscoveredModels.length);
    const MAX_ATTEMPTS = 4;

    for (let i = 0; i < tryQueue.length && tried.size < MAX_ATTEMPTS; i++) {
      const remainingTotal = totalDeadline - Date.now();
      if (remainingTotal < 2000) break;

      const model = tryQueue[i];
      if (!model || tried.has(model)) continue;
      tried.add(model);
      lastModel = model;

      const attemptTimeout = Math.min(REQUEST_TIMEOUT_MS, remainingTotal);

      try {
        const parsed = await callGenerateContent(apiKey, model, singleWord, attemptTimeout, externalSignal);
        const updates = { resolvedModel: model };
        if (settings.model !== 'auto' && model !== settings.model) {
          updates.model = 'auto';
        }
        saveSettings(updates);
        return normalizeAnalysisResult(parsed, singleWord);
      } catch (err) {
        if (err?.isUserCancel) throw err;
        lastError = err;

        if (isApiKeyError(err)) {
          throw new Error('Gemini API anahtarın geçersiz veya süresi dolmuş. Ayarlar sekmesinden kontrol et.');
        }

        // If the saved resolvedModel returned 404, clear it so future requests don't keep hitting a dead model
        if (err.status === 404 && model === settings.resolvedModel) {
          saveSettings({ resolvedModel: '' });
        }

        if (isRetryableModelError(err)) {
          // Self-heal: discover actual live models from user's API key if not fetched yet
          if (!discoveredDuringRetry && (totalDeadline - Date.now()) > 3500) {
            discoveredDuringRetry = true;
            try {
              const liveModels = await fetchAvailableModels(apiKey, externalSignal);
              if (liveModels.length) {
                sessionDiscoveredModels = liveModels;
                liveModels.forEach((lm) => {
                  if (!tried.has(lm) && !tryQueue.includes(lm)) {
                    tryQueue.push(lm);
                  }
                });
              }
            } catch (discErr) {
              if (discErr?.isUserCancel) throw discErr;
              if (isApiKeyError(discErr)) {
                throw new Error('Gemini API anahtarın geçersiz veya süresi dolmuş. Ayarlar sekmesinden kontrol et.');
              }
            }
          }
          continue;
        }
        break;
      }
    }

    const diagTag = lastModel
      ? ` [${lastModel}${lastError?.status ? ` · HTTP ${lastError.status}` : ''}]`
      : '';

    if (lastError?.isTimeout) {
      throw new Error(`Bağlantı zaman aşımına uğradı. İnternet bağlantını kontrol edip tekrar dene.${diagTag}`);
    }
    if (lastError && (lastError.status === 503 || /high demand|overloaded/i.test(lastError.message || ''))) {
      throw new Error(`Google Gemini sunucuları şu an yoğun (geçici durum). Birkaç saniye sonra tekrar dene.${diagTag}`);
    }
    if (lastError?.status === 429) {
      throw new Error(`Ücretsiz istek limitine (kota) ulaşıldı. 20–30 saniye bekleyip tekrar dene.${diagTag}`);
    }

    throw new Error(
      `${lastError?.message || 'Kelime analiz edilirken bağlantı hatası oluştu. Lütfen tekrar dene.'}${diagTag}`
    );
  }

  async function testApiKey(apiKey, selectedModel = 'auto', signal = null) {
    const key = (apiKey || '').trim();
    if (!key) throw new Error('Lütfen Gemini API anahtarını yapıştır.');

    const models = await fetchAvailableModels(key, signal);
    sessionDiscoveredModels = models;

    const cleanSelected = isLegacyModel(selectedModel) ? 'auto' : selectedModel;
    const candidates =
      cleanSelected && cleanSelected !== 'auto'
        ? [...new Set([cleanSelected, ...models, ...FALLBACK_MODELS])].slice(0, 4)
        : [...new Set([...models, ...FALLBACK_MODELS])].slice(0, 5);

    let lastErr = null;
    for (const targetModel of candidates) {
      try {
        const url = `${BASE_URL}/models/${encodeURIComponent(targetModel)}:generateContent`;
        const res = await fetchWithTimeout(
          url,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': key
            },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: 'OK' }] }],
              generationConfig: { maxOutputTokens: 8 }
            })
          },
          REQUEST_TIMEOUT_MS,
          signal
        );

        if (res.ok) {
          return { model: targetModel, availableModels: models };
        }

        const msg = await safeReadError(res);
        const err = new Error(msg || `Test başarısız oldu (HTTP ${res.status}).`);
        err.status = res.status;
        lastErr = err;

        if (isApiKeyError(err)) {
          throw new Error('API anahtarı geçersiz görünüyor.');
        }
        if (!isRetryableModelError(err)) break;
      } catch (e) {
        lastErr = e;
        if (e.isUserCancel || isApiKeyError(e)) throw e;
      }
    }

    if (lastErr && (lastErr.status === 503 || /high demand/i.test(lastErr.message || ''))) {
      throw new Error('Seçili Gemini modeli şu an yoğun. "Otomatik" seçip birkaç saniye sonra tekrar dene.');
    }
    throw lastErr || new Error('Gemini API testi başarısız oldu.');
  }

  function normalizeAnalysisResult(raw, originalQuery) {
    const validTypes = [
      'noun', 'verb', 'adjective', 'adverb', 'preposition',
      'conjunction', 'subjunction', 'pronoun', 'particle',
      'interjection', 'numeral', 'other'
    ];
    const wordType = validTypes.includes(raw.wordType)
      ? raw.wordType
      : raw.noun
        ? 'noun'
        : raw.verb
          ? 'verb'
          : raw.adjective
            ? 'adjective'
            : 'other';

    const typeTrMap = {
      noun: 'İsim',
      verb: 'Fiil',
      adjective: 'Sıfat',
      adverb: 'Zarf',
      preposition: 'Edat',
      conjunction: 'Bağlaç',
      subjunction: 'Yan Cümle Bağlacı',
      pronoun: 'Zamir',
      particle: 'Vurgu / Edatcık',
      interjection: 'Ünlem',
      numeral: 'Sayı',
      other: 'Kalıp / Diğer'
    };

    let cleanWord = String(raw.word || originalQuery.trim()).trim();
    if (wordType === 'noun' && raw.noun?.artikel) {
      cleanWord = cleanWord
        .replace(/^(?:(?:der|die|das)(?:\s*\/\s*(?:der|die|das))*(?:\s*\(Pl\.?\))?)\s+/i, '')
        .trim() || cleanWord;
    }

    return {
      word: cleanWord,
      wordType,
      wordTypeTr: raw.wordTypeTr || typeTrMap[wordType],
      cefr: raw.cefr || '',
      pronunciation: raw.pronunciation || '',
      turkishMeaning: raw.turkishMeaning || '',
      otherMeanings: Array.isArray(raw.otherMeanings) ? raw.otherMeanings.filter(Boolean) : [],
      inputNote: raw.inputNote || '',
      noun: wordType === 'noun' && raw.noun ? raw.noun : null,
      verb: wordType === 'verb' && raw.verb ? raw.verb : null,
      adjective: wordType === 'adjective' && raw.adjective ? raw.adjective : null,
      collocations: Array.isArray(raw.collocations) ? raw.collocations.filter((c) => c && c.phrase) : [],
      rektion: Array.isArray(raw.rektion) ? raw.rektion.filter((r) => r && r.pattern) : [],
      examples: Array.isArray(raw.examples) ? raw.examples.filter((e) => e && e.de) : [],
      synonyms: Array.isArray(raw.synonyms) ? raw.synonyms.filter(Boolean) : [],
      antonyms: Array.isArray(raw.antonyms) ? raw.antonyms.filter(Boolean) : [],
      usageTip: raw.usageTip || ''
    };
  }

  Object.assign(WK, {
    fetchAvailableModels,
    analyzeWordWithGemini,
    testApiKey
  });
})(window.WK = window.WK || {});
