(function (WK) {
const {
  ALL_OFFLINE_WORDS,
  STARTER_WORDS,
  pickRotatingB1Samples,
  findStarterWord,
  addHistory,
  cacheWord,
  clearCache,
  clearHistory,
  exportBackup,
  getCachedWord,
  getHistory,
  getSavedWords,
  getSettings,
  getActiveModel,
  DEFAULT_MODEL,
  isLegacyModel,
  getStorageStats,
  importBackup,
  isWordSaved,
  removeSavedWord,
  saveSettings,
  toggleSaveWord,
  getB1CustomMap,
  saveB1Custom,
  getLgCustomMap,
  saveLgCustom,
  analyzeWordWithGemini,
  fetchAvailableModels,
  testApiKey,
  speakGerman,
  speakSequence
} = WK;

const els = {
  apiStatusBadge: document.getElementById('api-status-badge'),
  btnInstallPwa: document.getElementById('btn-install-pwa'),
  btnTheme: document.getElementById('btn-theme'),
  btnOpenSettings: document.getElementById('btn-open-settings'),
  iconSun: document.getElementById('icon-sun'),
  iconMoon: document.getElementById('icon-moon'),
  metaThemeColor: document.getElementById('meta-theme-color'),

  // Search tab
  searchForm: document.getElementById('search-form'),
  searchInput: document.getElementById('search-input'),
  btnClearSearch: document.getElementById('btn-clear-search'),
  btnSearchSubmit: document.getElementById('btn-search-submit'),
  apiKeyBanner: document.getElementById('api-key-banner'),
  btnGoSettings: document.getElementById('btn-go-settings'),
  loadingState: document.getElementById('loading-state'),
  loadingWord: document.getElementById('loading-word'),
  btnCancelSearch: document.getElementById('btn-cancel-search'),
  errorState: document.getElementById('error-state'),
  errorMessage: document.getElementById('error-message'),
  btnRetrySearch: document.getElementById('btn-retry-search'),
  btnErrorSettings: document.getElementById('btn-error-settings'),
  resultContainer: document.getElementById('result-container'),
  homePanel: document.getElementById('home-panel'),
  recentSection: document.getElementById('recent-section'),
  recentChips: document.getElementById('recent-chips'),
  btnClearHistory: document.getElementById('btn-clear-history'),
  btnShuffleStarters: document.getElementById('btn-shuffle-starters'),
  starterGrid: document.getElementById('starter-grid'),

  // B1 / A1-B1 tab
  b1CountLabel: document.getElementById('b1-count-label'),
  b1SearchInput: document.getElementById('b1-search-input'),
  b1LevelFilters: document.getElementById('b1-level-filters'),
  b1AlphaBar: document.getElementById('b1-alpha-bar'),
  b1TypeFilters: document.getElementById('b1-type-filters'),
  b1List: document.getElementById('b1-list'),
  btnB1More: document.getElementById('btn-b1-more'),

  // Langenscheidt Sözlük tab
  lgCountLabel: document.getElementById('lg-count-label'),
  lgSearchInput: document.getElementById('lg-search-input'),
  lgAlphaBar: document.getElementById('lg-alpha-bar'),
  lgTypeFilters: document.getElementById('lg-type-filters'),
  lgList: document.getElementById('lg-list'),
  btnLgMore: document.getElementById('btn-lg-more'),

  // Saved tab
  savedCountLabel: document.getElementById('saved-count-label'),
  savedFilterInput: document.getElementById('saved-filter-input'),
  savedTypeFilters: document.getElementById('saved-type-filters'),
  savedList: document.getElementById('saved-list'),
  btnSavedMore: document.getElementById('btn-saved-more'),
  navSavedBadge: document.getElementById('nav-saved-badge'),

  // Settings tab
  settingsKeyStatus: document.getElementById('settings-key-status'),
  inputApiKey: document.getElementById('input-api-key'),
  btnToggleKeyVis: document.getElementById('btn-toggle-key-vis'),
  selectModel: document.getElementById('select-model'),
  btnRefreshModels: document.getElementById('btn-refresh-models'),
  btnSaveApi: document.getElementById('btn-save-api'),
  btnRemoveApi: document.getElementById('btn-remove-api'),
  apiTestFeedback: document.getElementById('api-test-feedback'),
  selectSpeechRate: document.getElementById('select-speech-rate'),
  storageStats: document.getElementById('storage-stats'),
  btnExportData: document.getElementById('btn-export-data'),
  inputImportData: document.getElementById('input-import-data'),
  btnClearCache: document.getElementById('btn-clear-cache'),

  toast: document.getElementById('toast')
};

let currentEntry = null;
let lastQuery = '';
let currentStarters = [];
let savedTypeFilter = 'all';
let savedPageLimit = 40;
let b1LevelFilter = 'all';
let b1LetterFilter = 'all';
let b1TypeFilter = 'all';
let b1PageLimit = 40;
let b1EditingKey = null;
let b1IndexCache = null;
let lgLetterFilter = 'A';
let lgTypeFilter = 'all';
let lgPageLimit = 40;
let lgEditingKey = null;
const lgLoadedIndex = {};
const lgLoadPromises = {};
let a1B1TrMapCache = null;
let activeSearchController = null;
let activeRequestSeq = 0;
let deferredInstallPrompt = null;
let toastTimer = null;

function debounce(fn, delay = 150) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

function setSearchBusy(busy) {
  els.btnSearchSubmit.disabled = busy;
  const label = els.btnSearchSubmit.querySelector('span');
  if (label) {
    label.textContent = busy ? 'Bekle...' : 'Analiz Et';
  }
}

function cancelActiveSearch() {
  if (activeSearchController) {
    const ctrl = activeSearchController;
    activeSearchController = null;
    try {
      ctrl.abort();
    } catch {
      // ignore
    }
  }
  activeRequestSeq += 1;
  els.loadingState.classList.add('hidden');
  setSearchBusy(false);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 2400);
}

/* ==================== THEME ==================== */
function applyTheme(theme) {
  const t = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
  els.iconSun.classList.toggle('hidden', t === 'dark');
  els.iconMoon.classList.toggle('hidden', t === 'light');
  els.metaThemeColor.setAttribute('content', t === 'light' ? '#f1f5f9' : '#0f172a');
}

let lastNonSettingsTab = 'search';
let currentTab = 'search';

/* ==================== TABS ==================== */
function switchTab(tabName) {
  if (tabName !== 'settings') {
    lastNonSettingsTab = tabName;
  }
  currentTab = tabName;
  document.querySelectorAll('.tab-view').forEach((v) =>
    v.classList.toggle('active', v.id === `tab-${tabName}`)
  );
  document.querySelectorAll('.nav-item').forEach((n) =>
    n.classList.toggle('active', n.dataset.tab === tabName)
  );
  if (els.btnOpenSettings) {
    els.btnOpenSettings.classList.toggle('active', tabName === 'settings');
  }
  const appShell = document.getElementById('app');
  if (appShell) {
    appShell.classList.toggle('practice-active', tabName === 'practice');
  }
  if (tabName === 'b1') renderB1List();
  if (tabName === 'lg') renderLgList();
  if (tabName === 'practice' && WK.initPracticeTab) WK.initPracticeTab();
  if (tabName === 'saved') renderSavedList();
  if (tabName === 'settings') renderStorageStats();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function openWordFromAnywhere(word) {
  switchTab('search');
  els.searchInput.value = word;
  els.btnClearSearch.classList.toggle('hidden', !word);
  performSearch(word, false);
}

/* ==================== SEARCH & ANALYSIS ==================== */
async function performSearch(rawQuery, forceFresh = false) {
  const query = String(rawQuery || '').trim();
  if (!query) return;
  lastQuery = query;

  // Cancel any in-flight request immediately so overlapping requests never race or hang
  cancelActiveSearch();

  els.errorState.classList.add('hidden');
  els.homePanel.classList.add('hidden');

  const settings = getSettings();

  // 1. LOCAL-FIRST: Check built-in Goethe A1-B1/B2 dictionary BEFORE any Gemini API call (zero network!)
  const starter = findStarterWord(query);
  if (!forceFresh && starter) {
    renderResult(starter, 'Yerel Sözlük');
    addHistory(formatHistoryLabel(starter));
    renderRecentHistory();
    return;
  }

  // 2. Check local offline cache (for previously analyzed non-Goethe words — zero network!)
  if (!forceFresh) {
    const cached = getCachedWord(query);
    if (cached) {
      renderResult(cached, 'Önbellekten (Offline)');
      addHistory(formatHistoryLabel(cached));
      renderRecentHistory();
      return;
    }
  }

  // 3. Check Langenscheidt offline A-Z dictionary (lazy-loads only the word's starting letter — zero API!)
  if (!forceFresh) {
    const lgMatch = await findLangenscheidtWord(query);
    if (lgMatch) {
      renderResult(lgMatch, 'Langenscheidt (Yerel)');
      addHistory(formatHistoryLabel(lgMatch));
      renderRecentHistory();
      return;
    }
  }

  // 4. If no API key and not in any local dictionary -> prompt kindly
  if (!settings.apiKey) {
    els.resultContainer.classList.add('hidden');
    els.errorState.classList.remove('hidden');
    els.errorMessage.textContent =
      `"${query}" yerel Goethe A1–B1 ve Langenscheidt sözlüklerinde bulunamadı. Diğer tüm kelimeler için Ayarlar sekmesinden ücretsiz Gemini API anahtarını ekleyebilirsin.`;
    return;
  }

  // 5. Only if no local match exists (or user clicked "Gemini ile Detaylandır"), call Gemini API
  const controller = new AbortController();
  activeSearchController = controller;
  const reqSeq = ++activeRequestSeq;

  els.resultContainer.classList.add('hidden');
  els.loadingWord.textContent = `"${query}" analiz ediliyor...`;
  els.loadingState.classList.remove('hidden');
  setSearchBusy(true);

  try {
    const data = await analyzeWordWithGemini(query, controller.signal);
    if (reqSeq !== activeRequestSeq) return;
    updateApiStatusUi();
    cacheWord(query, data);
    addHistory(formatHistoryLabel(data));
    renderRecentHistory();
    renderStorageStats();
    renderResult(data, 'Gemini AI');
  } catch (err) {
    if (reqSeq !== activeRequestSeq || err?.isUserCancel) return;
    // Fallback to starter sample if online lookup failed and starter exists
    if (starter) {
      renderResult(starter, 'Hazır Örnek (Offline)');
      showToast('Bağlantı zaman aşımına uğradı — hazır örnek açıldı');
    } else {
      els.errorState.classList.remove('hidden');
      els.errorMessage.textContent = err?.message || 'Analiz sırasında bir hata oluştu.';
    }
  } finally {
    if (reqSeq === activeRequestSeq) {
      activeSearchController = null;
      els.loadingState.classList.add('hidden');
      setSearchBusy(false);
    }
  }
}

function stripLeadingArtikel(word, artikel) {
  const w = String(word || '').trim();
  if (!artikel) return w;
  return w
    .replace(/^(?:(?:der|die|das)(?:\s*\/\s*(?:der|die|das))*(?:\s*\(Pl\.?\))?)\s+/i, '')
    .trim() || w;
}

function formatHistoryLabel(entry) {
  if (entry.wordType === 'noun' && entry.noun?.artikel) {
    const cleanW = stripLeadingArtikel(entry.word, entry.noun.artikel);
    return `${entry.noun.artikel} ${cleanW}`;
  }
  return entry.word;
}

function getThemeKey(entry) {
  if (entry.wordType === 'noun' && entry.noun?.artikel) {
    const a = entry.noun.artikel.toLowerCase();
    if (a === 'der' || a.startsWith('der/')) return 'der';
    if (a === 'die') return 'die';
    if (a === 'das') return 'das';
    return 'pl';
  }
  if (entry.wordType === 'verb') return 'verb';
  if (entry.wordType === 'adjective') return 'adj';
  if (entry.wordType === 'adverb') return 'adv';
  if (entry.wordType === 'preposition') return 'prep';
  if (entry.wordType === 'conjunction') return 'conj';
  if (entry.wordType === 'subjunction') return 'subj';
  if (entry.wordType === 'pronoun') return 'pron';
  if (entry.wordType === 'particle') return 'part';
  if (entry.wordType === 'interjection') return 'interj';
  if (entry.wordType === 'numeral') return 'num';
  return 'other';
}

/* ==================== RENDER RESULT ==================== */
function renderResult(entry, sourceLabel = '') {
  currentEntry = entry;
  const themeKey = getThemeKey(entry);
  const saved = isWordSaved(entry.word);

  const artikel = entry.wordType === 'noun' ? entry.noun?.artikel || '' : '';
  const displayWord = stripLeadingArtikel(entry.word, artikel);
  const spokenArtikel = artikel
    ? artikel.replace(/\s*\(Pl\.\)/i, '').split('/')[0].trim()
    : '';
  const spokenHead = spokenArtikel ? `${spokenArtikel} ${displayWord}` : displayWord;

  const badgeClass = `badge-${themeKey}`;
  const artClass =
    themeKey === 'der'
      ? 'art-der'
      : themeKey === 'die'
        ? 'art-die'
        : themeKey === 'das'
          ? 'art-das'
          : 'art-pl';

  let html = `
    <!-- HERO CARD -->
    <article class="card hero-card theme-${themeKey}">
      ${entry.inputNote ? `<div class="input-note">💡 ${escapeHtml(entry.inputNote)}</div>` : ''}

      <div class="hero-top">
        <div>
          <div class="hero-badges">
            <span class="badge ${badgeClass}">${escapeHtml(entry.wordTypeTr || entry.wordType)}${entry.noun?.genus ? ` · ${escapeHtml(entry.noun.genus)}` : ''}</span>
            ${entry.cefr ? `<span class="badge ${/^A1|A2|B1$/i.test(entry.cefr) ? `badge-${entry.cefr.toLowerCase()}` : 'badge-neutral'}">${escapeHtml(entry.cefr)}</span>` : ''}
            ${sourceLabel ? `<span class="badge badge-neutral">${escapeHtml(sourceLabel)}</span>` : ''}
          </div>

          <div class="hero-word-row">
            ${artikel ? `<span class="hero-artikel ${artClass}">${escapeHtml(artikel)}</span>` : ''}
            <span class="hero-word">${escapeHtml(displayWord)}</span>
          </div>

          ${entry.pronunciation ? `<div class="hero-pron">Okunuş: [${escapeHtml(entry.pronunciation)}]</div>` : ''}
        </div>

        <div class="hero-actions">
          <button type="button" class="action-circle ${saved ? 'saved' : ''}" id="btn-toggle-save" title="${saved ? 'Defterden çıkar' : 'Defterime kaydet'}" aria-label="Kaydet">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="${saved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
          </button>
          <button type="button" class="action-circle" id="btn-refresh-word" title="Gemini ile yeniden analiz et" aria-label="Yeniden analiz et">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
          </button>
        </div>
      </div>

      <div class="meaning-box">
        <div class="meaning-main">${escapeHtml(entry.turkishMeaning)}</div>
        ${
          entry.otherMeanings?.length
            ? `<div class="meaning-sub">Diğer anlamlar: ${escapeHtml(entry.otherMeanings.join(', '))}</div>`
            : ''
        }
      </div>

      <div class="audio-strip">
        <button type="button" class="audio-pill" data-speak="${escapeHtml(spokenHead)}">🔊 Kelimeyi Dinle</button>
        <button type="button" class="audio-pill" data-speak="${escapeHtml(spokenHead)}" data-rate="0.68">🐢 Yavaş</button>
        ${
          entry.examples?.[0]?.de
            ? `<button type="button" class="audio-pill" data-speak-seq="${escapeHtml(spokenHead)}|||${escapeHtml(entry.examples[0].de)}">▶️ Kelime + Cümle</button>`
            : ''
        }
      </div>
    </article>
  `;

  // NOUN GRAMMAR CARD
  if (entry.wordType === 'noun' && entry.noun) {
    html += `
      <article class="card">
        <h3 class="card-title">
          <span>İsim Bilgileri</span>
          <span class="card-title-sub">Artikel · Çoğul · Genitiv</span>
        </h3>
        <div class="meta-grid">
          <div class="meta-tile">
            <div class="meta-tile-label">Çoğul (Plural)</div>
            <div class="meta-tile-val">${escapeHtml(entry.noun.plural || '—')}</div>
          </div>
          <div class="meta-tile">
            <div class="meta-tile-label">Genitiv (-in hali)</div>
            <div class="meta-tile-val">${escapeHtml(entry.noun.genitiv || '—')}</div>
          </div>
        </div>
        ${
          entry.noun.artikelTip
            ? `<div class="tip-box"><strong>Artikel İpucu:</strong> ${escapeHtml(entry.noun.artikelTip)}</div>`
            : ''
        }
      </article>
    `;
  }

  // VERB GRAMMAR & CONJUGATION CARD
  if (entry.wordType === 'verb' && entry.verb) {
    const v = entry.verb;
    const flagsHtml = (v.verbFlags || [])
      .map((f) => `<span class="badge badge-neutral">${escapeHtml(f)}</span>`)
      .join('');

    html += `
      <article class="card">
        <h3 class="card-title">
          <span>Fiil Zamanları (Stammformen)</span>
          <span class="badge badge-verb">${escapeHtml(v.hilfsverb || 'haben')} ile Perfekt</span>
        </h3>

        <div class="meta-grid cols-3">
          <div class="meta-tile">
            <div class="meta-tile-label">Präsens (er/sie)</div>
            <div class="meta-tile-val">${escapeHtml(v.praesens3 || '—')}</div>
          </div>
          <div class="meta-tile highlight-praet">
            <div class="meta-tile-label">Präteritum</div>
            <div class="meta-tile-val">${escapeHtml(v.praeteritum || '—')}</div>
          </div>
          <div class="meta-tile highlight-perfekt">
            <div class="meta-tile-label">Perfekt</div>
            <div class="meta-tile-val">${escapeHtml(v.perfekt || '—')}</div>
          </div>
        </div>

        ${flagsHtml ? `<div class="hero-badges" style="margin-top:10px;margin-bottom:0">${flagsHtml}</div>` : ''}

        ${
          v.conjugation
            ? `
          <div style="margin-top:14px">
            <div class="tense-tabs" id="tense-tabs">
              <button type="button" class="tense-tab active" data-tense="praesens">Präsens</button>
              <button type="button" class="tense-tab" data-tense="praeteritum">Präteritum</button>
              <button type="button" class="tense-tab" data-tense="perfekt">Perfekt</button>
              <button type="button" class="tense-tab" data-tense="imperativ">Emir</button>
            </div>
            <div id="conj-table-wrap">${renderConjugationTable(v.conjugation, 'praesens')}</div>
          </div>
        `
            : ''
        }
      </article>
    `;
  }

  // ADJECTIVE DEGREES CARD
  if (entry.wordType === 'adjective' && entry.adjective) {
    const a = entry.adjective;
    html += `
      <article class="card">
        <h3 class="card-title">
          <span>Sıfat Dereceleri (Steigerung)</span>
        </h3>
        <div class="meta-grid cols-3">
          <div class="meta-tile">
            <div class="meta-tile-label">Positiv</div>
            <div class="meta-tile-val">${escapeHtml(a.positiv || entry.word)}</div>
          </div>
          <div class="meta-tile highlight-praet">
            <div class="meta-tile-label">Komparativ</div>
            <div class="meta-tile-val">${escapeHtml(a.komparativ || '—')}</div>
          </div>
          <div class="meta-tile highlight-perfekt">
            <div class="meta-tile-label">Superlativ</div>
            <div class="meta-tile-val">${escapeHtml(a.superlativ || '—')}</div>
          </div>
        </div>
      </article>
    `;
  }

  // COLLOCATIONS / NOMEN-VERB-VERBINDUNGEN (STAR SECTION!)
  if (entry.collocations?.length) {
    html += `
      <article class="card collocation-card">
        <h3 class="card-title">
          <span>🔗 Birlikte Kullanıldığı Kelimeler &amp; Kalıplar</span>
          <span class="card-title-sub">Kollokationen</span>
        </h3>
        <div class="collocation-list">
          ${entry.collocations
            .map(
              (c) => `
            <div class="collocation-item">
              <div class="collocation-head">
                <div class="collocation-phrase">${escapeHtml(c.phrase)}</div>
                <button type="button" class="mini-speak-btn" data-speak="${escapeHtml(c.phrase)}" title="Dinle" aria-label="Kalıbı dinle">🔊</button>
              </div>
              <div class="collocation-tr">${escapeHtml(c.turkish)}</div>
              <div class="collocation-foot">
                <span class="collocation-note">${escapeHtml(c.note || '')}</span>
                ${
                  c.partnerWord
                    ? `<button type="button" class="jump-chip" data-jump="${escapeHtml(c.partnerWord)}">→ ${escapeHtml(c.partnerWord)}</button>`
                    : ''
                }
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </article>
    `;
  }

  // REKTION (Prepositions & Cases)
  if (entry.rektion?.length) {
    html += `
      <article class="card">
        <h3 class="card-title">
          <span>Aldığı Edat &amp; Hal (Rektion)</span>
          <span class="card-title-sub">Akk / Dat</span>
        </h3>
        <div class="rektion-list">
          ${entry.rektion
            .map(
              (r) => `
            <div class="rektion-item">
              <span class="rektion-pattern">${escapeHtml(r.pattern)}</span>
              <span class="rektion-tr">${escapeHtml(r.turkish)}</span>
            </div>
          `
            )
            .join('')}
        </div>
      </article>
    `;
  }

  // DAILY EXAMPLES
  if (entry.examples?.length) {
    html += `
      <article class="card daily-card">
        <h3 class="card-title">
          <span>💬 Günlük Hayatta Kullanımı</span>
          <span class="card-title-sub">Sesli Dinle</span>
        </h3>
        <div class="example-list">
          ${entry.examples
            .map(
              (ex) => `
            <div class="example-item">
              <div>
                <div class="example-de">${escapeHtml(ex.de)}</div>
                <div class="example-tr">${escapeHtml(ex.tr)}</div>
              </div>
              <div style="display:flex;gap:5px;flex-shrink:0">
                <button type="button" class="mini-speak-btn" data-speak="${escapeHtml(ex.de)}" title="Cümleyi dinle" aria-label="Cümleyi dinle">🔊</button>
                <button type="button" class="mini-speak-btn" data-speak="${escapeHtml(ex.de)}" data-rate="0.7" title="Yavaş dinle" aria-label="Cümleyi yavaş dinle">🐢</button>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </article>
    `;
  }

  // USAGE TIP & SYNONYMS/ANTONYMS
  if (entry.usageTip || entry.synonyms?.length || entry.antonyms?.length) {
    html += `<article class="card">`;
    if (entry.usageTip) {
      html += `<div class="tip-box" style="margin-top:0"><strong>Türkçe Öğrenenlere İpucu:</strong> ${escapeHtml(entry.usageTip)}</div>`;
    }
    if (entry.synonyms?.length) {
      html += `
        <div style="margin-top:${entry.usageTip ? '12px' : '0'}">
          <div class="meta-tile-label" style="margin-bottom:6px">Eş Anlamlılar (Synonyme)</div>
          <div class="chip-row">
            ${entry.synonyms
              .map((s) => `<button type="button" class="word-chip" data-jump="${escapeHtml(s)}">${escapeHtml(s)}</button>`)
              .join('')}
          </div>
        </div>
      `;
    }
    if (entry.antonyms?.length) {
      html += `
        <div style="margin-top:12px">
          <div class="meta-tile-label" style="margin-bottom:6px">Zıt Anlamlılar (Antonyme)</div>
          <div class="chip-row">
            ${entry.antonyms
              .map((a) => `<button type="button" class="word-chip" data-jump="${escapeHtml(a)}">${escapeHtml(a)}</button>`)
              .join('')}
          </div>
        </div>
      `;
    }
    html += `</article>`;
  }

  // Optional on-demand Gemini button at the bottom of local dictionary results
  if (entry._isLocalDict || entry._isLiteB1) {
    html += `
      <button type="button" class="btn-secondary btn-sm" id="btn-deep-gemini" style="width:100%">
        ✨ Gemini ile Detaylandır / Örnek Cümle Gör
      </button>
    `;
  }

  els.resultContainer.innerHTML = html;
  els.resultContainer.classList.remove('hidden');

  // Bind events inside result
  const saveBtn = els.resultContainer.querySelector('#btn-toggle-save');
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      const nowSaved = toggleSaveWord(entry);
      saveBtn.classList.toggle('saved', nowSaved);
      saveBtn.querySelector('svg').setAttribute('fill', nowSaved ? 'currentColor' : 'none');
      updateSavedBadge();
      showToast(nowSaved ? 'Defterine eklendi ★' : 'Defterden çıkarıldı');
    });
  }

  const refreshBtn = els.resultContainer.querySelector('#btn-refresh-word');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      performSearch(entry.word, true);
    });
  }

  const deepGeminiBtn = els.resultContainer.querySelector('#btn-deep-gemini');
  if (deepGeminiBtn) {
    deepGeminiBtn.addEventListener('click', () => {
      performSearch(entry.word, true);
    });
  }

  const tenseTabs = els.resultContainer.querySelector('#tense-tabs');
  if (tenseTabs && entry.verb?.conjugation) {
    tenseTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.tense-tab');
      if (!tab) return;
      const tense = tab.dataset.tense;
      tenseTabs.querySelectorAll('.tense-tab').forEach((t) =>
        t.classList.toggle('active', t.dataset.tense === tense)
      );
      els.resultContainer.querySelector('#conj-table-wrap').innerHTML = renderConjugationTable(
        entry.verb.conjugation,
        tense
      );
    });
  }

  els.resultContainer.querySelectorAll('[data-speak]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rate = btn.dataset.rate ? parseFloat(btn.dataset.rate) : null;
      const ok = speakGerman(btn.dataset.speak, rate, btn);
      if (!ok) showToast('Tarayıcı sesli okumayı desteklemiyor');
    });
  });

  els.resultContainer.querySelectorAll('[data-speak-seq]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const parts = btn.dataset.speakSeq.split('|||');
      const ok = speakSequence(parts, null, btn);
      if (!ok) showToast('Tarayıcı sesli okumayı desteklemiyor');
    });
  });

  els.resultContainer.querySelectorAll('[data-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.jump;
      els.searchInput.value = target;
      els.btnClearSearch.classList.remove('hidden');
      performSearch(target, false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

function renderConjugationTable(conj, tense) {
  const data = conj?.[tense];
  if (!data) {
    return `<div style="padding:10px;color:var(--text-muted);font-size:13px">Bu zaman için çekim bulunamadı.</div>`;
  }

  const rows =
    tense === 'imperativ'
      ? [
          ['du', data.du],
          ['ihr', data.ihr],
          ['Sie', data.Sie]
        ]
      : [
          ['ich', data.ich],
          ['du', data.du],
          ['er / sie / es', data.er_sie_es],
          ['wir', data.wir],
          ['ihr', data.ihr],
          ['sie / Sie', data.sie_Sie]
        ];

  return `
    <table class="conj-table">
      <tbody>
        ${rows
          .filter(([, val]) => val)
          .map(
            ([pron, val]) => `
          <tr>
            <td>${escapeHtml(pron)}</td>
            <td>${escapeHtml(val)}</td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

/* ==================== HOME STARTERS (ROTATING GOETHE B1) ==================== */
function getThemeColorVar(themeKey) {
  const map = {
    der: 'var(--der)',
    die: 'var(--die)',
    das: 'var(--das)',
    pl: 'var(--pl)',
    verb: 'var(--verb)',
    adj: 'var(--adj)',
    adv: 'var(--adv)',
    prep: 'var(--prep)',
    conj: 'var(--conj)',
    subj: 'var(--subj)',
    pron: 'var(--pron)',
    part: 'var(--part)',
    interj: 'var(--interj)',
    num: 'var(--num)'
  };
  return map[themeKey] || 'var(--primary)';
}

function renderStarterGrid(rotate = false) {
  const prevWords = rotate ? currentStarters.map((w) => w.word) : [];
  currentStarters = pickRotatingB1Samples
    ? pickRotatingB1Samples(8, prevWords)
    : STARTER_WORDS;

  els.starterGrid.innerHTML = currentStarters
    .map((item) => {
      const themeKey = getThemeKey(item);
      const colorVar = getThemeColorVar(themeKey);

      const head =
        item.wordType === 'noun' && item.noun?.artikel
          ? `<span style="color:${colorVar}">${escapeHtml(item.noun.artikel)}</span> ${escapeHtml(stripLeadingArtikel(item.word, item.noun.artikel))}`
          : `<span style="color:${colorVar}">${escapeHtml(item.word)}</span>`;

      const sub =
        item.wordType === 'verb' && item.verb
          ? `${item.verb.praeteritum} · ${item.verb.perfekt}`
          : item.collocations?.[0]?.phrase || item.wordTypeTr || '';

      return `
      <button type="button" class="starter-tile" style="border-left:3px solid ${colorVar}" data-starter="${escapeHtml(item.word)}">
        <div class="starter-head">${head}</div>
        <div class="starter-tr">${escapeHtml(item.turkishMeaning)}</div>
        ${sub ? `<div class="starter-col">${escapeHtml(sub)}</div>` : ''}
      </button>
    `;
    })
    .join('');

  els.starterGrid.querySelectorAll('.starter-tile').forEach((tile) => {
    tile.addEventListener('click', () => {
      const word = tile.dataset.starter;
      els.searchInput.value = word;
      els.btnClearSearch.classList.remove('hidden');
      performSearch(word, false);
    });
  });
}

function renderRecentHistory() {
  const history = getHistory();
  els.recentSection.classList.toggle('hidden', history.length === 0);
  if (!history.length) return;

  els.recentChips.innerHTML = history
    .map((h) => `<button type="button" class="word-chip" data-hist="${escapeHtml(h)}">${escapeHtml(h)}</button>`)
    .join('');

  els.recentChips.querySelectorAll('.word-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const w = chip.dataset.hist;
      els.searchInput.value = w;
      els.btnClearSearch.classList.remove('hidden');
      performSearch(w, false);
    });
  });
}

