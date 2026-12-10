(() => {
  'use strict';

  const ICONS = {
    arrowUpRight: '<path d="M6 18 18 6M6 6h12v12"/>',
    arrowRight: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    arrowUp: '<path d="M12 20V4m-6 6 6-6 6 6"/><circle cx="12" cy="12" r="10"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    book: '<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/>',
    trophy: '<path d="M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 1v6m-4 2h8"/>',
    sparkles: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM20 2v4m-2-2h4"/>',
    user: '<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    external: '<path d="M14 3h7v7m0-7L10 14m0-11H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
    warning: '<path d="M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3l8-14Z"/><path d="M12 9v4m0 4h.01"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
    settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="3" fill="currentColor" stroke="none"/>',
    bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z"/>',
    shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1"/><path d="m3 17 6-6 4 4 3-3 5 5"/>',
    search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    rotate: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
    flag: '<path d="M5 21V3c5-4 9 4 14 0v11c-5 4-9-4-14 0"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const main = document.querySelector('#main');
  const learningGuide = document.querySelector('#learning-guide');
  const cats = window.SIGN_CATEGORIES;
  const signs = window.SIGNS;
  const rewards = window.QuizRewards;
  const STORAGE_KEY = 'znak-na-czas.results.v1';
  const TIME_LIMIT = 15000;
  let images = {};
  let config = { mode: 'test', count: 20, category: 'all' };
  let session = null;
  let currentView = 'home';
  let timerFrame = 0;
  let timerTimeout = 0;
  let libraryFilter = 'all';
  let libraryQuery = '';
  let storageAvailable = true;
  let records = [];

  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(stored)) records = stored.filter(r => r && Number.isFinite(r.score) && Number.isFinite(r.total) && r.total > 0 && Number.isFinite(r.correct) && Number.isFinite(r.averageMs) && Number.isFinite(r.completedAt) && ['test', 'learn'].includes(r.mode)).slice(0, 100);
    const probe = `${STORAGE_KEY}.probe`;
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
  } catch { storageAvailable = false; }

  function hydrateIcons(root = document) {
    root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
  }

  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  const formatSeconds = ms => (ms / 1000).toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const number = n => n.toLocaleString('pl-PL');
  const categoryOptions = (selected = 'all') => `<option value="all" ${selected === 'all' ? 'selected' : ''}>Wszystkie znaki (60)</option>${Object.entries(cats).map(([key, cat]) => `<option value="${key}" ${selected === key ? 'selected' : ''}>${cat.name} (${signs.filter(s => s.category === key).length})</option>`).join('')}`;
  const signImage = (sign, className = '', reveal = true) => `<img class="${className}" src="${images[sign.id]}" alt="${reveal ? escapeHtml(sign.name) : 'Znak drogowy do rozpoznania'}" draggable="false">`;
  const storageNotice = () => storageAvailable ? '' : '<div class="storage-warning" role="status">Przeglądarka blokuje zapis wyników. Możesz grać, ale po zamknięciu strony wyniki nie zostaną zachowane.</div>';

  async function prepareImages() {
    // Lokalne SVG zachowują ostrość przy każdym rozmiarze i nie wymagają zdjęcia.
    // Dekodujemy cały zestaw przed startem, aby ładowanie nie skracało czasu odpowiedzi.
    const sources = await Promise.all(signs.map(async sign => {
      const image = new Image();
      image.src = sign.image;
      try { await image.decode(); }
      catch { throw new Error(`Nie udało się wczytać grafiki ${sign.image}. Sprawdź kompletność folderu assets/signs.`); }
      return [sign.id, sign.image];
    }));
    images = Object.fromEntries(sources);
  }

  function stopTimer() {
    cancelAnimationFrame(timerFrame);
    clearTimeout(timerTimeout);
    timerFrame = 0;
    timerTimeout = 0;
  }

  function mount(html, focus = false) {
    rewards.cleanup();
    learningGuide?.remove();
    main.innerHTML = `<div class="view-enter">${html}</div>`;
    if (currentView === 'home' && learningGuide) main.append(learningGuide);
    if (focus) { main.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'instant' }); }
  }

  function setNavigation(view) {
    window.QuizAnalytics?.setView(view);
    document.body.classList.toggle('in-quiz', view === 'quiz');
    document.body.classList.toggle('in-results', view === 'results');
    const sourceButton = document.querySelector('#source-link');
    sourceButton.disabled = view === 'quiz';
    sourceButton.title = view === 'quiz' ? 'Zdjęcie źródłowe jest dostępne poza quizem' : 'Zobacz zdjęcie źródłowe';
    const navView = ['quiz', 'results'].includes(view) ? 'home' : view;
    document.querySelectorAll('[data-view]').forEach(button => {
      button.classList.toggle('active', button.dataset.view === navView);
      if (button.dataset.view === navView) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    document.querySelector('#breadcrumb-current').textContent = { home: 'Quiz drogowy', library: 'Baza znaków', records: 'Twoje wyniki', quiz: 'Test wiedzy', results: 'Podsumowanie' }[view];
    currentView = view;
  }

  function navigate(view, force = false) {
    if (session && !session.finished && !force && !window.confirm('Przerwać quiz? Wynik tej rundy nie zostanie zapisany.')) return;
    stopTimer();
    session = null;
    setNavigation(view);
    if (view === 'home') renderHome();
    if (view === 'library') renderLibrary();
    if (view === 'records') renderRecords();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function renderRewardRoadmap() {
    const best = records.filter(r => !r.retry).reduce((max, r) => Math.max(max, r.correct / r.total * 100), 0);
    return `<section class="reward-roadmap-section" aria-labelledby="reward-roadmap-title">
      <div class="section-heading-row"><h2 id="reward-roadmap-title">Małe zwycięstwa, które zostają z Tobą</h2>${icon('sparkles')}</div>
      <p class="section-subtitle">Odznakę zdobywasz za poprawność. Szybkość daje dodatkowe punkty.</p>
      <div class="reward-roadmap">${[['bronze', 50, 'Brąz'], ['silver', 70, 'Srebro'], ['gold', 90, 'Złoto'], ['master', 100, 'Mistrz']].map(([id, threshold, title]) => `<div class="reward-step ${best >= threshold ? 'earned' : ''}" data-tier="${id}"><span class="reward-step-icon">${icon(id === 'master' ? 'sparkles' : 'trophy')}</span><span class="reward-step-copy"><strong>${title}</strong><small>${threshold}% poprawnych${best >= threshold ? ' · zdobyta!' : ''}</small></span>${best >= threshold ? icon('checkCircle') : ''}</div>`).join('')}</div>
    </section>`;
  }

  function renderHome() {
    const max = config.category === 'all' ? 60 : signs.filter(s => s.category === config.category).length;
    const actualCount = Math.min(config.count, max);
    mount(`${storageNotice()}
      <div class="intro-row"><div><span class="eyebrow">MIŁO CIĘ WIDZIEĆ NA TRASIE</span><h1>Znak na czas</h1><p>Darmowy quiz ze znaków drogowych. Trochę wiedzy, odrobina refleksu. Z każdą rundą coraz pewniej.</p></div><span class="pill">${icon('heart')} W Twoim tempie</span></div>
      <section class="hero" aria-label="Quiz ze znaków drogowych"><div class="hero-copy"><span class="hero-badge">${icon('sparkles')} UCZ SIĘ I ZBIERAJ ODZNAKI</span><h2>Poznaj znaki.<br><em>Poczuj pewność.</em></h2><p>Rozpoznaj znak, wybierz odpowiedź i ciesz się każdym małym sukcesem. Twoja kolej!</p><div class="hero-actions"><button class="primary-button" id="hero-start">${config.mode === 'test' ? 'Zagrajmy!' : 'Uczmy się razem'} ${icon('arrowRight')}</button><button class="subtle-link" id="tune-quiz">Dopasuj rundę ${icon('settings')}</button></div><div class="hero-bottom"><span>${icon('image')} 60 znaków do odkrycia</span><span>${icon(config.mode === 'test' ? 'clock' : 'book')} ${config.mode === 'test' ? '15 s na odpowiedź' : 'Bez limitu czasu'}</span></div></div><div class="hero-visual" aria-hidden="true"><div class="orbit"></div><div class="orbit two"></div><div class="orbit three"></div><div class="hero-sign">${signImage(signs.find(s => s.id === 'w1'))}</div><div class="hero-sign secondary">${signImage(signs.find(s => s.id === 'm5'))}</div><div class="visual-tag top">${icon('checkCircle')} Mam to!</div><div class="visual-tag bottom">${icon('trophy')} Kolejna odznaka coraz bliżej</div><span class="hero-star">${icon('sparkles')}</span></div></section>
      <div class="welcome-progress"><div class="welcome-progress-copy"><span class="small-icon">${icon(records.length ? 'trophy' : 'sparkles')}</span><div><strong>${records.length ? 'Dobra robota. Wracasz po więcej!' : 'Twoja pierwsza odznaka już czeka'}</strong><p>${records.length ? 'Zajrzyj do wyników, zobacz odznaki i postaw sobie kolejny mały cel.' : 'Zacznij od nauki bez zegara albo sprawdź refleks w teście. Ty wybierasz.'}</p></div></div><div class="welcome-progress-stat"><strong>${records.length}</strong><small>ukończonych rund</small></div></div>
      <div class="content-grid"><section class="card" id="quiz-settings"><h2 class="section-title">${icon('settings')} Twoja runda, Twoje zasady</h2><p class="section-subtitle">Wybierz tempo i długość. Resztą zajmiemy się my.</p>
        <div class="field-label" id="mode-label">Tryb rozgrywki</div><div class="segmented" role="group" aria-labelledby="mode-label">${[['test', 'clock', 'Test na czas'], ['learn', 'book', 'Spokojna nauka']].map(([value, ico, label]) => `<button class="segment ${config.mode === value ? 'selected' : ''}" data-mode="${value}" aria-pressed="${config.mode === value}">${icon(ico)}${label}</button>`).join('')}</div>
        <div class="field-label" id="count-label">Liczba pytań <span class="field-hint">${config.mode === 'test' ? '15 sekund na pytanie' : 'Bez limitu czasu'}</span></div><div class="segmented" role="group" aria-labelledby="count-label">${[10, 20, 60].map(count => `<button class="segment ${config.count === count ? 'selected' : ''}" data-count="${count}" aria-pressed="${config.count === count}">${count === 60 ? 'Wszystkie' : `${count} pytań`}</button>`).join('')}</div>
        <label class="field-label" for="category">Kategorie znaków</label><select class="category-select" id="category">${categoryOptions(config.category)}</select>
        <p class="round-summary" role="status">${actualCount} pytań · ${config.mode === 'test' ? '15 s na pytanie' : 'bez pośpiechu'} · do ${number(actualCount * (config.mode === 'test' ? 200 : 100))} pkt${actualCount < config.count ? '<br>Ta kategoria ma mniej znaków — poznasz je wszystkie.' : ''}</p>
        <div class="config-bottom"><button class="primary-button" id="start-quiz">${config.mode === 'test' ? 'Rozpocznij test' : 'Rozpocznij naukę'} ${icon('arrowRight')}</button><span class="duration">${icon('clock')} ${actualCount} pytań${config.mode === 'test' ? ` · do ${Math.ceil(actualCount * 15 / 60)} min` : ''}</span></div>
      </section><section class="card score-card"><h2 class="section-title">${icon('trophy')} Każda sekunda się liczy</h2><p class="section-subtitle">Najpierw poprawność. Potem szybkość.</p><div class="score-line"><span class="score-line-label"><span class="small-icon">${icon('check')}</span>Poprawna odpowiedź</span><strong>100 <small>pkt</small></strong></div><div class="score-line"><span class="score-line-label"><span class="small-icon">${icon('bolt')}</span>Premia za szybkość</span><strong>${config.mode === 'test' ? '+0–100' : '0'} <small>pkt</small></strong></div><div class="score-line"><span class="score-line-label"><span class="small-icon">${icon('close')}</span>Błąd${config.mode === 'test' ? ' lub koniec czasu' : ''}</span><strong>0 <small>pkt</small></strong></div><p class="score-note">${config.mode === 'test' ? 'Premia maleje wraz z upływem 15 sekund. Przy błędnej odpowiedzi szybkość nie daje punktów.' : 'W trybie nauki czas nie wpływa na wynik. Czytaj spokojnie i poznawaj znaki bez presji.'}</p><div class="score-formula">${config.mode === 'test' ? 'Np. poprawnie w 3 s = <strong>100 + 80 = 180 pkt</strong>' : 'Każda poprawna odpowiedź = <strong>100 pkt</strong>'}</div></section></div>
      ${renderRewardRoadmap()}<section class="categories-section"><div class="section-heading-row"><h2>Najpierw mała ściąga?</h2><button class="subtle-link" id="browse-signs">Poznaj wszystkie znaki ${icon('arrowRight')}</button></div><div class="category-grid">${Object.entries(cats).map(([key, cat]) => `<button class="category-tile" data-category-tile="${key}"><span class="category-icon ${key}">${icon(cat.icon)}</span><span><strong>${cat.name}</strong><small>${signs.filter(s => s.category === key).length} znaków do poznania</small></span>${icon('arrowRight')}</button>`).join('')}</div></section><p class="bottom-caption">${icon('heart')} Każda próba to krok do przodu. Błędy też pomagają się uczyć.</p>`);

    main.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => { config.mode = button.dataset.mode; renderHome(); main.querySelector(`[data-mode="${config.mode}"]`).focus({ preventScroll: true }); }));
    main.querySelectorAll('[data-count]').forEach(button => button.addEventListener('click', () => { config.count = Number(button.dataset.count); renderHome(); main.querySelector(`[data-count="${config.count}"]`).focus({ preventScroll: true }); }));
    main.querySelector('#category').addEventListener('change', event => { config.category = event.target.value; renderHome(); main.querySelector('#category').focus({ preventScroll: true }); });
    main.querySelector('#start-quiz').addEventListener('click', () => startQuiz());
    main.querySelector('#hero-start').addEventListener('click', () => startQuiz());
    main.querySelector('#tune-quiz').addEventListener('click', () => {
      main.querySelector('#quiz-settings').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
      main.querySelector('[data-mode].selected').focus({ preventScroll: true });
    });
    main.querySelector('#browse-signs').addEventListener('click', () => { libraryFilter = 'all'; libraryQuery = ''; navigate('library'); });
    main.querySelectorAll('[data-category-tile]').forEach(button => button.addEventListener('click', () => { libraryFilter = button.dataset.categoryTile; libraryQuery = ''; navigate('library'); }));
  }

  function startQuiz(retrySigns = null) {
    stopTimer();
    const pool = retrySigns || signs.filter(sign => config.category === 'all' || sign.category === config.category);
    const selected = shuffle(pool).slice(0, retrySigns ? pool.length : Math.min(config.count, pool.length));
    session = { questions: selected.map(sign => ({ sign, options: shuffle([sign, ...shuffle(signs.filter(s => s.category === sign.category && s.id !== sign.id)).slice(0, 3)]) })), index: 0, answers: [], score: 0, correct: 0, streak: 0, bestStreak: 0, mode: config.mode, category: config.category, retry: Boolean(retrySigns), finished: false, startedAt: 0 };
    setNavigation('quiz');
    window.QuizAnalytics?.trackQuiz('quiz_start', session);
    renderQuestion(true);
  }

  function renderQuestion(focus = true) {
    stopTimer();
    const s = session;
    const { sign, options } = s.questions[s.index];
    const cat = cats[sign.category];
    s.answered = false;
    s.startedAt = 0;
    mount(`<div class="quiz-top"><div><span class="eyebrow">${s.retry ? 'JESZCZE JEDEN KROK DO PRZODU' : s.mode === 'learn' ? 'BEZ POŚPIECHU, Z PEWNOŚCIĄ' : 'TWOJA WIEDZA W PRAKTYCE'}</span><h1>${s.retry ? 'Powtórka błędów' : s.mode === 'learn' ? 'Spokojna nauka' : 'Złap właściwy znak.'}</h1><div class="quiz-heading-details"><p class="question-number">Pytanie ${s.index + 1} z ${s.questions.length}</p><span class="quiz-streak ${s.streak >= 3 ? 'is-hot' : ''}" id="live-streak" title="Poprawne odpowiedzi z rzędu">${icon('bolt')} ${s.streak ? `${s.streak} z rzędu` : 'Zacznij dobrą serię'}</span></div></div><button class="quit-button" id="quit-quiz">${icon('close')} Przerwij</button></div>
      <div class="quiz-stats"><div class="mini-stat"><span class="small-icon">${icon('trophy')}</span><div><small>Twój wynik</small><strong id="live-score">${number(s.score)}<span>pkt</span></strong></div></div><div class="mini-stat"><span class="small-icon">${icon('checkCircle')}</span><div><small>Poprawne odpowiedzi</small><strong id="live-correct">${s.correct}<span>/ ${s.index}</span></strong></div></div><div class="mini-stat"><span class="small-icon">${icon('flag')}</span><div><small>Postęp rundy</small><strong id="live-progress">${s.index}<span>/ ${s.questions.length}</span></strong></div></div></div>
      <div class="progress-track" role="progressbar" aria-label="Postęp quizu" aria-valuemin="0" aria-valuemax="${s.questions.length}" aria-valuenow="${s.index}" style="margin-bottom:25px"><span style="width:${s.index / s.questions.length * 100}%"></span></div>
      <div class="quiz-layout"><div class="question-visual"><span class="category-label">${icon(cat.icon)} ${cat.name}</span><div class="sign-stage">${signImage(sign, 'question-image', false)}</div><span class="photo-credit">${icon('image')} Czytelna grafika wektorowa</span></div><section class="question-panel" aria-labelledby="question-title"><span class="eyebrow">ROZPOZNAJ ZNAK</span><h2 id="question-title">Co oznacza ten znak?</h2><p>Wybierz jedną poprawną odpowiedź.</p><div class="answers">${options.map((option, i) => `<button class="answer" data-answer="${option.id}" aria-label="${i + 1}. ${escapeHtml(option.name)}"><span class="answer-key" aria-hidden="true">${i + 1}</span><span class="answer-text">${escapeHtml(option.name)}</span><span class="answer-state"></span></button>`).join('')}</div>${s.mode === 'test' ? `<div class="timer-row"><span class="timer-text">${icon('clock')} Pozostały czas</span><span class="timer-value" id="timer-value" aria-label="Pozostały czas">15,0 s</span></div><div class="timer-track"><div class="timer-fill" id="timer-fill"></div></div>` : `<p class="quiz-help">${icon('book')} Masz tyle czasu, ile potrzebujesz. Poprawna odpowiedź = 100 pkt.</p>`}</section></div>
      <div class="quiz-bottom"><div id="feedback" role="status" aria-live="polite" aria-atomic="true"></div><div class="question-actions"><span class="keyboard-hint">${icon('info')} Odpowiedź: <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd><span> · Dalej: </span><kbd>Enter</kbd></span><button class="primary-button" id="next-question" disabled>${s.index === s.questions.length - 1 ? 'Zobacz wynik' : 'Następne pytanie'} ${icon('arrowRight')}</button></div></div>`, focus);
    const answers = main.querySelector('.answers');
    if (s.mode === 'test') answers.before(main.querySelector('.timer-row'), main.querySelector('.timer-track'));
    main.querySelector('#quit-quiz').addEventListener('click', () => navigate('home'));
    main.querySelectorAll('[data-answer]').forEach(button => button.addEventListener('click', () => answerQuestion(button.dataset.answer)));
    main.querySelector('#next-question').addEventListener('click', nextQuestion);
    // Początek po wyrenderowaniu znaku i przycisków; klik przed pierwszą klatką nie jest liczony.
    timerFrame = requestAnimationFrame(() => {
      if (session !== s || s.answered) return;
      s.startedAt = performance.now();
      if (s.mode === 'test') {
        timerTimeout = setTimeout(() => { if (session === s && !s.answered) answerQuestion(null); }, TIME_LIMIT);
        timerFrame = requestAnimationFrame(tickTimer);
      }
    });
  }

  function tickTimer() {
    if (!session || session.answered || !session.startedAt) return;
    const remaining = Math.max(0, TIME_LIMIT - (performance.now() - session.startedAt));
    const timer = document.querySelector('#timer-value');
    const bar = document.querySelector('#timer-fill');
    if (!timer || !bar) return;
    timer.textContent = `${formatSeconds(remaining)} s`;
    timer.classList.toggle('urgent', remaining <= 5000);
    bar.style.transform = `scaleX(${remaining / TIME_LIMIT})`;
    bar.classList.toggle('urgent', remaining <= 5000);
    if (remaining <= 0) answerQuestion(null);
    else timerFrame = requestAnimationFrame(tickTimer);
  }

  function answerQuestion(selectedId) {
    if (!session || session.answered || !session.startedAt) return;
    const s = session;
    const elapsed = Math.max(0, performance.now() - s.startedAt);
    const timedOut = s.mode === 'test' && (elapsed >= TIME_LIMIT || selectedId === null);
    if (timedOut) selectedId = null;
    const { sign, options } = s.questions[s.index];
    if (selectedId !== null && !options.some(o => o.id === selectedId)) return;
    s.answered = true;
    stopTimer();
    const correct = selectedId === sign.id;
    const bonus = correct && s.mode === 'test' ? Math.round(100 * Math.max(0, 1 - elapsed / TIME_LIMIT)) : 0;
    const points = correct ? 100 + bonus : 0;
    const answer = { signId: sign.id, selectedId, correct, bonus, points, timedOut, elapsed: timedOut ? TIME_LIMIT : elapsed };
    s.answers.push(answer);
    s.score += points;
    s.correct += Number(correct);
    s.streak = correct ? s.streak + 1 : 0;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    document.querySelectorAll('[data-answer]').forEach(button => {
      button.disabled = true;
      button.classList.toggle('answer-selected', button.dataset.answer === selectedId);
      if (button.dataset.answer === sign.id) {
        button.classList.add('correct');
        button.querySelector('.answer-state').innerHTML = icon('checkCircle');
      } else if (button.dataset.answer === selectedId) {
        button.classList.add('wrong');
        button.querySelector('.answer-state').innerHTML = icon('close');
      }
    });
    const feedback = main.querySelector('#feedback');
    feedback.innerHTML = `<div class="feedback ${correct ? 'feedback-success' : 'error'}">${icon(correct ? 'checkCircle' : timedOut ? 'clock' : 'book')}<div><strong>${correct ? `Dobra odpowiedź!${s.streak >= 3 ? ` Już ${s.streak} z rzędu!` : ''}` : timedOut ? 'Czas minął. Zapamiętaj ten znak.' : 'Jeszcze nie. Teraz już wiesz!'}</strong><p>${correct ? s.mode === 'test' ? `100 pkt za wiedzę + ${bonus} pkt za szybkość (${formatSeconds(elapsed)} s).` : '100 pkt za poprawne rozpoznanie znaku.' : `Poprawna odpowiedź: ${escapeHtml(sign.name)}.`}</p></div><span class="points-earned">+${points} pkt</span></div>`;
    const streak = main.querySelector('#live-streak');
    streak.innerHTML = `${icon('bolt')} ${s.streak ? `${s.streak} z rzędu` : 'Nowa szansa na serię'}`;
    streak.classList.toggle('is-hot', s.streak >= 3);
    main.querySelector('#live-score').innerHTML = `${number(s.score)}<span>pkt</span>`;
    main.querySelector('#live-correct').innerHTML = `${s.correct}<span>/ ${s.index + 1}</span>`;
    main.querySelector('#live-progress').innerHTML = `${s.index + 1}<span>/ ${s.questions.length}</span>`;
    const progress = main.querySelector('[role="progressbar"]');
    progress.setAttribute('aria-valuenow', s.index + 1);
    progress.firstElementChild.style.width = `${(s.index + 1) / s.questions.length * 100}%`;
    if (s.mode === 'test') {
      main.querySelector('#timer-value').textContent = `${formatSeconds(Math.max(0, TIME_LIMIT - answer.elapsed))} s`;
      main.querySelector('#timer-fill').style.transform = `scaleX(${Math.max(0, 1 - answer.elapsed / TIME_LIMIT)})`;
    }
    const next = main.querySelector('#next-question');
    next.disabled = false;
    main.querySelector('.question-actions').classList.add('is-ready');
    if (correct) rewards.celebrateAnswer({ target: matchMedia('(max-width: 720px)').matches ? feedback : main.querySelector('.question-visual'), points, streak: s.streak });
    // Klawiatura i czytniki ekranu przechodzą do kolejnego dostępnego działania.
    next.focus({ preventScroll: true });
    if (matchMedia('(max-width: 720px)').matches) main.querySelector('.quiz-bottom').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  function nextQuestion() {
    if (!session || !session.answered || session.finished) return;
    if (session.index + 1 < session.questions.length) { session.index++; renderQuestion(); }
    else finishQuiz();
  }

  function finishQuiz() {
    stopTimer();
    const s = session;
    if (!s || s.finished) return;
    s.finished = true;
    const total = s.questions.length;
    const totalMs = s.answers.reduce((sum, a) => sum + a.elapsed, 0);
    const result = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), score: s.score, correct: s.correct, total, mode: s.mode, category: s.category, retry: s.retry, completedAt: Date.now(), averageMs: totalMs / total, totalMs, bonus: s.answers.reduce((sum, a) => sum + a.bonus, 0), bestStreak: s.bestStreak, answers: s.answers.map(a => ({ ...a })) };
    result.rewardId = rewards.getReward(result).id;
    window.QuizAnalytics?.trackQuiz('quiz_complete', result);
    records.unshift(result);
    records = records.slice(0, 100);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); }
    catch { storageAvailable = false; }
    setNavigation('results');
    renderResults(result);
  }

  function renderResults(result) {
    const mistakes = result.answers.filter(a => !a.correct);
    const max = result.total * (result.mode === 'test' ? 200 : 100);
    mount(`${storageNotice()}<span class="eyebrow">TRASA UKOŃCZONA</span><h1>Runda za Tobą!</h1><p class="page-intro">${result.mode === 'test' ? 'Test na czas' : 'Spokojna nauka'} · ${result.total} pytań · ${result.retry ? 'Powtórka błędów' : result.category === 'all' ? 'Wszystkie kategorie' : cats[result.category].name}</p>
      ${rewards.renderReward(result)}
      <div class="result-stat-grid"><div class="result-stat"><small>Łączny wynik</small><strong>${number(result.score)}<span>pkt</span></strong><p>z ${number(max)} możliwych</p></div><div class="result-stat"><small>Punkty za wiedzę</small><strong>${number(result.correct * 100)}<span>pkt</span></strong><p>${result.correct} × 100 za poprawną odpowiedź</p></div><div class="result-stat"><small>Premia za szybkość</small><strong>${number(result.bonus)}<span>pkt</span></strong><p>${result.mode === 'test' ? 'Tylko za poprawne odpowiedzi' : 'Bez premii w trybie nauki'}</p></div><div class="result-stat"><small>Średni czas odpowiedzi</small><strong>${formatSeconds(result.averageMs)}<span>s</span></strong><p>Wszystkie pytania, także bez odpowiedzi</p></div></div>
      <div class="result-actions">${mistakes.length ? `<button class="primary-button" id="retry-errors">${icon('book')} Przećwicz te znaki (${mistakes.length})</button>` : ''}<button class="${mistakes.length ? 'secondary-button' : 'primary-button'}" id="play-again">${icon('rotate')} Nowa runda</button><button class="secondary-button" id="change-settings">${icon('settings')} Zmień ustawienia</button></div>
      <div class="section-heading-row"><h2>${mistakes.length ? 'Te znaki warto zapamiętać' : 'Twoje odpowiedzi'}</h2><span class="muted" style="font-size:10px">${mistakes.length ? `${mistakes.length} do powtórzenia` : `${result.total} poprawnych`}</span></div><div class="review-list">${(mistakes.length ? mistakes : result.answers).map(answer => {
        const sign = signs.find(s => s.id === answer.signId);
        const selected = signs.find(s => s.id === answer.selectedId);
        return `<div class="review-item"><div class="review-sign">${signImage(sign)}</div><div class="review-copy"><strong>${escapeHtml(sign.name)}</strong><p>${answer.correct ? `Poprawna odpowiedź · ${formatSeconds(answer.elapsed)} s` : answer.timedOut ? 'Brak odpowiedzi — upłynęło 15 sekund.' : `Twoja odpowiedź: ${escapeHtml(selected?.name || 'Brak odpowiedzi')}`}</p></div><div class="review-points">${answer.points} pkt<small>${cats[sign.category].name}</small></div></div>`;
      }).join('')}</div>`, true);
    main.querySelector('.reward-card').after(main.querySelector('.result-actions'));
    main.querySelector('.result-actions').insertAdjacentHTML('afterend', `<p class="result-save-note">${icon('checkCircle')} ${storageAvailable ? 'Wynik i odznaka zapisane w tej przeglądarce.' : 'Wynik i odznaka dostępne w tej sesji.'}</p>`);
    rewards.celebrateResult({ target: main.querySelector('.reward-card'), result });
    main.querySelector('#play-again').addEventListener('click', () => { config.mode = result.mode; config.category = result.category; startQuiz(); });
    main.querySelector('#change-settings').addEventListener('click', () => navigate('home'));
    main.querySelector('#retry-errors')?.addEventListener('click', () => { config.mode = 'learn'; startQuiz(mistakes.map(a => signs.find(s => s.id === a.signId))); });
  }

  function renderLibrary() {
    mount(`<div class="intro-row"><div><span class="eyebrow">POZNAJ, ZANIM ODPOWIESZ</span><h1>Twoja podręczna ściąga.</h1><p>Przyjrzyj się symbolom i zapamiętaj nazwy. Tutaj masz tyle czasu, ile potrzebujesz.</p></div><button class="secondary-button" id="library-play">Sprawdź wiedzę ${icon('arrowRight')}</button></div><div class="library-tools"><label class="search-field">${icon('search')}<input id="sign-search" type="search" placeholder="Szukaj znaku…" aria-label="Szukaj znaku" value="${escapeHtml(libraryQuery)}"></label><select class="category-select" id="library-category" aria-label="Kategoria znaków">${categoryOptions(libraryFilter)}</select></div><div id="library-list"></div>`);
    renderLibraryList();
    main.querySelector('#library-play').addEventListener('click', () => { config.category = libraryFilter; navigate('home'); });
    main.querySelector('#sign-search').addEventListener('input', event => { libraryQuery = event.target.value; renderLibraryList(); });
    main.querySelector('#library-category').addEventListener('change', event => { libraryFilter = event.target.value; renderLibraryList(); });
  }

  function renderLibraryList() {
    const normalize = value => value.toLocaleLowerCase('pl').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
    const filtered = signs.filter(sign => (libraryFilter === 'all' || sign.category === libraryFilter) && normalize(sign.name).includes(normalize(libraryQuery.trim())));
    main.querySelector('#library-list').innerHTML = `<p class="library-count" role="status">${filtered.length} z 60 znaków</p>${filtered.length ? `<div class="sign-grid">${filtered.map(sign => `<article class="sign-card"><div class="sign-card-picture">${signImage(sign)}</div><div class="sign-card-copy"><small>${cats[sign.category].name}</small><h3>${escapeHtml(sign.name)}</h3></div></article>`).join('')}</div>` : '<div class="empty-state"><h2>Nie znaleziono takiego znaku.</h2><p>Zmień wpisaną frazę lub wybierz inną kategorię.</p></div>'}`;
  }

  function renderRecords() {
    const tests = records.filter(r => r.mode === 'test' && !r.retry);
    const bestAccuracy = tests.length ? Math.max(...tests.map(r => Math.round(r.correct / r.total * 100))) : 0;
    const bestPerQuestion = tests.length ? Math.max(...tests.map(r => r.score / r.total)) : 0;
    mount(`${storageNotice()}
      <div class="intro-row"><div><span class="eyebrow">WIDAĆ POSTĘP</span><h1>Twoje wyniki i odznaki.</h1><p>Każda runda się liczy. Twoje ostatnie 100 prób zostaje w tej przeglądarce.</p></div><button class="primary-button" id="records-play">Nowa runda ${icon('arrowRight')}</button></div>
      ${records.length ? `<div class="quiz-stats">
        <div class="mini-stat"><span class="small-icon">${icon('flag')}</span><div><small>Ukończone rundy</small><strong>${records.length}</strong></div></div>
        <div class="mini-stat"><span class="small-icon">${icon('target')}</span><div><small>Najlepsza poprawność w teście</small><strong>${tests.length ? `${bestAccuracy}<span>%</span>` : '—'}</strong></div></div>
        <div class="mini-stat"><span class="small-icon">${icon('trophy')}</span><div><small>Rekord w teście / pytanie</small><strong>${tests.length ? `${Math.round(bestPerQuestion)}<span>pkt</span>` : '—'}</strong></div></div>
      </div>${renderRewardRoadmap()}
      <p class="notice">Odznaki zdobywasz w nauce i teście. Kolekcja obejmuje pełne rundy, a powtórki pomagają utrwalać wiedzę. Rekordy punktowe dotyczą testów na czas.</p>
      <div class="record-table-wrap"><table><thead><tr><th>Data</th><th>Tryb</th><th>Pytania</th><th>Poprawność</th><th>Odznaka</th><th>Punkty</th><th>Śr. czas</th></tr></thead><tbody>${records.map(r => {
        const reward = rewards.getReward(r);
        return `<tr><td>${new Date(r.completedAt).toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td><span class="record-mode">${r.retry ? 'Powtórka' : r.mode === 'learn' ? 'Nauka' : 'Na czas'}</span></td><td>${r.total}</td><td>${r.correct}/${r.total} <span class="muted">(${Math.round(r.correct / r.total * 100)}%)</span></td><td><span class="record-reward" data-tier="${reward.id}">${escapeHtml(reward.title)}</span></td><td><strong>${number(r.score)} pkt</strong></td><td>${formatSeconds(r.averageMs)} s</td></tr>`;
      }).join('')}</tbody></table></div>` : `<div class="empty-state">${icon('trophy')}<h2>Twój pierwszy mały sukces czeka.</h2><p>Ukończ rundę, a pojawią się tutaj wynik i odznaka.<br>Sprawdź, ile znaków już znasz — resztę przećwiczymy.</p><button class="secondary-button" id="first-quiz">Przygotuj pierwszą rundę ${icon('arrowRight')}</button></div>`}`);
    main.querySelector('#records-play').addEventListener('click', () => navigate('home'));
    main.querySelector('#first-quiz')?.addEventListener('click', () => navigate('home'));
  }

  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => navigate(button.dataset.view)));
  document.querySelector('.brand').addEventListener('click', event => { event.preventDefault(); navigate('home'); });
  const dialog = document.querySelector('#source-dialog');
  document.querySelector('#source-link').addEventListener('click', () => {
    if (currentView === 'quiz' && session && !session.answered) return;
    dialog.showModal();
  });
  document.querySelector('#close-source').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
  document.addEventListener('keydown', event => {
    if (currentView !== 'quiz' || !session || session.finished || dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (/^[1-4]$/.test(event.key) && !session.answered) {
      event.preventDefault();
      const option = session.questions[session.index].options[Number(event.key) - 1];
      answerQuestion(option.id);
    } else if (event.key === 'Enter' && session.answered) { event.preventDefault(); nextQuestion(); }
  });

  hydrateIcons();
  prepareImages().then(() => navigate('home', true)).catch(error => {
    main.innerHTML = `<div class="error-box"><h1>Nie mogę przygotować quizu.</h1><p>${escapeHtml(error.message)}</p><p>Otwórz aplikację przez lokalny serwer: <code>npm start</code>, a potem <code>http://localhost:3000</code>.</p><button class="primary-button" onclick="location.reload()">Spróbuj ponownie</button></div>`;
  });
})();
