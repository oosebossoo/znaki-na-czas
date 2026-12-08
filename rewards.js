(() => {
  'use strict';

  const tiers = [
    { id: 'starter', title: 'Dobry początek', description: 'Każdy poznany znak zostaje z Tobą. Wróć do błędów i spróbuj jeszcze raz — następna runda będzie łatwiejsza.', threshold: 0, stars: 0 },
    { id: 'bronze', title: 'Brązowy odkrywca', description: 'Pierwsza odznaka jest Twoja! Masz już dobrą bazę. Jeszcze kilka znaków i ruszasz po srebro.', threshold: 50, stars: 1 },
    { id: 'silver', title: 'Srebrny tropiciel', description: 'Dobra robota! Większość znaków rozpoznajesz bezbłędnie. Do złota jest już naprawdę blisko.', threshold: 70, stars: 2 },
    { id: 'gold', title: 'Złoty znawca', description: 'Znakomita runda! Świetnie rozpoznajesz znaki. Spróbuj zebrać komplet poprawnych odpowiedzi.', threshold: 90, stars: 3 },
    { id: 'master', title: 'Mistrz znaków', description: 'Ani jednego błędu! Wszystkie znaki w tej rundzie rozpoznane. Ta odznaka należy do Ciebie.', threshold: 100, stars: 4 }
  ];
  const nodes = new Set();
  const timers = new Set();
  const hosts = new Set();

  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const integer = value => Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  const prefersReducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  function getReward(result = {}) {
    const total = integer(result.total);
    const correct = Math.min(total, integer(result.correct));
    // Cross-multiplication keeps medals honest at thresholds; no rounded percentages.
    let index = 0;
    if (total > 0) {
      for (let i = 1; i < tiers.length; i++) {
        if (correct * 100 >= tiers[i].threshold * total) index = i;
      }
    }
    const tier = tiers[index];
    const next = tiers[index + 1] || null;
    const accuracy = total ? correct / total * 100 : 0;
    return {
      ...tier,
      earned: index > 0,
      accuracy,
      total,
      correct,
      nextThreshold: next?.threshold ?? null,
      nextTitle: next?.title ?? null,
      correctNeeded: next && total ? Math.max(0, Math.ceil(next.threshold * total / 100) - correct) : null,
      progress: next ? Math.min(100, accuracy / next.threshold * 100) : 100,
      contextLabel: result.retry ? 'Powtórka błędów' : result.mode === 'learn' ? 'Spokojna nauka' : 'Test na czas',
      bestStreak: Math.min(total, integer(result.bestStreak))
    };
  }

  const star = '<path d="m12 2.5 2.9 5.9 6.5 1-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.4l6.5-1Z"/>';
  const check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';

  function medalSvg(reward) {
    if (!reward.earned) {
      return '<svg class="reward-medal-svg reward-seed-svg" viewBox="0 0 180 180" aria-hidden="true"><circle class="reward-seed-halo" cx="90" cy="90" r="72"/><circle class="reward-seed-inner" cx="90" cy="90" r="56"/><path class="reward-seed-stem" d="M90 128V84"/><path class="reward-seed-leaf" d="M90 103C61 105 53 89 56 70c23-1 35 10 34 33Z"/><path class="reward-seed-leaf reward-seed-leaf-light" d="M90 89c1-26 15-37 36-32 0 23-11 34-36 32Z"/><path class="reward-seed-spark" d="m46 43 2-7 2 7 7 2-7 2-2 7-2-7-7-2Zm89 76 2-7 2 7 7 2-7 2-2 7-2-7-7-2Z"/></svg>';
    }
    const emblem = reward.id === 'master'
      ? '<path class="reward-medal-emblem" d="m64 93 9 31h54l9-31-23 13-13-24-13 24Zm10 39h52v10H74Z"/>'
      : '<path class="reward-medal-emblem" d="m100 80 10.5 21.3 23.5 3.4-17 16.6 4 23.4-21-11-21 11 4-23.4-17-16.6 23.5-3.4Z"/>';
    return `<svg class="reward-medal-svg" viewBox="0 0 200 220" aria-hidden="true"><path class="reward-ribbon reward-ribbon-left" d="m66 132-15 76 29-17 18 23 14-74Z"/><path class="reward-ribbon reward-ribbon-right" d="m133 132 16 76-29-17-18 23-14-74Z"/><circle class="reward-medal-shadow" cx="100" cy="113" r="69"/><circle class="reward-medal-outer" cx="100" cy="108" r="69"/><circle class="reward-medal-inner" cx="100" cy="108" r="56"/><circle class="reward-medal-line" cx="100" cy="108" r="49"/>${emblem}<path class="reward-medal-glint" d="m53 56 2-8 2 8 8 2-8 2-2 8-2-8-8-2Zm94 10 3-10 3 10 10 3-10 3-3 10-3-10-10-3Z"/></svg>`;
  }

  function renderReward(result = {}) {
    const reward = getReward(result);
    const accuracy = (Math.floor(reward.accuracy * 10) / 10).toLocaleString('pl-PL', { maximumFractionDigits: 1 });
    const nextText = reward.nextThreshold === null
      ? 'Komplet! To najwyższa odznaka w tej rundzie.'
      : reward.total
        ? `Do kolejnej odznaki: ${reward.nextThreshold}% poprawnych (${Math.ceil(reward.nextThreshold * reward.total / 100)} z ${reward.total} znaków).`
        : 'Rozwiąż rundę i poznaj swoją pierwszą odznakę.';
    const progressTitle = reward.nextThreshold === null ? 'Perfekcyjna runda' : `Następny cel: ${reward.nextTitle}`;
    const streak = reward.bestStreak >= 3 ? `<span class="reward-extra-badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m13 2-8 12h6l-1 8 9-13h-6Z"/></svg> Najlepsza seria: ${reward.bestStreak}</span>` : '';
    const score = Number.isFinite(result.score) ? `<span class="reward-score"><strong>${Math.min(Number.MAX_SAFE_INTEGER, integer(result.score)).toLocaleString('pl-PL', { useGrouping: true })}</strong><span>pkt</span></span>` : '';
    return `<section class="reward-card reward-card--${reward.id}" data-reward="${reward.id}" aria-labelledby="reward-title"><div class="reward-medal">${medalSvg(reward)}<div class="reward-stars" aria-label="${reward.stars} z 4 gwiazdek">${Array.from({ length: 4 }, (_, i) => `<svg class="${i < reward.stars ? 'is-earned' : ''}" viewBox="0 0 24 24" aria-hidden="true">${star}</svg>`).join('')}</div></div><div class="reward-content"><div class="reward-eyebrow">${reward.earned ? 'TWOJA ODZNAKA ZA RUNDĘ' : 'MAŁE KROKI, DUŻE POSTĘPY'} <span>· ${escapeHtml(reward.contextLabel)}</span></div><h2 id="reward-title">${reward.title}</h2><p class="reward-description">${reward.description}</p><div class="reward-facts">${score}<span class="reward-accuracy">${reward.correct} z ${reward.total} poprawnych · ${accuracy}%</span>${streak}</div><div class="reward-next"><div class="reward-next-label"><strong>${progressTitle}</strong><span>${reward.nextThreshold === null ? '100%' : `${reward.nextThreshold}%`}</span></div><div class="reward-progress" role="progressbar" aria-label="Postęp do kolejnej odznaki" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.floor(reward.progress)}"><span style="width:${reward.progress}%"></span></div><p>${nextText}</p></div><div class="reward-thresholds">Brąz 50% <span>·</span> Srebro 70% <span>·</span> Złoto 90% <span>·</span> Mistrz 100%</div></div></section>`;
  }

  function after(delay, callback) {
    const timer = setTimeout(() => { timers.delete(timer); callback(); }, delay);
    timers.add(timer);
    return timer;
  }

  function host(target, className) {
    target.classList.add('reward-effect-host', className);
    hosts.add(target);
  }

  function attach(target, node) {
    node.setAttribute('aria-hidden', 'true');
    nodes.add(node);
    target.append(node);
  }

  function cleanup() {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    for (const node of nodes) node.remove();
    nodes.clear();
    for (const target of hosts) target.classList.remove('reward-effect-host', 'answer-sparked', 'reward-reveal');
    hosts.clear();
  }

  function celebrateAnswer({ target, points = 0, streak = 0 } = {}) {
    cleanup();
    if (!target?.append || prefersReducedMotion()) return;
    host(target, 'answer-sparked');
    const overlay = document.createElement('div');
    overlay.className = 'answer-celebration';
    const bubble = document.createElement('div');
    bubble.className = 'answer-celebration-bubble';
    bubble.innerHTML = `${check}<strong>+${integer(points)} pkt</strong>`;
    if (integer(streak) >= 3) {
      const label = document.createElement('span');
      label.className = 'answer-celebration-streak';
      label.textContent = `Seria ${integer(streak)} poprawnych odpowiedzi!`;
      bubble.append(label);
    }
    overlay.append(bubble);
    const colours = ['#84bc62', '#f4c55a', '#7dbdb3', '#f29b87'];
    for (let i = 0; i < 12; i++) {
      const particle = document.createElement('i');
      particle.className = 'answer-particle';
      const angle = i * Math.PI * 2 / 12;
      particle.style.setProperty('--dx', `${Math.cos(angle) * (67 + i % 3 * 11)}px`);
      particle.style.setProperty('--dy', `${Math.sin(angle) * (55 + i % 3 * 8)}px`);
      particle.style.setProperty('--particle-colour', colours[i % colours.length]);
      particle.style.setProperty('--particle-turn', `${i * 47}deg`);
      overlay.append(particle);
    }
    attach(target, overlay);
    after(1150, cleanup);
  }

  function celebrateResult({ target, result = {} } = {}) {
    cleanup();
    if (!target?.append || prefersReducedMotion()) return;
    const reward = getReward(result);
    host(target, 'reward-reveal');
    if (reward.threshold >= 70) {
      const confetti = document.createElement('div');
      confetti.className = 'reward-confetti';
      const count = reward.id === 'master' ? 64 : reward.id === 'gold' ? 44 : 28;
      const colours = ['#81b879', '#f3c55b', '#c3a2d0', '#77b9b2', '#efa38f'];
      for (let i = 0; i < count; i++) {
        const piece = document.createElement('i');
        piece.className = 'reward-confetti-piece';
        piece.style.setProperty('--confetti-x', `${(i * 37 + 11) % 100}%`);
        piece.style.setProperty('--confetti-colour', colours[i % colours.length]);
        piece.style.setProperty('--confetti-drift', `${(i % 2 ? 1 : -1) * (10 + i % 7 * 7)}px`);
        piece.style.setProperty('--confetti-turn', `${(i % 2 ? 1 : -1) * (180 + i * 19)}deg`);
        piece.style.setProperty('--confetti-delay', `${i % 8 * 35}ms`);
        piece.style.setProperty('--confetti-radius', i % 3 ? '2px' : '50%');
        confetti.append(piece);
      }
      attach(target, confetti);
    }
    after(2200, cleanup);
  }

  window.QuizRewards = Object.freeze({ getReward, renderReward, celebrateAnswer, celebrateResult, cleanup });
})();