/* ==================== GOETHE B1 OFFLINE TAB ==================== */
const B1_LETTERS = ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','Z'];

function getB1FirstLetter(word) {
  const clean = String(word || '')
    .trim()
    .replace(/^(sich|ein)\s+/i, '')
    .toUpperCase();
  const ch = clean.charAt(0);
  if (ch === 'Ä') return 'A';
  if (ch === 'Ö') return 'O';
  if (ch === 'Ü') return 'U';
  return ch;
}

function getB1ThemeAndLabel(raw) {
  const [, type, artOrForms] = raw;
  if (type === 'n') {
    const a = (artOrForms || '').toLowerCase();
    if (a === 'der') return { theme: 'der', badge: 'der', badgeClass: 'badge-der' };
    if (a === 'die') return { theme: 'die', badge: 'die', badgeClass: 'badge-die' };
    if (a === 'das') return { theme: 'das', badge: 'das', badgeClass: 'badge-das' };
    if (a === 'der/die' || a === 'der/das') return { theme: 'der', badge: artOrForms, badgeClass: 'badge-der' };
    return { theme: 'pl', badge: artOrForms || 'Pl.', badgeClass: 'badge-pl' };
  }
  if (type === 'v') return { theme: 'verb', badge: 'Fiil', badgeClass: 'badge-verb' };
  if (type === 'a') return { theme: 'adj', badge: 'Sıfat', badgeClass: 'badge-adj' };
  if (type === 'd') return { theme: 'adv', badge: 'Zarf', badgeClass: 'badge-adv' };
  if (type === 'p') return { theme: 'prep', badge: 'Edat', badgeClass: 'badge-prep' };
  if (type === 'c') return { theme: 'conj', badge: 'Bağlaç', badgeClass: 'badge-conj' };
  if (type === 's') return { theme: 'subj', badge: 'Yan Cümle', badgeClass: 'badge-subj' };
  if (type === 'r') return { theme: 'pron', badge: 'Zamir', badgeClass: 'badge-pron' };
  if (type === 'k') return { theme: 'part', badge: 'Partikel', badgeClass: 'badge-part' };
  if (type === 'i') return { theme: 'interj', badge: 'Ünlem', badgeClass: 'badge-interj' };
  if (type === 'm') return { theme: 'num', badge: 'Sayı', badgeClass: 'badge-num' };
  return { theme: 'other', badge: 'Diğer', badgeClass: 'badge-other' };
}

