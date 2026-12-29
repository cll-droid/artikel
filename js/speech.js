(function (WK) {
  const { getSettings } = WK;

  let cachedGermanVoice = null;
  let activeBtn = null;

  function clearActiveBtn() {
    if (activeBtn) {
      activeBtn.classList.remove('speaking-active');
      activeBtn = null;
    }
  }

  function pickGermanVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    const deDE = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('de-de'));
    const preferred =
      deDE.find((v) => /google|deutsch|natural|katja|anna|stefan|conrad/i.test(v.name)) ||
      deDE[0] ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('de'));

    cachedGermanVoice = preferred || null;
    return cachedGermanVoice;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    // Trigger initial voice list hydration on Android/Windows browsers
    try {
      window.speechSynthesis.getVoices();
    } catch {}
    window.speechSynthesis.onvoiceschanged = () => {
      cachedGermanVoice = null;
      pickGermanVoice();
    };
  }

  function speakGerman(text, customRate = null, triggerEl = null) {
    if (!text) return false;
    if (!('speechSynthesis' in window)) return false;

    try {
      window.speechSynthesis.cancel();
      clearActiveBtn();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'de-DE';
      const settings = getSettings();
      utterance.rate = customRate ?? (Number(settings.speechRate) || 0.92);
      utterance.pitch = 1.0;

      const voice = cachedGermanVoice || pickGermanVoice();
      if (voice) utterance.voice = voice;

      if (triggerEl) {
        activeBtn = triggerEl;
        activeBtn.classList.add('speaking-active');
      }

      utterance.onend = clearActiveBtn;
      utterance.onerror = clearActiveBtn;

      window.speechSynthesis.speak(utterance);
      return true;
    } catch (err) {
      clearActiveBtn();
      console.warn('TTS error:', err);
      return false;
    }
  }

  function speakSequence(texts, customRate = null, triggerEl = null) {
    const clean = (texts || []).map((t) => String(t || '').trim()).filter(Boolean);
    if (!clean.length) return false;
    return speakGerman(clean.join('. '), customRate, triggerEl);
  }

  WK.speakGerman = speakGerman;
  WK.speakSequence = speakSequence;
})(window.WK = window.WK || {});
