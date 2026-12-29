(function (WK) {
  const KEYS = {
    SETTINGS: 'wk_settings_v1',
    CACHE: 'wk_cache_v1',
    SAVED: 'wk_saved_v1',
    HISTORY: 'wk_history_v1',
    B1_CUSTOM: 'wk_b1_custom_v1',
    LG_CUSTOM: 'wk_lg_custom_v1',
    GAME_STATE: 'wk_game_state_v1'
  };

  const MAX_HISTORY = 15;
  const MAX_CACHE = 250;
  const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

  const DEFAULT_SETTINGS = {
    apiKey: '',
    model: 'auto',
    resolvedModel: '',
    theme: 'dark',
    speechRate: 0.92
  };

  function isLegacyModel(modelName) {
    const m = String(modelName || '').trim().toLowerCase();
    if (!m) return false;
    // Catch invalid internal codenames (e.g. gemini-helium) and retired 1.x / 2.0 / 2.5-flash-lite strings
    return (
      /^gemini-(helium|carbon|neon|hydrogen)/i.test(m) ||
      /^gemini-1\./i.test(m) ||
      /^gemini-2\.0/i.test(m) ||
      m === 'gemini-2.5-flash-lite'
    );
  }

  /**
   * Automatically cleans invalid codenames (e.g. gemini-helium) or retired model names
   * persisted in localStorage so the app self-heals to a live Gemini Flash model on startup.
   */
  function migrateModelSettings(rawSettings) {
    const next = { ...DEFAULT_SETTINGS, ...(rawSettings || {}) };
    let changed = false;

    if (!next.model || isLegacyModel(next.model)) {
      next.model = 'auto';
      changed = true;
    }

    if (isLegacyModel(next.resolvedModel)) {
      next.resolvedModel = '';
      changed = true;
    }

    if (next.model !== 'auto' && next.resolvedModel !== next.model) {
      next.resolvedModel = next.model;
      changed = true;
    }

    return { settings: next, changed };
  }

  /**
   * Single source of truth for the active Gemini model used by BOTH the UI badge
   * and outgoing API fetch requests.
   */
  function getActiveModel(settingsObj) {
    const s = settingsObj || getSettings();
    if (s.model && s.model !== 'auto' && !isLegacyModel(s.model)) {
      return s.model;
    }
    if (s.resolvedModel && !isLegacyModel(s.resolvedModel)) {
      return s.resolvedModel;
    }
    return DEFAULT_MODEL;
  }

  // In-memory mirrors prevent repeated JSON.parse on every keystroke / render
  const mem = {
    settings: null,
    cache: null,
    saved: null,
    history: null,
    b1Custom: null,
    lgCustom: null,
    gameState: null
  };

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      // If mobile localStorage quota is nearly full, trim cache and retry once
      if (key === KEYS.CACHE) {
        try {
          const pruned = pruneCacheObject(value, 100);
          mem.cache = pruned;
          localStorage.setItem(key, JSON.stringify(pruned));
          return;
        } catch {}
      }
      console.warn('localStorage write failed:', err);
    }
  }

  function pruneCacheObject(cacheObj, limit) {
    const keys = Object.keys(cacheObj);
    if (keys.length <= limit) return cacheObj;
    const next = { ...cacheObj };
    keys
      .sort((a, b) => (next[a]?._cachedAt || 0) - (next[b]?._cachedAt || 0))
      .slice(0, keys.length - limit)
      .forEach((k) => delete next[k]);
    return next;
  }

  function normalizeWordKey(text) {
    return String(text || '')
      .trim()
      .toLowerCase()
      .replace(/^(der|die|das)\s+/i, '')
      .replace(/\s+/g, ' ');
  }

  /* ==================== SETTINGS ==================== */
  function getSettings() {
    if (!mem.settings) {
      const stored = readJson(KEYS.SETTINGS, null);
      const { settings, changed } = migrateModelSettings(stored);
      mem.settings = settings;
      // Persist automatic localStorage migration immediately if old 2.5/2.0 model was stored
      if (stored && changed) {
        writeJson(KEYS.SETTINGS, settings);
      }
    }
    return mem.settings;
  }

  function saveSettings(partial) {
    const merged = { ...getSettings(), ...partial };
    const { settings } = migrateModelSettings(merged);
    mem.settings = settings;
    writeJson(KEYS.SETTINGS, settings);
    return settings;
  }

  /* ==================== SMART CACHE ==================== */
  function getCache() {
    if (!mem.cache) {
      mem.cache = readJson(KEYS.CACHE, {});
    }
    return mem.cache;
  }

  function getCachedWord(query) {
    const cache = getCache();
    const key = normalizeWordKey(query);
    if (cache[key]) return cache[key];
    for (const entry of Object.values(cache)) {
      if (entry && normalizeWordKey(entry.word) === key) return entry;
    }
    return null;
  }

  function cacheWord(query, data) {
    const cache = { ...getCache() };
    const canonicalKey = normalizeWordKey(data.word || query);
    const queryKey = normalizeWordKey(query);
    const record = { ...data, _cachedAt: Date.now() };
    cache[canonicalKey] = record;
    if (queryKey && queryKey !== canonicalKey) {
      cache[queryKey] = record;
    }
    const bounded = pruneCacheObject(cache, MAX_CACHE);
    mem.cache = bounded;
    writeJson(KEYS.CACHE, bounded);
  }

  function clearCache() {
    mem.cache = {};
    writeJson(KEYS.CACHE, {});
  }

  /* ==================== SAVED VOCABULARY (DEFTERİM) ==================== */
  function getSavedWords() {
    if (!mem.saved) {
      const list = readJson(KEYS.SAVED, []);
      mem.saved = Array.isArray(list) ? list : [];
    }
    return mem.saved;
  }

  function isWordSaved(word) {
    const key = normalizeWordKey(word);
    return getSavedWords().some((item) => normalizeWordKey(item.word) === key);
  }

  function toggleSaveWord(entry) {
    const list = [...getSavedWords()];
    const key = normalizeWordKey(entry.word);
    const idx = list.findIndex((item) => normalizeWordKey(item.word) === key);
    let saved = false;
    if (idx >= 0) {
      list.splice(idx, 1);
      saved = false;
    } else {
      list.unshift({ ...entry, _savedAt: Date.now(), _mastered: false });
      saved = true;
    }
    mem.saved = list;
    writeJson(KEYS.SAVED, list);
    return saved;
  }

  function removeSavedWord(word) {
    const key = normalizeWordKey(word);
    const list = getSavedWords().filter((item) => normalizeWordKey(item.word) !== key);
    mem.saved = list;
    writeJson(KEYS.SAVED, list);
    return list;
  }

  function markWordMastered(word, mastered = true) {
    const key = normalizeWordKey(word);
    const list = getSavedWords().map((item) =>
      normalizeWordKey(item.word) === key ? { ...item, _mastered: mastered } : item
    );
    mem.saved = list;
    writeJson(KEYS.SAVED, list);
  }

  /* ==================== HISTORY (STRICT MAX 15) ==================== */
  function getHistory() {
    if (!mem.history) {
      const raw = readJson(KEYS.HISTORY, []);
      const trimmed = Array.isArray(raw) ? raw.slice(0, MAX_HISTORY) : [];
      mem.history = trimmed;
      if (Array.isArray(raw) && raw.length > MAX_HISTORY) {
        writeJson(KEYS.HISTORY, trimmed);
      }
    }
    return mem.history;
  }

  function addHistory(wordLabel) {
    const clean = String(wordLabel || '').trim();
    if (!clean) return;
    const list = getHistory().filter((w) => w.toLowerCase() !== clean.toLowerCase());
    list.unshift(clean);
    const trimmed = list.slice(0, MAX_HISTORY);
    mem.history = trimmed;
    writeJson(KEYS.HISTORY, trimmed);
  }

  function clearHistory() {
    mem.history = [];
    writeJson(KEYS.HISTORY, []);
  }

  /* ==================== B1 CUSTOM MEANINGS & LEARNED ==================== */
  function getB1CustomMap() {
    if (!mem.b1Custom) {
      mem.b1Custom = readJson(KEYS.B1_CUSTOM, {});
    }
    return mem.b1Custom;
  }

  function getB1Custom(wordKey) {
    const map = getB1CustomMap();
    return map[normalizeWordKey(wordKey)] || null;
  }

  function saveB1Custom(wordKey, partial) {
    const map = { ...getB1CustomMap() };
    const k = normalizeWordKey(wordKey);
    map[k] = { ...(map[k] || {}), ...partial, _updatedAt: Date.now() };
    mem.b1Custom = map;
    writeJson(KEYS.B1_CUSTOM, map);
    return map[k];
  }

  /* ==================== LANGENSCHEIDT CUSTOM MEANINGS & LEARNED ==================== */
  function getLgCustomMap() {
    if (!mem.lgCustom) {
      mem.lgCustom = readJson(KEYS.LG_CUSTOM, {});
    }
    return mem.lgCustom;
  }

  function saveLgCustom(wordKey, partial) {
    const map = { ...getLgCustomMap() };
    const k = normalizeWordKey(wordKey);
    map[k] = { ...(map[k] || {}), ...partial, _updatedAt: Date.now() };
    mem.lgCustom = map;
    writeJson(KEYS.LG_CUSTOM, map);
    return map[k];
  }

  /* ==================== EXPORT / IMPORT ==================== */
  function exportBackup() {
    return {
      app: 'Artikel',
      version: 3,
      exportedAt: new Date().toISOString(),
      saved: getSavedWords(),
      cache: getCache(),
      history: getHistory(),
      b1Custom: getB1CustomMap(),
      lgCustom: getLgCustomMap()
    };
  }

  function importBackup(payload) {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Geçersiz yedek dosyası.');
    }
    if (Array.isArray(payload.saved)) {
      const existing = getSavedWords();
      const map = new Map();
      [...payload.saved, ...existing].forEach((item) => {
        if (item && item.word) map.set(normalizeWordKey(item.word), item);
      });
      mem.saved = Array.from(map.values());
      writeJson(KEYS.SAVED, mem.saved);
    }
    if (payload.cache && typeof payload.cache === 'object') {
      mem.cache = pruneCacheObject({ ...getCache(), ...payload.cache }, MAX_CACHE);
      writeJson(KEYS.CACHE, mem.cache);
    }
    if (Array.isArray(payload.history)) {
      mem.history = Array.from(new Set([...payload.history, ...getHistory()])).slice(0, MAX_HISTORY);
      writeJson(KEYS.HISTORY, mem.history);
    }
    if (payload.b1Custom && typeof payload.b1Custom === 'object') {
      mem.b1Custom = { ...getB1CustomMap(), ...payload.b1Custom };
      writeJson(KEYS.B1_CUSTOM, mem.b1Custom);
    }
    if (payload.lgCustom && typeof payload.lgCustom === 'object') {
      mem.lgCustom = { ...getLgCustomMap(), ...payload.lgCustom };
      writeJson(KEYS.LG_CUSTOM, mem.lgCustom);
    }
  }

  function getDefaultGameState() {
    return {
      stats: {
        artikel: { streak: 0, best: 0, correct: 0, wrong: 0 },
        verb: { streak: 0, best: 0, correct: 0, wrong: 0 },
        grammar: { streak: 0, best: 0, correct: 0, wrong: 0 }
      },
      mistakes: {
        artikel: [],
        verb: [],
        grammar: []
      },
      prefs: {
        hideTr: false,
        autoSpeak: false
      }
    };
  }

  function getGameState() {
    if (!mem.gameState) {
      const def = getDefaultGameState();
      const stored = readJson(KEYS.GAME_STATE, null);
      mem.gameState = {
        stats: {
          artikel: { ...def.stats.artikel, ...(stored?.stats?.artikel || {}) },
          verb: { ...def.stats.verb, ...(stored?.stats?.verb || {}) },
          grammar: { ...def.stats.grammar, ...(stored?.stats?.grammar || {}) }
        },
        mistakes: {
          artikel: Array.isArray(stored?.mistakes?.artikel) ? stored.mistakes.artikel : [],
          verb: Array.isArray(stored?.mistakes?.verb) ? stored.mistakes.verb : [],
          grammar: Array.isArray(stored?.mistakes?.grammar) ? stored.mistakes.grammar : []
        },
        prefs: {
          ...def.prefs,
          ...(stored?.prefs || {})
        }
      };
    }
    return mem.gameState;
  }

  function saveGameState(nextState) {
    mem.gameState = nextState;
    writeJson(KEYS.GAME_STATE, nextState);
    return nextState;
  }

  function getStorageStats() {
    const savedCount = getSavedWords().length;
    const uniqueCached = new Set(
      Object.values(getCache())
        .filter(Boolean)
        .map((e) => normalizeWordKey(e.word))
    ).size;
    return { savedCount, cachedCount: uniqueCached };
  }

  Object.assign(WK, {
    DEFAULT_MODEL,
    isLegacyModel,
    getActiveModel,
    normalizeWordKey,
    getSettings,
    saveSettings,
    getCache,
    getCachedWord,
    cacheWord,
    clearCache,
    getSavedWords,
    isWordSaved,
    toggleSaveWord,
    removeSavedWord,
    markWordMastered,
    getHistory,
    addHistory,
    clearHistory,
    exportBackup,
    importBackup,
    getStorageStats,
    getB1CustomMap,
    getB1Custom,
    saveB1Custom,
    getLgCustomMap,
    saveLgCustom,
    getGameState,
    saveGameState
  });
})(window.WK = window.WK || {});