// Pre-index unified Goethe A1-B1 pool once so typing/filtering never allocates thousands of lowercase strings per keystroke
function getB1Index() {
  if (b1IndexCache) return b1IndexCache;
  const rawList = WK.OFFLINE_POOL || WK.B1_RAW || [];
  b1IndexCache = rawList.map((item) => {
    const [word, type, artOrForms, plural, defaultTr, example, cefr] = item;
    const key = word.toLowerCase();
    const artLower = (artOrForms || '').toLowerCase();
    const { theme, badge, badgeClass } = getB1ThemeAndLabel(item);
    let speakHead = word;
    if (type === 'n' && artLower) {
      if (artLower === 'der' || artLower === 'die' || artLower === 'das') {
        speakHead = `${artOrForms} ${word}`;
      } else if (artLower === 'die (pl.)') {
        speakHead = `die ${word}`;
      } else if (artLower.includes('/')) {
        speakHead = `${artOrForms.split('/')[0]} ${word}`;
      }
    }
    const lvl = cefr || 'B1';

    return {
      word,
      type,
      artOrForms: artOrForms || '',
      artLower,
      plural: plural || '',
      defaultTr: defaultTr || '',
      defaultTrLower: (defaultTr || '').toLowerCase(),
      example: example || '',
      exampleLower: (example || '').toLowerCase(),
      cefr: lvl,
      cefrClass: `badge-${lvl.toLowerCase()}`,
      key,
      firstLetter: getB1FirstLetter(word),
      theme,
      badge,
      badgeClass,
      speakHead
    };
  });
  return b1IndexCache;
}

