(() => {
  'use strict';

  const config = window.QUIZ_ANALYTICS_CONFIG || {};
  const id = typeof config.measurementId === 'string' ? config.measurementId.trim() : '';
  const configured = /^G-[A-Z0-9]{6,32}$/.test(id) && Array.isArray(config.allowedHosts)
    && config.allowedHosts.includes(location.hostname) && ['https:', 'http:'].includes(location.protocol);
  const CONSENT_KEY = 'znak-na-czas.analytics-consent.v1';
  const CONSENT_AGE = 180 * 24 * 60 * 60 * 1000;
  const applicationPath = new URL('.', location.href).pathname;
  const denied = { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
  let choice = null;
  let script = null;
  let initialized = false;
  let pageViewSent = false;
  let failed = false;
  let quizActive = false;
  let expiryTimer = 0;
  let expiresAt = 0;
  let storageAvailable = true;

  const banner = document.querySelector('#analytics-banner');
  const settings = document.querySelector('#analytics-settings');
  const status = document.querySelector('#analytics-consent-status');
  const accept = document.querySelector('#analytics-accept');
  const reject = document.querySelector('#analytics-reject');

  function readConsent() {
    let raw;
    try { raw = localStorage.getItem(CONSENT_KEY); }
    catch { storageAvailable = false; return { choice: null, expiresAt: 0 }; }
    try {
      const saved = JSON.parse(raw || 'null');
      if (saved?.version === 1 && saved.measurementId === id && ['granted', 'denied'].includes(saved.choice)
        && Number.isFinite(saved.timestamp) && saved.timestamp <= Date.now() && Date.now() - saved.timestamp < CONSENT_AGE) {
        return { choice: saved.choice, expiresAt: saved.timestamp + CONSENT_AGE };
      }
    } catch { /* Uszkodzony zapis oznacza ponowny wybór, a nie blokadę pamięci. */ }
    return { choice: null, expiresAt: 0 };
  }

  function updateUi() {
    if (!banner || !settings) return;
    settings.hidden = !configured;
    settings.disabled = quizActive;
    settings.setAttribute('aria-expanded', String(!banner.hidden));
    accept?.setAttribute('aria-pressed', String(choice === 'granted'));
    reject?.setAttribute('aria-pressed', String(choice === 'denied'));
    if (status) status.textContent = failed ? 'Pomiar jest chwilowo niedostępny. Quiz działa normalnie.'
      : !storageAvailable ? 'Przeglądarka nie zapamięta wyboru. Będzie on ważny do zamknięcia tej strony.'
      : choice === 'granted' ? 'Twój wybór: statystyki włączone. Zgodę możesz wycofać w każdej chwili.'
      : choice === 'denied' ? 'Twój wybór: statystyki wyłączone. Quiz działa tak samo.'
      : 'Decyzja należy do Ciebie. Bez zgody statystyki pozostają wyłączone.';
  }

  function cleanUrl(value) {
    try {
      const url = new URL(value);
      return ['https:', 'http:'].includes(url.protocol) ? url.origin + url.pathname : '';
    } catch { return ''; }
  }

  function clearAnalyticsCookies() {
    try {
      for (const cookie of document.cookie.split(';')) {
        const name = cookie.trim().split('=')[0];
        if (!/^znak_ga(?:_|$)/.test(name)) continue;
        for (const path of new Set([applicationPath, applicationPath.replace(/\/$/, '') || '/'])) {
          document.cookie = `${name}=; Max-Age=0; path=${path}; SameSite=Lax`;
        }
      }
    } catch { /* Flaga opt-out działa również przy zablokowanym dostępie do cookies. */ }
  }

  function disable() {
    if (!configured) return;
    // Flaga Google blokuje zbieranie także przez wcześniej wczytany tag.
    window[`ga-disable-${id}`] = true;
    if (initialized) window.gtag('consent', 'update', denied);
    clearAnalyticsCookies();
  }

  function enable() {
    if (!configured || choice !== 'granted') return;
    window[`ga-disable-${id}`] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    if (!initialized) {
      window.gtag('consent', 'default', denied);
      window.gtag('consent', 'update', { ...denied, analytics_storage: 'granted' });
      window.gtag('js', new Date());
      window.gtag('config', id, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        cookie_prefix: 'znak',
        cookie_domain: location.hostname,
        cookie_path: applicationPath,
        cookie_expires: 30 * 24 * 60 * 60,
        page_location: cleanUrl(location.href),
        page_referrer: cleanUrl(document.referrer),
        page_title: 'Znak na czas — quiz drogowy'
      });
      initialized = true;
    } else window.gtag('consent', 'update', { ...denied, analytics_storage: 'granted' });

    if (!script || failed) {
      script?.remove();
      failed = false;
      script = document.createElement('script');
      script.id = 'google-analytics-tag';
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
      script.onerror = () => { failed = true; updateUi(); };
      document.head.append(script);
    }
    // Jedna odsłona dokumentu, niezależnie od liczby pytań i przełączeń zakładek quizu.
    if (!pageViewSent) {
      window.gtag('event', 'page_view', { send_to: id, page_location: cleanUrl(location.href), page_referrer: cleanUrl(document.referrer), page_title: 'Znak na czas — quiz drogowy' });
      pageViewSent = true;
    }
  }

  function scheduleExpiry() {
    clearTimeout(expiryTimer);
    if (choice !== 'granted' || !expiresAt) return;
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      choice = null;
      disable();
      updateUi();
    } else expiryTimer = setTimeout(scheduleExpiry, Math.min(remaining, 24 * 60 * 60 * 1000));
  }

  function choose(next) {
    if (!configured || !['granted', 'denied'].includes(next)) return;
    choice = next;
    const timestamp = Date.now();
    expiresAt = timestamp + CONSENT_AGE;
    try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ version: 1, measurementId: id, choice, timestamp })); }
    catch { storageAvailable = false; }
    if (choice === 'granted') enable();
    else disable();
    scheduleExpiry();
    if (banner) banner.hidden = true;
    updateUi();
    settings?.focus({ preventScroll: true });
  }

  function setView(view) {
    quizActive = view === 'quiz';
    if (quizActive && banner) banner.hidden = true;
    updateUi();
  }

  function trackQuiz(name, round) {
    if (!configured || choice !== 'granted' || failed || !initialized || Date.now() >= expiresAt) return false;
    if (!['quiz_start', 'quiz_complete'].includes(name)) return false;
    const count = Array.isArray(round?.questions) ? round.questions.length : round?.total;
    if (!Number.isInteger(count) || count < 1 || count > 60 || !['test', 'learn'].includes(round?.mode)) return false;
    window.gtag('event', name, {
      send_to: id,
      quiz_mode: round.mode,
      question_count: count,
      quiz_category: ['all', 'warning', 'prohibition', 'mandatory'].includes(round.category) ? round.category : 'all',
      is_retry: Boolean(round.retry)
    });
    return true;
  }

  window.QuizAnalytics = Object.freeze({ setView, trackQuiz });
  if (!configured) return;
  window[`ga-disable-${id}`] = true;
  ({ choice, expiresAt } = readConsent());
  if (banner) banner.hidden = choice !== null;
  accept?.addEventListener('click', () => choose('granted'));
  reject?.addEventListener('click', () => choose('denied'));
  settings?.addEventListener('click', () => {
    if (!banner || quizActive) return;
    banner.hidden = !banner.hidden;
    updateUi();
    if (!banner.hidden) {
      banner.scrollIntoView({ block: 'center', behavior: 'instant' });
      banner.focus({ preventScroll: true });
    }
  });
  window.addEventListener('storage', event => {
    if (event.key !== CONSENT_KEY && event.key !== null) return;
    ({ choice, expiresAt } = readConsent());
    if (choice === 'granted') enable();
    else disable();
    scheduleExpiry();
    updateUi();
  });
  if (choice === 'granted') enable();
  else disable();
  scheduleExpiry();
  updateUi();
})();
