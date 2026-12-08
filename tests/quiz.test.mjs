import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

let server, browser, page, baseUrl;
const errors = [];
const storageKey = 'znak-na-czas.results.v1';
let imageNames;

before(async () => {
  server = spawn(process.execPath, ['server.cjs'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  baseUrl = await new Promise((resolve, reject) => {
    server.stdout.once('data', data => resolve(data.toString().match(/http:\/\/localhost:\d+/)[0]));
    server.once('error', reject);
  });
  browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
});

after(async () => { await browser?.close(); server?.kill(); });

beforeEach(async () => {
  errors.length = 0;
  page = await browser.newPage({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(baseUrl);
  await page.locator('#start-quiz').waitFor();
  await page.locator('[data-view="library"]').click();
  imageNames = await page.locator('.sign-card img').evaluateAll(imgs => Object.fromEntries(imgs.map(img => [img.getAttribute('src'), img.alt])));
  await page.locator('[data-view="home"]').click();
});

afterEach(async () => {
  assert.deepEqual(errors, [], 'Brak błędów JavaScript');
  await page.close();
});

async function freezeTime() {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
}

async function correctAnswer() {
  const src = await page.locator('.question-image').getAttribute('src');
  const name = imageNames[src];
  assert.ok(name, 'Pytanie korzysta ze znaku z biblioteki');
  return page.locator('.answer').filter({ has: page.locator('.answer-text', { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) });
}

async function selectCorrect() { await (await correctAnswer()).click(); }
async function selectWrong() {
  const correct = await (await correctAnswer()).getAttribute('data-answer');
  await page.locator(`.answer:not([data-answer="${correct}"])`).first().click();
}
async function next() { await page.locator('#next-question').click(); await page.clock.runFor(32); }
async function savedRecords() { return page.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]'), storageKey); }

test('Baza zawiera 60 prawidłowych obrazów, wyszukiwanie i filtry działają', async () => {
  assert.equal(Object.keys(imageNames).length, 60);
  const data = await page.evaluate(() => ({ count: SIGNS.length, unique: new Set(SIGNS.map(s => s.id)).size, categories: Object.fromEntries(Object.keys(SIGN_CATEGORIES).map(key => [key, SIGNS.filter(s => s.category === key).length])) }));
  assert.equal(data.count, 60);
  assert.equal(data.unique, 60);
  assert.deepEqual(data.categories, { warning: 30, prohibition: 15, mandatory: 15 });
  await page.locator('[data-view="library"]').click();
  assert.equal(await page.locator('.sign-card').count(), 60);
  assert.ok(await page.locator('.sign-card img').evaluateAll(imgs => imgs.every(img => img.complete && img.naturalWidth > 50)));
  assert.ok(await page.locator('.sign-card img').evaluateAll(imgs => imgs.every(img => new URL(img.src).pathname.endsWith('.svg') && getComputedStyle(img).filter === 'none' && getComputedStyle(img).mixBlendMode === 'normal')));
  await page.locator('#library-category').selectOption('prohibition');
  assert.equal(await page.locator('.sign-card').count(), 15);
  await page.locator('#sign-search').fill('predkosc');
  assert.equal(await page.locator('.sign-card').count(), 2);
  await page.locator('#sign-search').fill('<img onerror=alert(1)>');
  assert.equal(await page.locator('.sign-card').count(), 0);
  assert.equal(await page.locator('#library-list img').count(), 0);
});

test('Każdy z 60 znaków to samodzielny wektor SVG, bez bitmap i zewnętrznych zasobów', async () => {
  const assets = await page.evaluate(() => SIGNS.map(sign => ({ id: sign.id, image: sign.image })));
  assert.equal(new Set(assets.map(asset => asset.image)).size, 60);
  for (const asset of assets) {
    assert.equal(asset.image, `assets/signs/${asset.id}.svg`);
    const response = await page.request.get(`${baseUrl}/${asset.image}`);
    assert.equal(response.status(), 200, asset.id);
    assert.match(response.headers()['content-type'], /^image\/svg\+xml/, asset.id);
    const xml = await response.text();
    const parsed = await page.evaluate(source => {
      const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
      const svg = doc.documentElement;
      return {
        valid: svg.localName === 'svg' && !doc.querySelector('parsererror'),
        viewBox: svg.getAttribute('viewBox'),
        bitmap: Boolean(doc.querySelector('image')),
        unsafe: Boolean(doc.querySelector('script, foreignObject')),
        external: Array.from(doc.querySelectorAll('*')).some(el => Array.from(el.attributes).some(a => /^(?:href|xlink:href)$/.test(a.name) && !a.value.startsWith('#'))),
        shapes: doc.querySelectorAll('path, circle, rect, polygon, polyline, ellipse').length
      };
    }, xml);
    assert.equal(parsed.valid, true, `${asset.id}: poprawny XML SVG`);
    assert.ok(parsed.viewBox, `${asset.id}: skalowalny viewBox`);
    assert.equal(parsed.bitmap, false, `${asset.id}: bez bitmap`);
    assert.equal(parsed.unsafe, false, `${asset.id}: bez aktywnego kodu`);
    assert.equal(parsed.external, false, `${asset.id}: bez zewnętrznych zależności`);
    assert.ok(parsed.shapes > 0, `${asset.id}: obecne kształty wektorowe`);
  }
  const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /createElement\(['"]canvas['"]\)|toDataURL|\.crop\b/, 'Quiz nie kadruje już zdjęcia');
});

test('Quiz działa bez zdjęcia, a brak SVG pokazuje czytelny błąd', async () => {
  await page.route('**/znaki.jpg', route => route.abort());
  await page.reload();
  await page.locator('#start-quiz').waitFor();
  await page.locator('#start-quiz').click();
  assert.equal(await page.locator('.question-image').evaluate(img => img.complete && img.naturalWidth > 0), true);
  assert.equal(await page.locator('.answer').count(), 4);
  await page.route('**/assets/signs/w1.svg', route => route.fulfill({ status: 404, body: 'Not found' }));
  await page.reload();
  await page.locator('.error-box').waitFor();
  assert.match(await page.locator('.error-box').innerText(), /assets\/signs\/w1\.svg/);
  assert.equal(await page.locator('#start-quiz').count(), 0);
});

test('Test: szybsza poprawna odpowiedź daje więcej punktów, błąd i upływ czasu dają zero', async () => {
  await page.locator('[data-count="10"]').click();
  await freezeTime();
  await page.locator('#start-quiz').click();
  await page.clock.runFor(32);
  const seen = new Set();
  for (let i = 0; i < 10; i++) {
    const src = await page.locator('.question-image').getAttribute('src');
    assert.ok(!seen.has(src), 'Brak powtórzeń w rundzie');
    seen.add(src);
    assert.equal(await page.locator('.answer').count(), 4);
    assert.equal(await page.locator('#next-question').isDisabled(), true);
    assert.equal(await page.locator('#source-link').isDisabled(), true);
    if (i === 0) { await page.clock.runFor(3000); await selectCorrect(); assert.match(await page.locator('#feedback').innerText(), /\+180 pkt/); }
    else if (i === 1) { await page.clock.runFor(12000); await selectCorrect(); assert.match(await page.locator('#feedback').innerText(), /\+120 pkt/); }
    else if (i === 2) { await selectWrong(); assert.match(await page.locator('#feedback').innerText(), /\+0 pkt/); }
    else if (i === 3) { await page.clock.runFor(15050); assert.match(await page.locator('#feedback').innerText(), /Czas minął/); }
    else await selectCorrect();
    assert.equal(await page.locator('.answer:disabled').count(), 4);
    const score = await page.locator('#live-score').innerText();
    await page.keyboard.press('1');
    assert.equal(await page.locator('#live-score').innerText(), score, 'Nie da się naliczyć punktów drugi raz');
    await next();
  }
  const [record] = await savedRecords();
  assert.equal(record.total, 10);
  assert.equal(record.correct, 8);
  assert.equal(record.answers.length, 10);
  assert.equal(record.answers[2].points, 0);
  assert.equal(record.answers[3].points, 0);
  assert.equal(record.answers[3].elapsed, 15000);
  assert.equal(record.answers[3].timedOut, true);
  assert.equal(record.bestStreak, 6);
  assert.equal(record.rewardId, 'silver');
  assert.equal(await page.locator('.reward-card').getAttribute('data-reward'), 'silver');
  assert.ok(await page.locator('.result-actions').evaluate(el => el.previousElementSibling.classList.contains('reward-card')), 'Następny krok znajduje się zaraz pod nagrodą');
  assert.equal(record.score, record.correct * 100 + record.bonus);
  for (const answer of record.answers) {
    const expected = answer.correct ? 100 + Math.round(100 * (1 - answer.elapsed / 15000)) : 0;
    assert.equal(answer.points, expected);
  }
  assert.equal(await page.locator('.review-item').count(), 2);
  await page.reload();
  await page.locator('#start-quiz').waitFor();
  await page.locator('[data-view="records"]').click();
  assert.equal(await page.locator('tbody tr').count(), 1);
  assert.match(await page.locator('tbody').innerText(), /8\/10/);
  assert.match(await page.locator('.record-reward').innerText(), /Srebrny tropiciel/);
  assert.equal(await page.locator('.reward-step.earned').count(), 2);
});

test('Nauka bez limitu czasu, kategoria i powtórka wyłącznie błędnych znaków', async () => {
  await page.locator('[data-mode="learn"]').click();
  await page.locator('[data-count="10"]').click();
  await page.locator('#category').selectOption('mandatory');
  await freezeTime();
  await page.locator('#start-quiz').click();
  await page.clock.runFor(32);
  for (let i = 0; i < 10; i++) {
    assert.equal(await page.locator('.question-visual .category-label').innerText(), 'Nakazu');
    assert.equal(await page.locator('#timer-value').count(), 0);
    await page.clock.runFor(20000);
    assert.equal(await page.locator('#feedback').innerText(), '', 'Nauka nie kończy się po 15 sekundach');
    if (i < 2) await selectWrong();
    else { await selectCorrect(); assert.match(await page.locator('#feedback').innerText(), /\+100 pkt/); }
    await next();
  }
  let [record] = await savedRecords();
  assert.equal(record.score, 800);
  assert.equal(record.bonus, 0);
  const mistakes = new Set(record.answers.filter(a => !a.correct).map(a => a.signId));
  await page.locator('#retry-errors').click();
  await page.clock.runFor(32);
  for (let i = 0; i < 2; i++) {
    const id = await (await correctAnswer()).getAttribute('data-answer');
    assert.ok(mistakes.has(id));
    mistakes.delete(id);
    await selectCorrect();
    await next();
  }
  assert.equal(mistakes.size, 0);
  [record] = await savedRecords();
  assert.equal(record.total, 2);
  assert.equal(record.correct, 2);
  assert.equal(record.retry, true);
  assert.equal(record.mode, 'learn');
  assert.equal(record.score, 200);
  assert.equal(record.rewardId, 'master');
  assert.match(await page.locator('.reward-eyebrow').innerText(), /Powtórka błędów/);
  await page.locator('[data-view="records"]').click();
  assert.equal(await page.locator('.reward-step.earned').count(), 2, 'Krótka powtórka nie odblokowuje wyższych odznak kolekcji');
});

test('Wszystkie pytania w wybranej kategorii: bez powtórzeń, poprawna liczba pytań', async () => {
  await page.locator('#category').selectOption('prohibition');
  await page.locator('[data-count="60"]').click();
  await page.locator('[data-mode="learn"]').click();
  await freezeTime();
  await page.locator('#start-quiz').click();
  await page.clock.runFor(32);
  const seen = new Set();
  for (let i = 0; i < 15; i++) {
    const src = await page.locator('.question-image').getAttribute('src');
    assert.ok(!seen.has(src));
    seen.add(src);
    assert.match(await page.locator('.question-number').innerText(), new RegExp(`Pytanie ${i + 1} z 15`));
    assert.equal(await page.locator('.question-visual .category-label').innerText(), 'Zakazu');
    await selectCorrect();
    await next();
  }
  assert.equal((await savedRecords())[0].score, 1500);
});

test('Przerwanie rundy nie zapisuje wyniku, można odrzucić przerwanie', async () => {
  await freezeTime();
  await page.locator('#start-quiz').click();
  await page.clock.runFor(32);
  page.once('dialog', d => d.dismiss());
  await page.locator('#quit-quiz').click();
  assert.equal(await page.locator('.question-image').count(), 1);
  page.once('dialog', d => d.accept());
  await page.locator('#quit-quiz').click();
  assert.equal(await page.locator('#start-quiz').count(), 1);
  assert.deepEqual(await savedRecords(), []);
  await page.clock.runFor(20000);
  assert.equal(await page.locator('#feedback').count(), 0, 'Timer nie działa po opuszczeniu quizu');
});

test('Obsługa klawiaturą: odpowiedzi 1–4 i kolejne pytanie przez Enter', async () => {
  await freezeTime();
  await page.locator('#start-quiz').click();
  await page.clock.runFor(32);
  const options = await page.locator('.answer').evaluateAll(buttons => buttons.map(b => b.dataset.answer));
  const correct = await (await correctAnswer()).getAttribute('data-answer');
  await page.keyboard.press(String(options.indexOf(correct) + 1));
  assert.equal(await page.locator('.answer.correct').count(), 1);
  assert.match(await page.locator('#feedback').innerText(), /Dobra odpowiedź/);
  await page.keyboard.press('Enter');
  await page.clock.runFor(32);
  assert.match(await page.locator('.question-number').innerText(), /Pytanie 2 z 20/);
});

test('Telefon 320–390 px i desktop: bez poziomego przewijania, dialog ze zdjęciem', async () => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Ekran główny ${width}px`);
  }
  await page.locator('#source-link').click();
  assert.equal(await page.locator('#source-dialog').evaluate(d => d.open), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#source-dialog').evaluate(d => d.open), false);
  await page.locator('#start-quiz').click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Quiz ${width}px`);
  }
});

test('Brak możliwości zapisu lokalnego nie blokuje quizu', async () => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  await context.addInitScript(() => {
    Object.defineProperty(Storage.prototype, 'setItem', { value() { throw new DOMException('Storage blocked', 'SecurityError'); } });
  });
  const blockedPage = await context.newPage();
  await blockedPage.goto(baseUrl);
  await blockedPage.locator('#start-quiz').waitFor();
  assert.match(await blockedPage.locator('.storage-warning').innerText(), /blokuje zapis/);
  await blockedPage.locator('#start-quiz').click();
  assert.equal(await blockedPage.locator('.answer').count(), 4);
  await context.close();
});

test('Poprawne odpowiedzi animują punkty, mistrz dostaje konfetti, efekty nie blokują gry', async () => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('[data-count="10"]').click();
  await freezeTime();
  await page.locator('#hero-start').click();
  const timerOrder = await page.locator('.question-panel').evaluate(panel => Array.from(panel.children).map(el => el.className));
  assert.ok(timerOrder.indexOf('timer-row') < timerOrder.indexOf('answers'));
  await page.clock.runFor(32);
  for (let i = 0; i < 10; i++) {
    await selectCorrect();
    assert.equal(await page.locator('.answer-celebration').count(), 1);
    assert.equal(await page.locator('.answer-particle').count(), 12);
    assert.equal(await page.locator('.answer-celebration').evaluate(el => getComputedStyle(el).pointerEvents), 'none');
    assert.match(await page.locator('#live-streak').innerText(), new RegExp(`${i + 1} z rzędu`));
    assert.equal(await page.locator('#next-question').isEnabled(), true);
    // Odpowiedź i nagroda nie narzucają oczekiwania na koniec animacji.
    await next();
    assert.equal(await page.locator('.answer-celebration').count(), 0);
  }
  assert.equal(await page.locator('.reward-card').getAttribute('data-reward'), 'master');
  assert.equal(await page.locator('.reward-confetti-piece').count(), 64);
  assert.equal(await page.locator('.reward-confetti').evaluate(el => getComputedStyle(el).pointerEvents), 'none');
  const [record] = await savedRecords();
  assert.equal(record.bestStreak, 10);
  assert.equal(record.score, record.correct * 100 + record.bonus);
  assert.equal(record.rewardId, 'master');
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Wynik z nagrodą ${width}px`);
    if (width === 390) {
      await page.evaluate(() => window.scrollTo(0, 0));
      const positions = await page.evaluate(() => ({ action: document.querySelector('.result-actions .primary-button').getBoundingClientRect().bottom, nav: document.querySelector('.sidebar nav').getBoundingClientRect().top }));
      assert.ok(positions.action < positions.nav, `Przycisk kolejnej rundy jest widoczny nad dolną nawigacją: ${JSON.stringify(positions)}`);
    }
  }
  await page.locator('#change-settings').click();
  assert.equal(await page.locator('.reward-confetti-piece, .reward-reveal').count(), 0);
  await page.clock.runFor(3000);
  assert.equal(await page.locator('#hero-start').count(), 1);
});

test('Ograniczony ruch zachowuje nagrody, lecz wyłącza efekty; błędy zerują serię', async () => {
  await page.locator('[data-mode="learn"]').click();
  await page.locator('[data-count="10"]').click();
  await freezeTime();
  await page.locator('#start-quiz').click();
  await page.clock.runFor(32);
  for (let i = 0; i < 10; i++) {
    if (i === 3) {
      await selectWrong();
      assert.match(await page.locator('#live-streak').innerText(), /Nowa szansa/);
    } else await selectCorrect();
    assert.equal(await page.locator('.answer-celebration, .answer-particle').count(), 0);
    await next();
  }
  assert.equal(await page.locator('.reward-card').getAttribute('data-reward'), 'gold');
  assert.equal(await page.locator('.reward-confetti-piece, .reward-reveal').count(), 0);
  assert.equal(await page.locator('.reward-medal-svg').count(), 1);
  assert.equal(await page.locator('.reward-medal').evaluate(el => getComputedStyle(el).animationName), 'none');
  assert.equal((await savedRecords())[0].bestStreak, 6);
});

test('Mobile ma podpisaną nawigację u dołu, zegar przed odpowiedziami i czytelne cele dotykowe', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#hero-start').click();
  const layout = await page.evaluate(() => {
    const timer = document.querySelector('.timer-row').getBoundingClientRect();
    const answers = document.querySelector('.answers').getBoundingClientRect();
    const nav = document.querySelector('.sidebar nav').getBoundingClientRect();
    const button = document.querySelector('.answer');
    const label = document.querySelector('.nav-item');
    return { timerAbove: timer.bottom < answers.top, navBottom: nav.bottom, screen: innerHeight, buttonHeight: button.getBoundingClientRect().height, answerFont: parseFloat(getComputedStyle(button).fontSize), navFont: parseFloat(getComputedStyle(label).fontSize) };
  });
  assert.equal(layout.timerAbove, true);
  assert.ok(Math.abs(layout.navBottom - layout.screen) < 2);
  assert.ok(layout.buttonHeight >= 44);
  assert.ok(layout.answerFont >= 13);
  assert.ok(layout.navFont >= 10);
});