function renderB1AlphaBar() {
  const buttons = [
    `<button type="button" class="alpha-btn ${b1LetterFilter === 'all' ? 'active' : ''}" data-letter="all">Tümü</button>`,
    ...B1_LETTERS.map(
      (l) => `<button type="button" class="alpha-btn ${b1LetterFilter === l ? 'active' : ''}" data-letter="${l}">${l}</button>`
    )
  ];
  els.b1AlphaBar.innerHTML = buttons.join('');
}

function renderB1List() {
  const index = getB1Index();
  const customMap = getB1CustomMap();
  const q = (els.b1SearchInput.value || '').trim().toLowerCase();

  let learnedTotal = 0;
  let levelPoolTotal = 0;
  const filtered = [];

  for (let i = 0; i < index.length; i++) {
    const row = index[i];
    // Mutually exclusive CEFR level filter: A1 only, A2 only, B1 only, or all combined
    if (b1LevelFilter !== 'all' && row.cefr !== b1LevelFilter) continue;
    levelPoolTotal += 1;

    const custom = customMap[row.key];
    const learned = Boolean(custom?.learned);
    if (learned) learnedTotal += 1;

    if (b1LetterFilter !== 'all' && row.firstLetter !== b1LetterFilter) {
      continue;
    }

    if (b1TypeFilter === 'der' || b1TypeFilter === 'die' || b1TypeFilter === 'das') {
      if (row.type !== 'n') continue;
      const matchesArt =
        row.artLower === b1TypeFilter ||
        row.artLower.split('/').includes(b1TypeFilter) ||
        (b1TypeFilter === 'die' && row.artLower === 'die (pl.)');
      if (!matchesArt) continue;
    } else if (
      b1TypeFilter === 'v' ||
      b1TypeFilter === 'a' ||
      b1TypeFilter === 'd' ||
      b1TypeFilter === 'p' ||
      b1TypeFilter === 'c' ||
      b1TypeFilter === 's' ||
      b1TypeFilter === 'r' ||
      b1TypeFilter === 'k' ||
      b1TypeFilter === 'i' ||
      b1TypeFilter === 'm'
    ) {
      if (row.type !== b1TypeFilter) continue;
    } else if (b1TypeFilter === 'learned') {
      if (!learned) continue;
    } else if (b1TypeFilter === 'todo') {
      if (learned) continue;
    }

    if (q) {
      const customTrLower = custom?.tr ? custom.tr.toLowerCase() : '';
      const noteLower = custom?.note ? custom.note.toLowerCase() : '';
      if (
        !row.key.includes(q) &&
        !(customTrLower.includes(q) || row.defaultTrLower.includes(q)) &&
        !noteLower.includes(q) &&
        !row.exampleLower.includes(q)
      ) {
        continue;
      }
    }

    filtered.push(row);
  }

  const levelLabel = b1LevelFilter === 'all' ? 'Goethe A1–B1' : `Goethe ${b1LevelFilter}`;
  els.b1CountLabel.textContent = `${filtered.length} / ${levelPoolTotal} ${levelLabel} kelime · ${learnedTotal} öğrenildi (Çevrimdışı)`;

  if (!filtered.length) {
    els.b1List.innerHTML = `<div class="empty-state"><strong>Eşleşen kelime bulunamadı</strong>Farklı bir seviye, harf, filtre veya arama kelimesi deneyebilirsin.</div>`;
    els.btnB1More.classList.add('hidden');
    return;
  }

  const visible = filtered.slice(0, b1PageLimit);
  els.b1List.innerHTML = visible
    .map((row) => {
      const custom = customMap[row.key] || null;
      const effectiveTr = custom?.tr !== undefined && custom.tr !== '' ? custom.tr : row.defaultTr;
      const hasCustomTr = Boolean(custom?.tr && custom.tr !== row.defaultTr);
      const note = custom?.note || '';
      const learned = Boolean(custom?.learned);
      const isEditing = b1EditingKey === row.key;

      return `
        <article class="b1-card t-${row.theme} ${learned ? 'is-learned' : ''}" data-b1-key="${escapeHtml(row.key)}">
          <div class="b1-top">
            <div style="min-width:0;flex:1">
              <div class="b1-word-row">
                <span class="badge ${row.badgeClass}">${escapeHtml(row.badge)}</span>
                <span>${escapeHtml(row.type === 'n' ? stripLeadingArtikel(row.word, row.artOrForms) : row.word)}</span>
                <span class="badge ${row.cefrClass}">${escapeHtml(row.cefr)}</span>
                ${row.type === 'n' && row.plural ? `<span class="b1-plural">${escapeHtml(row.plural)}</span>` : ''}
              </div>
              ${row.type === 'v' && row.artOrForms ? `<div class="b1-forms">${escapeHtml(row.artOrForms)}</div>` : ''}
              <div class="b1-tr-row">
                <span>${escapeHtml(effectiveTr)}</span>
                ${hasCustomTr ? `<span class="b1-custom-tag">Kendi anlamın</span>` : ''}
              </div>
              ${note ? `<div class="b1-note">📝 ${escapeHtml(note)}</div>` : ''}
            </div>

            <div class="b1-actions">
              <button type="button" class="mini-speak-btn" data-b1-speak="${escapeHtml(row.speakHead)}" title="Sesli dinle" aria-label="Dinle">🔊</button>
              <button type="button" class="mini-speak-btn" data-b1-edit="${escapeHtml(row.key)}" title="Türkçe anlamını düzenle / not ekle" aria-label="Düzenle">✏️</button>
              <button type="button" class="mini-speak-btn ${learned ? 'learned-on' : ''}" data-b1-learn="${escapeHtml(row.key)}" title="Öğrendim olarak işaretle" aria-label="Öğrendim">✓</button>
              <button type="button" class="mini-speak-btn" data-b1-ai="${escapeHtml(row.word)}" title="Detaylı analiz (kalıplar ve çekimler)" aria-label="Detaylı analiz">✨</button>
            </div>
          </div>

          ${
            row.example
              ? `
            <div class="b1-example">
              <span>${escapeHtml(row.example)}</span>
              <button type="button" class="mini-speak-btn" data-b1-speak="${escapeHtml(row.example)}" title="Cümleyi dinle" aria-label="Cümleyi dinle">🔊</button>
            </div>
          `
              : ''
          }

          ${
            isEditing
              ? `
            <div class="b1-editor">
              <input type="text" data-b1-edit-tr value="${escapeHtml(effectiveTr)}" placeholder="Türkçe anlamı..." />
              <input type="text" data-b1-edit-note value="${escapeHtml(note)}" placeholder="Kendi notun / kalıp (isteğe bağlı)..." />
              <div class="b1-editor-btns">
                <button type="button" class="btn-ghost btn-sm" data-b1-cancel>İptal</button>
                <button type="button" class="btn-primary btn-sm" data-b1-save-edit="${escapeHtml(row.key)}">Kaydet</button>
              </div>
            </div>
          `
              : ''
          }
        </article>
      `;
    })
    .join('');

  const remaining = filtered.length - visible.length;
  if (remaining > 0) {
    els.btnB1More.textContent = `Daha Fazla Göster (${remaining} kelime daha)`;
    els.btnB1More.classList.remove('hidden');
  } else {
    els.btnB1More.classList.add('hidden');
  }
}

/* ==================== LANGENSCHEIDT DAF OFFLINE TAB ==================== */
const LG_LETTERS_LIST = ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z'];
const LG_DATA_VERSION = '18';

function getA1B1TrMap() {
  if (a1B1TrMapCache) return a1B1TrMapCache;
  a1B1TrMapCache = new Map();
  const pool = WK.OFFLINE_POOL || WK.B1_RAW || [];
  for (let i = 0; i < pool.length; i++) {
    const r = pool[i];
    if (r[0] && r[4]) {
      const k = String(r[0]).toLowerCase();
      if (!a1B1TrMapCache.has(k)) a1B1TrMapCache.set(k, r[4]);
    }
  }
  return a1B1TrMapCache;
}

function loadLgLetter(letter) {
  const L = String(letter || 'A').toUpperCase();
  if (!LG_LETTERS_LIST.includes(L)) return Promise.resolve([]);
  if (lgLoadedIndex[L]) return Promise.resolve(lgLoadedIndex[L]);
  if (lgLoadPromises[L]) return lgLoadPromises[L];

  WK.LG_LETTERS = WK.LG_LETTERS || {};

  const buildIndex = () => {
    const rawList = WK.LG_LETTERS[L] || [];
    const trMap = getA1B1TrMap();
    lgLoadedIndex[L] = rawList.map((item) => {
      const [word, type, artOrForms, plural, defDe, exampleDe, embeddedTr] = item;
      const key = String(word || '').toLowerCase();
      const artLower = (artOrForms || '').toLowerCase();
      const { theme, badge, badgeClass } = getB1ThemeAndLabel(item);
      let speakHead = word;
      if (type === 'n' && artLower) {
        if (artLower === 'der' || artLower === 'die' || artLower === 'das') {
          speakHead = `${artOrForms} ${word}`;
        } else if (artLower === 'die (pl.)') {
          speakHead = `die ${word}`;
        } else if (artLower.includes('/')) {
          speakHead = `${artOrForms.split('/')[0]} ${word}`;
        }
      }
      const matchedTr = embeddedTr || trMap.get(key) || '';
      return {
        word,
        type,
        artOrForms: artOrForms || '',
        artLower,
        plural: plural || '',
        defDe: defDe || '',
        defDeLower: (defDe || '').toLowerCase(),
        example: exampleDe || '',
        exampleLower: (exampleDe || '').toLowerCase(),
        matchedTr,
        matchedTrLower: matchedTr.toLowerCase(),
        key,
        theme,
        badge,
        badgeClass,
        speakHead
      };
    });
    return lgLoadedIndex[L];
  };

  if (WK.LG_LETTERS[L]) {
    return Promise.resolve(buildIndex());
  }

  lgLoadPromises[L] = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = `./data/lg/${L.toLowerCase()}.js?v=${LG_DATA_VERSION}`;
    script.async = true;
    script.onload = () => {
      delete lgLoadPromises[L];
      resolve(buildIndex());
    };
    script.onerror = () => {
      delete lgLoadPromises[L];
      resolve([]);
    };
    document.head.appendChild(script);
  });

  return lgLoadPromises[L];
}

function lgRowToEntry(row) {
  const customMap = getLgCustomMap();
  const custom = customMap[row.key] || null;
  const tr = custom?.tr || row.matchedTr || '';
  const typeMap = {
    n: ['noun', 'İsim'],
    v: ['verb', 'Fiil'],
    a: ['adjective', 'Sıfat'],
    d: ['adverb', 'Zarf'],
    p: ['preposition', 'Edat'],
    c: ['conjunction', 'Bağlaç'],
    s: ['subjunction', 'Yan Cümle Bağlacı'],
    r: ['pronoun', 'Zamir'],
    k: ['particle', 'Vurgu / Edatcık'],
    i: ['interjection', 'Ünlem'],
    m: ['numeral', 'Sayı'],
    o: ['other', 'Diğer']
  };
  const genusMap = {
    der: 'Maskulin (Eril)',
    die: 'Feminin (Dişil)',
    das: 'Neutrum (Nötr)',
    'die (Pl.)': 'Plural (Çoğul)',
    'der/die': 'Maskulin / Feminin',
    'der/das': 'Maskulin / Neutrum'
  };
  const [wordType, wordTypeTr] = typeMap[row.type] || ['other', 'Diğer'];

  let nounObj = null;
  let verbObj = null;
  if (wordType === 'noun') {
    const art = row.artOrForms || '';
    const pl = row.plural || '—';
    nounObj = {
      artikel: art,
      genus: genusMap[art] || '',
      plural: pl,
      genitiv: '—',
      artikelTip: ''
    };
  } else if (wordType === 'verb' && row.artOrForms) {
    const parts = String(row.artOrForms).split('·').map((s) => s.trim());
    const perfekt = parts.find((p) => /^(hat|ist)\b/i.test(p)) || parts[parts.length - 1] || '';
    verbObj = {
      infinitiv: row.word,
      praesens3: parts.length >= 3 ? parts[0] : '',
      praeteritum: parts.length >= 2 ? parts[parts.length - 2] : '',
      perfekt,
      hilfsverb: /^ist\b/i.test(perfekt) ? 'sein' : 'haben',
      partizip2: perfekt.replace(/^(hat|ist|hat\/ist|ist\/hat)\s+(sich\s+)?/i, ''),
      verbFlags: [],
      conjugation: null
    };
  }

  return {
    word: row.word,
    wordType,
    wordTypeTr,
    cefr: 'DaF',
    pronunciation: '',
    turkishMeaning: tr || row.defDe || row.word,
    otherMeanings: tr && row.defDe ? [`Langenscheidt (DE): ${row.defDe}`] : [],
    inputNote: '',
    noun: nounObj,
    verb: verbObj,
    adjective: null,
    collocations: [],
    rektion: [],
    examples: row.example ? [{ de: row.example, tr: '' }] : [],
    synonyms: [],
    antonyms: [],
    usageTip: custom?.note || (tr ? '' : 'Türkçe detaylı analiz ve kalıplar için aşağıdaki ✨ Gemini butonuna dokunabilirsin.'),
    _isLiteB1: true,
    _isLocalDict: true
  };
}

async function findLangenscheidtWord(query) {
  const clean = String(query || '')
    .trim()
    .toLowerCase()
    .replace(/^(der|die|das|ein|eine)\s+/i, '')
    .replace(/\s+/g, ' ');
  if (!clean) return null;
  const letter = getB1FirstLetter(clean);
  if (!LG_LETTERS_LIST.includes(letter)) return null;
  const list = await loadLgLetter(letter);
  const match = list.find((r) => {
    const k = String(r.word || '').toLowerCase();
    return k === clean || k.replace(/^sich\s+/, '') === clean;
  });
  return match ? lgRowToEntry(match) : null;
}

function renderLgAlphaBar() {
  const buttons = LG_LETTERS_LIST.map(
    (l) => `<button type="button" class="alpha-btn ${lgLetterFilter === l ? 'active' : ''}" data-lgletter="${l}">${l}</button>`
  );
  els.lgAlphaBar.innerHTML = buttons.join('');
}

function matchesLgFilterAndQuery(row, custom, q) {
  const learned = Boolean(custom?.learned);
  if (lgTypeFilter === 'der' || lgTypeFilter === 'die' || lgTypeFilter === 'das') {
    if (row.type !== 'n') return false;
    const matchesArt =
      row.artLower === lgTypeFilter ||
      row.artLower.split('/').includes(lgTypeFilter) ||
      (lgTypeFilter === 'die' && row.artLower === 'die (pl.)');
    if (!matchesArt) return false;
  } else if (
    lgTypeFilter === 'v' ||
    lgTypeFilter === 'a' ||
    lgTypeFilter === 'd' ||
    lgTypeFilter === 'p' ||
    lgTypeFilter === 'c' ||
    lgTypeFilter === 's' ||
    lgTypeFilter === 'r' ||
    lgTypeFilter === 'k' ||
    lgTypeFilter === 'i' ||
    lgTypeFilter === 'm'
  ) {
    if (row.type !== lgTypeFilter) return false;
  } else if (lgTypeFilter === 'learned') {
    if (!learned) return false;
  } else if (lgTypeFilter === 'todo') {
    if (learned) return false;
  }

  if (q) {
    const customTrLower = custom?.tr ? custom.tr.toLowerCase() : '';
    const noteLower = custom?.note ? custom.note.toLowerCase() : '';
    if (
      !row.key.includes(q) &&
      !row.defDeLower.includes(q) &&
      !(customTrLower.includes(q) || row.matchedTrLower.includes(q)) &&
      !noteLower.includes(q) &&
      !row.exampleLower.includes(q)
    ) {
      return false;
    }
  }
  return true;
}

async function renderLgList() {
  const targetLetter = lgLetterFilter;
  const metaTotal = WK.LG_META?.total || 0;
  const queryAtStart = (els.lgSearchInput.value || '').trim().toLowerCase();

  if (!lgLoadedIndex[targetLetter]) {
    els.lgCountLabel.textContent = `${targetLetter} harfi yükleniyor... (Toplam ${metaTotal.toLocaleString('tr-TR')} Langenscheidt madde)`;
    els.lgList.innerHTML = `<div class="lg-loading-note">📚 "${targetLetter}" harfi yükleniyor...</div>`;
    els.btnLgMore.classList.add('hidden');
  }

  const index = await loadLgLetter(targetLetter);
  if (lgLetterFilter !== targetLetter) return;

  const customMap = getLgCustomMap();
  const q = (els.lgSearchInput.value || '').trim().toLowerCase();
  if (q !== queryAtStart) return;

  let learnedInLetter = 0;
  let filtered = [];

  for (let i = 0; i < index.length; i++) {
    const row = index[i];
    const custom = customMap[row.key];
    if (custom?.learned) learnedInLetter += 1;
    if (matchesLgFilterAndQuery(row, custom, q)) {
      filtered.push(row);
    }
  }

  let scopeLabel = `(${targetLetter})`;
  if (q && filtered.length === 0) {
    // Önce zaten yüklü olan tüm harflerde ara (Türkçe anlam ararken harfi zorla değiştirme)
    const crossMatches = [];
    for (const loadedL of Object.keys(lgLoadedIndex)) {
      if (loadedL === targetLetter) continue;
      const list = lgLoadedIndex[loadedL] || [];
      for (let i = 0; i < list.length; i++) {
        const row = list[i];
        if (matchesLgFilterAndQuery(row, customMap[row.key], q)) {
          crossMatches.push(row);
        }
      }
    }
    if (crossMatches.length > 0) {
      filtered = crossMatches;
      scopeLabel = '(yüklü harflerde)';
    } else {
      // Başka harfte Almanca kelime başlangıcı eşleşiyor mu kontrol et
      const first = getB1FirstLetter(q);
      if (LG_LETTERS_LIST.includes(first) && first !== targetLetter && !lgLoadedIndex[first]) {
        const altList = await loadLgLetter(first);
        if (lgLetterFilter !== targetLetter || (els.lgSearchInput.value || '').trim().toLowerCase() !== q) return;
        const prefixMatches = altList.filter((row) => {
          const cleanKey = row.key.replace(/^sich\s+/, '');
          return (row.key.startsWith(q) || cleanKey.startsWith(q)) && matchesLgFilterAndQuery(row, customMap[row.key], q);
        });
        if (prefixMatches.length > 0) {
          filtered = prefixMatches;
          scopeLabel = `(${first})`;
        }
      }
    }
  }

  const totalText = metaTotal ? ` · Havuz: ${metaTotal.toLocaleString('tr-TR')}` : '';
  els.lgCountLabel.textContent = `${filtered.length} / ${index.length} ${scopeLabel} · ${learnedInLetter} öğrenildi${totalText}`;

  if (!filtered.length) {
    els.lgList.innerHTML = `<div class="empty-state"><strong>"${escapeHtml(targetLetter)}" harfinde eşleşen kelime yok</strong>Farklı bir harf, tür filtresi veya arama terimi deneyebilirsin.</div>`;
    els.btnLgMore.classList.add('hidden');
    return;
  }

  const visible = filtered.slice(0, lgPageLimit);
  els.lgList.innerHTML = visible
    .map((row) => {
      const custom = customMap[row.key] || null;
      const effectiveTr = custom?.tr !== undefined && custom.tr !== '' ? custom.tr : row.matchedTr;
      const hasCustomTr = Boolean(custom?.tr);
      const note = custom?.note || '';
      const learned = Boolean(custom?.learned);
      const isEditing = lgEditingKey === row.key;

      return `
        <article class="b1-card t-${row.theme} ${learned ? 'is-learned' : ''}" data-lg-key="${escapeHtml(row.key)}">
          <div class="b1-top">
            <div style="min-width:0;flex:1">
              <div class="b1-word-row">
                <span class="badge ${row.badgeClass}">${escapeHtml(row.badge)}</span>
                <span>${escapeHtml(row.type === 'n' ? stripLeadingArtikel(row.word, row.artOrForms) : row.word)}</span>
                ${row.type === 'n' && row.plural ? `<span class="b1-plural">${escapeHtml(row.plural)}</span>` : ''}
              </div>
              ${row.type === 'v' && row.artOrForms ? `<div class="b1-forms">${escapeHtml(row.artOrForms)}</div>` : ''}
              ${
                effectiveTr
                  ? `<div class="b1-tr-row"><span>${escapeHtml(effectiveTr)}</span>${hasCustomTr ? `<span class="b1-custom-tag">Kendi anlamın</span>` : ''}</div>`
                  : ''
              }
              ${
                row.defDe
                  ? `<div class="lg-def"><span class="lg-def-badge">DE</span>${escapeHtml(row.defDe)}</div>`
                  : ''
              }
              ${note ? `<div class="b1-note">📝 ${escapeHtml(note)}</div>` : ''}
            </div>

            <div class="b1-actions">
              <button type="button" class="mini-speak-btn" data-lg-speak="${escapeHtml(row.speakHead)}" title="Sesli dinle" aria-label="Dinle">🔊</button>
              <button type="button" class="mini-speak-btn" data-lg-edit="${escapeHtml(row.key)}" title="Türkçe anlamını yaz / not ekle" aria-label="Düzenle">✏️</button>
              <button type="button" class="mini-speak-btn ${learned ? 'learned-on' : ''}" data-lg-learn="${escapeHtml(row.key)}" title="Öğrendim olarak işaretle" aria-label="Öğrendim">✓</button>
              <button type="button" class="mini-speak-btn" data-lg-ai="${escapeHtml(row.word)}" title="Gemini ile detaylı Türkçe analiz" aria-label="Detaylı analiz">✨</button>
            </div>
          </div>

          ${
            row.example
              ? `
            <div class="b1-example">
              <span>${escapeHtml(row.example)}</span>
              <button type="button" class="mini-speak-btn" data-lg-speak="${escapeHtml(row.example)}" title="Örneği dinle" aria-label="Örneği dinle">🔊</button>
            </div>
          `
              : ''
          }

          ${
            isEditing
              ? `
            <div class="b1-editor">
              <input type="text" data-lg-edit-tr value="${escapeHtml(effectiveTr)}" placeholder="Türkçe anlamı yaz..." />
              <input type="text" data-lg-edit-note value="${escapeHtml(note)}" placeholder="Kendi notun / kalıp (isteğe bağlı)..." />
              <div class="b1-editor-btns">
                <button type="button" class="btn-ghost btn-sm" data-lg-cancel>İptal</button>
                <button type="button" class="btn-primary btn-sm" data-lg-save-edit="${escapeHtml(row.key)}">Kaydet</button>
              </div>
            </div>
          `
              : ''
          }
        </article>
      `;
    })
    .join('');

  const remaining = filtered.length - visible.length;
  if (remaining > 0) {
    els.btnLgMore.textContent = `Daha Fazla Göster (${remaining} kelime daha)`;
    els.btnLgMore.classList.remove('hidden');
  } else {
    els.btnLgMore.classList.add('hidden');
  }
}

/* ==================== SAVED VOCABULARY TAB ==================== */
function updateSavedBadge() {
  const count = getSavedWords().length;
  els.navSavedBadge.textContent = count > 99 ? '99+' : String(count);
  els.navSavedBadge.classList.toggle('hidden', count === 0);
}

function renderSavedList() {
  const all = getSavedWords();
  const q = (els.savedFilterInput.value || '').trim().toLowerCase();

  const filtered = all.filter((item) => {
    if (savedTypeFilter === 'noun' && item.wordType !== 'noun') return false;
    if (savedTypeFilter === 'verb' && item.wordType !== 'verb') return false;
    if (savedTypeFilter === 'other' && (item.wordType === 'noun' || item.wordType === 'verb')) return false;

    if (!q) return true;
    return (
      (item.word || '').toLowerCase().includes(q) ||
      (item.turkishMeaning || '').toLowerCase().includes(q) ||
      (item.collocations || []).some((c) => (c?.phrase || '').toLowerCase().includes(q))
    );
  });

  els.savedCountLabel.textContent =
    filtered.length === all.length
      ? `${all.length} kayıtlı kelime`
      : `${filtered.length} / ${all.length} kayıtlı kelime`;

  if (!filtered.length) {
    els.savedList.innerHTML = `
      <div class="empty-state">
        <strong>${all.length ? 'Eşleşen kelime bulunamadı' : 'Defterin henüz boş'}</strong>
        ${all.length ? 'Farklı bir arama terimi veya filtre dene.' : 'Kelime aradıktan sonra sağ üstteki yer imi (🔖) simgesine dokunarak buraya kaydedebilirsin.'}
      </div>
    `;
    els.btnSavedMore.classList.add('hidden');
    return;
  }

  const visible = filtered.slice(0, savedPageLimit);
  els.savedList.innerHTML = visible
    .map((item) => {
      const themeKey = getThemeKey(item);
      const artBadge =
        item.wordType === 'noun' && item.noun?.artikel
          ? `<span class="badge badge-${themeKey}">${escapeHtml(item.noun.artikel)}</span>`
          : `<span class="badge badge-${themeKey}">${escapeHtml(item.wordTypeTr || item.wordType)}</span>`;

      const meta =
        item.wordType === 'verb' && item.verb
          ? `${item.verb.praeteritum} · ${item.verb.perfekt}`
          : item.collocations?.[0]?.phrase || '';

      const displaySavedWord =
        item.wordType === 'noun' && item.noun?.artikel
          ? stripLeadingArtikel(item.word, item.noun.artikel)
          : item.word;

      return `
        <div class="saved-item" data-open-word="${escapeHtml(displaySavedWord)}">
          <div class="saved-item-main">
            <div class="saved-word-line">
              ${artBadge}
              <span>${escapeHtml(displaySavedWord)}</span>
            </div>
            <div class="saved-tr">${escapeHtml(item.turkishMeaning)}</div>
            ${meta ? `<div class="saved-meta">${escapeHtml(meta)}</div>` : ''}
          </div>
          <div style="display:flex;gap:6px">
            <button type="button" class="mini-speak-btn" data-saved-speak="${escapeHtml(formatHistoryLabel(item))}" aria-label="Dinle">🔊</button>
            <button type="button" class="mini-speak-btn danger-text" data-saved-del="${escapeHtml(item.word)}" aria-label="Sil">✕</button>
          </div>
        </div>
      `;
    })
    .join('');

  const remaining = filtered.length - visible.length;
  if (remaining > 0) {
    els.btnSavedMore.textContent = `Daha Fazla Göster (${remaining} kelime daha)`;
    els.btnSavedMore.classList.remove('hidden');
  } else {
    els.btnSavedMore.classList.add('hidden');
  }
}

/* ==================== SETTINGS & API SETUP ==================== */
function updateApiStatusUi() {
  const settings = getSettings();
  const hasKey = Boolean(settings.apiKey && settings.apiKey.trim());
  const activeModel = getActiveModel(settings);

  els.apiKeyBanner.classList.toggle('hidden', hasKey);
  els.apiStatusBadge.textContent = hasKey
    ? `Gemini (${activeModel})`
    : 'Demo Modu';
  els.apiStatusBadge.classList.toggle('connected', hasKey);

  els.settingsKeyStatus.textContent = hasKey ? 'Bağlı' : 'Bağlı değil';
  els.settingsKeyStatus.classList.toggle('ok', hasKey);
}

function populateModelSelect(models, currentValue) {
  const filtered = (models || []).filter((m) => m && !isLegacyModel(m));
  const known = new Set(['auto', ...filtered, DEFAULT_MODEL]);
  const optionsHtml = [
    `<option value="auto">Otomatik (En uygun ücretsiz Flash model)</option>`,
    ...Array.from(known)
      .filter((m) => m !== 'auto')
      .map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`)
  ].join('');
  els.selectModel.innerHTML = optionsHtml;
  const targetVal = known.has(currentValue) ? currentValue : 'auto';
  els.selectModel.value = targetVal;
}

function renderStorageStats() {
  const { savedCount, cachedCount } = getStorageStats();
  els.storageStats.textContent = `Defterde ${savedCount} kelime · Offline önbellekte ${cachedCount} kelime kayıtlı.`;
}

function showTestFeedback(text, isOk) {
  els.apiTestFeedback.textContent = text;
  els.apiTestFeedback.classList.remove('hidden', 'ok', 'err');
  els.apiTestFeedback.classList.add(isOk ? 'ok' : 'err');
}

/* ==================== BOOTSTRAP ==================== */
function init() {
  const settings = getSettings();
  applyTheme(settings.theme);

  // Fill settings fields (settings are already migrated from legacy 2.5 models on startup)
  els.inputApiKey.value = settings.apiKey || '';
  els.selectSpeechRate.value = String(settings.speechRate || 0.92);
  if (settings.model) {
    if (!els.selectModel.querySelector(`option[value="${CSS.escape(settings.model)}"]`)) {
      populateModelSelect([settings.model], settings.model);
    } else {
      els.selectModel.value = settings.model;
    }
  }

  updateApiStatusUi();
  updateSavedBadge();
  renderStarterGrid(false);
  renderRecentHistory();
  renderStorageStats();
  renderB1AlphaBar();
  renderLgAlphaBar();
  // B1 and Langenscheidt lists render lazily when opened so startup stays instant

  // Navigation
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Topbar Settings icon button (toggles settings <-> last active tab)
  if (els.btnOpenSettings) {
    els.btnOpenSettings.addEventListener('click', () => {
      switchTab(currentTab === 'settings' ? lastNonSettingsTab : 'settings');
    });
  }

  // Theme toggle
  els.btnTheme.addEventListener('click', () => {
    const next = getSettings().theme === 'dark' ? 'light' : 'dark';
    saveSettings({ theme: next });
    applyTheme(next);
  });

  // Search form
  els.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    performSearch(els.searchInput.value, false);
    els.searchInput.blur();
  });

  els.searchInput.addEventListener('input', () => {
    const hasVal = els.searchInput.value.length > 0;
    els.btnClearSearch.classList.toggle('hidden', !hasVal);
    if (!hasVal) {
      cancelActiveSearch();
      els.resultContainer.classList.add('hidden');
      els.errorState.classList.add('hidden');
      els.homePanel.classList.remove('hidden');
    }
  });

  els.btnClearSearch.addEventListener('click', () => {
    cancelActiveSearch();
    els.searchInput.value = '';
    els.btnClearSearch.classList.add('hidden');
    els.resultContainer.classList.add('hidden');
    els.errorState.classList.add('hidden');
    els.homePanel.classList.remove('hidden');
    els.searchInput.focus();
  });

  els.btnCancelSearch.addEventListener('click', () => {
    cancelActiveSearch();
    if (!currentEntry) {
      els.homePanel.classList.remove('hidden');
    } else {
      els.resultContainer.classList.remove('hidden');
    }
    showToast('İstek iptal edildi');
  });

  els.btnGoSettings.addEventListener('click', () => switchTab('settings'));
  els.btnErrorSettings.addEventListener('click', () => switchTab('settings'));
  els.btnRetrySearch.addEventListener('click', () => performSearch(lastQuery, true));

  els.btnClearHistory.addEventListener('click', () => {
    clearHistory();
    renderRecentHistory();
    showToast('Arama geçmişi temizlendi');
  });

  els.btnShuffleStarters.addEventListener('click', () => {
    renderStarterGrid(true);
  });

  // B1 / A1-B1 tab events (debounced search + level filter + paginated rendering)
  const debouncedB1Render = debounce(() => {
    b1PageLimit = 40;
    renderB1List();
  }, 150);

  els.b1SearchInput.addEventListener('input', debouncedB1Render);

  els.b1LevelFilters.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    b1LevelFilter = pill.dataset.b1level;
    b1PageLimit = 40;
    els.b1LevelFilters.querySelectorAll('.filter-pill').forEach((p) =>
      p.classList.toggle('active', p.dataset.b1level === b1LevelFilter)
    );
    renderB1List();
  });

  els.b1AlphaBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.alpha-btn');
    if (!btn) return;
    b1LetterFilter = btn.dataset.letter;
    b1PageLimit = 40;
    renderB1AlphaBar();
    renderB1List();
  });

  els.b1TypeFilters.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    b1TypeFilter = pill.dataset.b1type;
    b1PageLimit = 40;
    els.b1TypeFilters.querySelectorAll('.filter-pill').forEach((p) =>
      p.classList.toggle('active', p.dataset.b1type === b1TypeFilter)
    );
    renderB1List();
  });

  els.btnB1More.addEventListener('click', () => {
    b1PageLimit += 50;
    renderB1List();
  });

  els.b1List.addEventListener('click', (e) => {
    const speakBtn = e.target.closest('[data-b1-speak]');
    if (speakBtn) {
      const ok = speakGerman(speakBtn.dataset.b1Speak, null, speakBtn);
      if (!ok) showToast('Tarayıcı sesli okumayı desteklemiyor');
      return;
    }

    const editBtn = e.target.closest('[data-b1-edit]');
    if (editBtn) {
      const k = editBtn.dataset.b1Edit;
      b1EditingKey = b1EditingKey === k ? null : k;
      renderB1List();
      const input = els.b1List.querySelector('[data-b1-edit-tr]');
      if (input) input.focus();
      return;
    }

    if (e.target.closest('[data-b1-cancel]')) {
      b1EditingKey = null;
      renderB1List();
      return;
    }

    const saveEditBtn = e.target.closest('[data-b1-save-edit]');
    if (saveEditBtn) {
      const k = saveEditBtn.dataset.b1SaveEdit;
      const card = saveEditBtn.closest('.b1-card');
      const trVal = card.querySelector('[data-b1-edit-tr]').value.trim();
      const noteVal = card.querySelector('[data-b1-edit-note]').value.trim();
      saveB1Custom(k, { tr: trVal, note: noteVal });
      b1EditingKey = null;
      renderB1List();
      showToast('Türkçe anlam kaydedildi ✓');
      return;
    }

    const learnBtn = e.target.closest('[data-b1-learn]');
    if (learnBtn) {
      const k = learnBtn.dataset.b1Learn;
      const prev = Boolean(getB1CustomMap()[k]?.learned);
      saveB1Custom(k, { learned: !prev });
      renderB1List();
      showToast(!prev ? 'Öğrenildi olarak işaretlendi ✓' : 'İşaret kaldırıldı');
      return;
    }

    const aiBtn = e.target.closest('[data-b1-ai]');
    if (aiBtn) {
      openWordFromAnywhere(aiBtn.dataset.b1Ai);
    }
  });

  // Langenscheidt Sözlük tab events (debounced search without forcing letter switch on Turkish meanings)
  const debouncedLgRender = debounce(() => {
    lgPageLimit = 40;
    renderLgList();
  }, 160);

  els.lgSearchInput.addEventListener('input', debouncedLgRender);

  els.lgAlphaBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.alpha-btn');
    if (!btn) return;
    lgLetterFilter = btn.dataset.lgletter;
    lgPageLimit = 40;
    els.lgSearchInput.value = '';
    renderLgAlphaBar();
    renderLgList();
  });

  els.lgTypeFilters.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    lgTypeFilter = pill.dataset.lgtype;
    lgPageLimit = 40;
    els.lgTypeFilters.querySelectorAll('.filter-pill').forEach((p) =>
      p.classList.toggle('active', p.dataset.lgtype === lgTypeFilter)
    );
    renderLgList();
  });

  els.btnLgMore.addEventListener('click', () => {
    lgPageLimit += 50;
    renderLgList();
  });

  els.lgList.addEventListener('click', (e) => {
    const speakBtn = e.target.closest('[data-lg-speak]');
    if (speakBtn) {
      const ok = speakGerman(speakBtn.dataset.lgSpeak, null, speakBtn);
      if (!ok) showToast('Tarayıcı sesli okumayı desteklemiyor');
      return;
    }

    const editBtn = e.target.closest('[data-lg-edit]');
    if (editBtn) {
      const k = editBtn.dataset.lgEdit;
      lgEditingKey = lgEditingKey === k ? null : k;
      renderLgList();
      const input = els.lgList.querySelector('[data-lg-edit-tr]');
      if (input) input.focus();
      return;
    }

    if (e.target.closest('[data-lg-cancel]')) {
      lgEditingKey = null;
      renderLgList();
      return;
    }

    const saveEditBtn = e.target.closest('[data-lg-save-edit]');
    if (saveEditBtn) {
      const k = saveEditBtn.dataset.lgSaveEdit;
      const card = saveEditBtn.closest('.b1-card');
      const trVal = card.querySelector('[data-lg-edit-tr]').value.trim();
      const noteVal = card.querySelector('[data-lg-edit-note]').value.trim();
      saveLgCustom(k, { tr: trVal, note: noteVal });
      lgEditingKey = null;
      renderLgList();
      showToast('Türkçe anlam kaydedildi ✓');
      return;
    }

    const learnBtn = e.target.closest('[data-lg-learn]');
    if (learnBtn) {
      const k = learnBtn.dataset.lgLearn;
      const prev = Boolean(getLgCustomMap()[k]?.learned);
      saveLgCustom(k, { learned: !prev });
      renderLgList();
      showToast(!prev ? 'Öğrenildi olarak işaretlendi ✓' : 'İşaret kaldırıldı');
      return;
    }

    const aiBtn = e.target.closest('[data-lg-ai]');
    if (aiBtn) {
      switchTab('search');
      els.searchInput.value = aiBtn.dataset.lgAi;
      els.btnClearSearch.classList.remove('hidden');
      performSearch(aiBtn.dataset.lgAi, true);
    }
  });

  // Saved filters (debounced + event delegation + pagination)
  const debouncedSavedRender = debounce(() => {
    savedPageLimit = 40;
    renderSavedList();
  }, 150);

  els.savedFilterInput.addEventListener('input', debouncedSavedRender);

  els.savedTypeFilters.addEventListener('click', (e) => {
    const pill = e.target.closest('.filter-pill');
    if (!pill) return;
    savedTypeFilter = pill.dataset.filter;
    savedPageLimit = 40;
    els.savedTypeFilters.querySelectorAll('.filter-pill').forEach((p) =>
      p.classList.toggle('active', p.dataset.filter === savedTypeFilter)
    );
    renderSavedList();
  });

  els.btnSavedMore.addEventListener('click', () => {
    savedPageLimit += 50;
    renderSavedList();
  });

  els.savedList.addEventListener('click', (e) => {
    const speakBtn = e.target.closest('[data-saved-speak]');
    if (speakBtn) {
      e.stopPropagation();
      speakGerman(speakBtn.dataset.savedSpeak, null, speakBtn);
      return;
    }

    const delBtn = e.target.closest('[data-saved-del]');
    if (delBtn) {
      e.stopPropagation();
      removeSavedWord(delBtn.dataset.savedDel);
      updateSavedBadge();
      renderSavedList();
      showToast('Defterden silindi');
      return;
    }

    const row = e.target.closest('.saved-item');
    if (row) {
      openWordFromAnywhere(row.dataset.openWord);
    }
  });

  // Settings actions
  els.btnToggleKeyVis.addEventListener('click', () => {
    const isPwd = els.inputApiKey.type === 'password';
    els.inputApiKey.type = isPwd ? 'text' : 'password';
    els.btnToggleKeyVis.textContent = isPwd ? 'Gizle' : 'Göster';
  });

  els.selectModel.addEventListener('change', () => {
    const chosen = els.selectModel.value;
    saveSettings({
      model: chosen,
      resolvedModel: chosen === 'auto' ? '' : chosen
    });
    updateApiStatusUi();
  });

  els.btnRefreshModels.addEventListener('click', async () => {
    const key = els.inputApiKey.value.trim();
    if (!key) {
      showTestFeedback('Önce Gemini API anahtarını gir.', false);
      return;
    }
    els.btnRefreshModels.disabled = true;
    els.btnRefreshModels.textContent = '...';
    try {
      const models = await fetchAvailableModels(key);
      if (models.length) {
        populateModelSelect(models, els.selectModel.value);
        showTestFeedback(`${models.length} uygun Gemini modeli bulundu.`, true);
      } else {
        showTestFeedback('Uygun model listelenemedi, otomatik seçim kullanılabilir.', false);
      }
    } catch (err) {
      showTestFeedback(err.message, false);
    } finally {
      els.btnRefreshModels.disabled = false;
      els.btnRefreshModels.textContent = 'Yenile';
    }
  });

  els.btnSaveApi.addEventListener('click', async () => {
    const key = els.inputApiKey.value.trim();
    const chosenModel = els.selectModel.value;
    if (!key) {
      showTestFeedback('Lütfen Google AI Studio API anahtarını yapıştır.', false);
      return;
    }

    els.btnSaveApi.disabled = true;
    els.btnSaveApi.textContent = 'Test ediliyor...';
    showTestFeedback('Google Gemini API bağlantısı test ediliyor...', true);

    try {
      const result = await testApiKey(key, chosenModel);
      const finalModelSetting = chosenModel === 'auto' ? 'auto' : result.model;
      if (result.availableModels?.length) {
        populateModelSelect(result.availableModels, finalModelSetting);
      }
      saveSettings({
        apiKey: key,
        model: finalModelSetting,
        resolvedModel: result.model
      });
      updateApiStatusUi();
      showTestFeedback(`Bağlantı başarılı! Aktif model: ${result.model}`, true);
      showToast('Gemini API bağlandı ✓');
    } catch (err) {
      // Save key anyway only if user explicitly wants? Better not pretend connected on invalid key
      showTestFeedback(`Hata: ${err.message}`, false);
    } finally {
      els.btnSaveApi.disabled = false;
      els.btnSaveApi.textContent = 'Kaydet ve Test Et';
    }
  });

  els.btnRemoveApi.addEventListener('click', () => {
    els.inputApiKey.value = '';
    saveSettings({ apiKey: '', model: 'auto', resolvedModel: '' });
    els.selectModel.value = 'auto';
    updateApiStatusUi();
    els.apiTestFeedback.classList.add('hidden');
    showToast('API anahtarı kaldırıldı');
  });

  els.selectSpeechRate.addEventListener('change', () => {
    saveSettings({ speechRate: parseFloat(els.selectSpeechRate.value) || 0.92 });
    showToast('Telaffuz hızı güncellendi');
  });

  // Backup Export / Import
  els.btnExportData.addEventListener('click', () => {
    const payload = exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `artikel-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Yedek dosyası indirildi');
  });

  els.inputImportData.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importBackup(JSON.parse(text));
      updateSavedBadge();
      renderSavedList();
      renderRecentHistory();
      renderStorageStats();
      showToast('Yedek başarıyla yüklendi ✓');
    } catch (err) {
      showToast(err.message || 'Yedek dosyası okunamadı');
    } finally {
      e.target.value = '';
    }
  });

  els.btnClearCache.addEventListener('click', () => {
    clearCache();
    renderStorageStats();
    showToast('Önbellek temizlendi');
  });

  // PWA Install Prompt (Android Chrome)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    els.btnInstallPwa.classList.remove('hidden');
  });

  els.btnInstallPwa.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      els.btnInstallPwa.classList.add('hidden');
      showToast('Artikel Android’e yükleniyor...');
    }
    deferredInstallPrompt = null;
  });

  window.addEventListener('appinstalled', () => {
    els.btnInstallPwa.classList.add('hidden');
    showToast('Artikel başarıyla kuruldu 🎉');
  });

  // Register Service Worker (for Android offline + WebAPK installability)
  if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('SW registration skipped:', err);
    });
  }

  // Hide any injected "Powered by Netlify" floating badge/iframe outside #app so bottom nav stays unobstructed
  setupNetlifyBadgeGuard();
}

function isInjectedNetlifyNode(node) {
  if (!node || node.nodeType !== 1) return false;
  const appShell = document.getElementById('app');
  if (appShell && (node === appShell || appShell.contains(node))) return false;

  const tag = node.tagName;
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK') return false;

  const attrs = [
    node.id || '',
    typeof node.className === 'string' ? node.className : '',
    node.getAttribute('src') || '',
    node.getAttribute('href') || '',
    node.getAttribute('title') || '',
    node.getAttribute('aria-label') || ''
  ].join(' ');

  if (/netlify/i.test(attrs)) return true;
  if (node.querySelector && node.querySelector('iframe[src*="netlify"], a[href*="netlify"]')) return true;

  const txt = (node.textContent || '').trim();
  if (txt && txt.length < 120 && /powered\s+by\s+netlify/i.test(txt)) return true;

  return false;
}

function hideInjectedNetlifyBadges() {
  const children = document.body ? Array.from(document.body.children) : [];
  for (let i = 0; i < children.length; i++) {
    const el = children[i];
    if (isInjectedNetlifyNode(el)) {
      el.style.setProperty('display', 'none', 'important');
      el.style.setProperty('visibility', 'hidden', 'important');
      el.style.setProperty('pointer-events', 'none', 'important');
      el.remove();
    }
  }
}

function setupNetlifyBadgeGuard() {
  hideInjectedNetlifyBadges();
  if (typeof MutationObserver === 'undefined' || !document.body) return;
  const observer = new MutationObserver((mutations) => {
    for (let i = 0; i < mutations.length; i++) {
      const added = mutations[i].addedNodes;
      for (let j = 0; j < added.length; j++) {
        const node = added[j];
        if (isInjectedNetlifyNode(node)) {
          node.style.setProperty('display', 'none', 'important');
          node.style.setProperty('visibility', 'hidden', 'important');
          node.style.setProperty('pointer-events', 'none', 'important');
          node.remove();
        }
      }
    }
  });
  observer.observe(document.body, { childList: true });
}

Object.assign(WK, {
  openWordFromAnywhere,
  showToast,
  switchTab
});

init();
})(window.WK = window.WK || {});
