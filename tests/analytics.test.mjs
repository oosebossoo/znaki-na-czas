import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ID = 'G-TEST123456';
const KEY = 'znak-na-czas.analytics-consent.v1';
const config = (id = ID, hosts = ['localhost']) => `window.QUIZ_ANALYTICS_CONFIG = ${JSON.stringify({ measurementId: id, allowedHosts: hosts })};`;
let server, browser, context, page, baseUrl, tagRequests, errors;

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
  errors = [];
  tagRequests = [];
  context = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' });
  // Nigdy nie wysyłamy testowych wizyt do prawdziwego Analytics.
  await context.route('https://www.googletagmanager.com/**', route => {
    tagRequests.push(route.request().url());
    return route.fulfill({ contentType: 'text/javascript', body: '/* Google tag isolated in tests */' });
  });
  await context.route(/https:\/\/[^/]*google-analytics\.com\//, route => route.abort());
  await context.route('**/analytics-config.js', route => route.fulfill({ contentType: 'text/javascript', body: config() }));
  page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
});

afterEach(async () => {
  assert.deepEqual(errors, [], 'Brak błędów JavaScript');
  await context.close();
});

async function open(url = baseUrl) {
  await page.goto(url);
  await page.locator('#start-quiz').waitFor();
}
async function commands() { return page.evaluate(() => (window.dataLayer || []).map(args => Array.from(args))); }
async function events(name) { return (await commands()).filter(args => args[0] === 'event' && (!name || args[1] === name)); }
async function allow() {
  await page.locator('#analytics-accept').click();
  await page.waitForFunction(() => document.querySelector('#google-analytics-tag'));
}
async function settings() {
  await page.locator('#analytics-settings').click();
  assert.equal(await page.locator('#analytics-banner').isVisible(), true);
}

test('Brak identyfikatora lub nieprodukcyjny host wyłączają Google i banner', async () => {
  for (const body of [config(''), config(ID, ['oosebossoo.github.io']), config('G-<script>')]) {
    await page.route('**/analytics-config.js', route => route.fulfill({ contentType: 'text/javascript', body }));
    await open();
    assert.equal(await page.locator('#analytics-banner').isVisible(), false);
    assert.equal(await page.locator('#analytics-settings').isVisible(), false);
    assert.equal(await page.locator('#google-analytics-tag').count(), 0);
    assert.equal(tagRequests.length, 0);
    assert.deepEqual(await commands(), []);
  }
});

test('Przed zgodą nie ma połączeń z Google; quiz działa także bez decyzji', async () => {
  await open();
  assert.equal(await page.locator('#analytics-banner').isVisible(), true);
  assert.deepEqual(await commands(), []);
  assert.equal(tagRequests.length, 0);
  await page.setViewportSize({ width: 390, height: 844 });
  const sizes = await page.locator('.analytics-consent-actions button').evaluateAll(buttons => buttons.map(button => ({ width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height })));
  assert.equal(sizes[0].width, sizes[1].width);
  assert.ok(sizes.every(button => button.height >= 44));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.locator('#hero-start').click();
  assert.equal(await page.locator('.answer').count(), 4);
  assert.equal(await page.locator('#analytics-banner').isVisible(), false);
  assert.equal(await page.locator('#analytics-settings').isDisabled(), true);
  assert.deepEqual(await commands(), []);
  assert.equal(tagRequests.length, 0);
});

test('Odmowa jest pamiętana, a późniejsza zgoda ładuje jeden tag i jedną odsłonę', async () => {
  await open(`${baseUrl}/?email=private@example.test#secret`);
  await page.locator('#analytics-reject').click();
  await page.reload();
  await page.locator('#start-quiz').waitFor();
  assert.equal(await page.locator('#analytics-banner').isVisible(), false);
  assert.equal(tagRequests.length, 0);
  await settings();
  await allow();
  await page.waitForFunction(() => document.querySelector('#google-analytics-tag').src.includes('G-TEST123456'));
  const calls = await commands();
  assert.deepEqual(calls[0], ['consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }]);
  assert.equal(calls[1][2].analytics_storage, 'granted');
  assert.equal(calls[1][2].ad_storage, 'denied');
  const configuration = calls.find(args => args[0] === 'config')[2];
  assert.equal(configuration.send_page_view, false);
  assert.equal(configuration.allow_google_signals, false);
  assert.equal(configuration.allow_ad_personalization_signals, false);
  assert.equal(configuration.cookie_path, '/');
  assert.equal(configuration.cookie_expires, 30 * 24 * 60 * 60);
  assert.equal((await events('page_view')).length, 1);
  assert.equal((await events('page_view'))[0][2].page_location, baseUrl + '/');
  assert.doesNotMatch(JSON.stringify(calls), /private@example|secret/);
  await page.locator('[data-view="library"]').click();
  await page.locator('[data-view="records"]').click();
  await page.locator('[data-view="home"]').click();
  assert.equal((await events('page_view')).length, 1, 'Zakładki aplikacji nie zawyżają odsłon');
  await settings();
  await allow();
  assert.equal(await page.locator('#google-analytics-tag').count(), 1);
  assert.equal((await events('page_view')).length, 1);
});

test('Zgoda działa po odświeżeniu i nie odtwarza wcześniejszych zdarzeń', async () => {
  await open();
  assert.equal(await page.evaluate(() => QuizAnalytics.trackQuiz('quiz_start', { mode: 'test', total: 10 })), false);
  await allow();
  assert.equal((await events('quiz_start')).length, 0);
  await page.reload();
  await page.locator('#start-quiz').waitFor();
  assert.equal(await page.locator('#analytics-banner').isVisible(), false);
  assert.equal(await page.locator('#google-analytics-tag').count(), 1);
  assert.equal((await events('page_view')).length, 1);
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
  assert.equal(saved.choice, 'granted');
  assert.equal(saved.measurementId, ID);
});

test('Zdarzenia rozpoczęcia i ukończenia rundy nie zawierają odpowiedzi ani wyników', async () => {
  await open();
  await allow();
  await page.locator('[data-mode="learn"]').click();
  await page.locator('[data-count="10"]').click();
  await page.locator('#start-quiz').click();
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => new Promise(requestAnimationFrame));
    const correct = await page.evaluate(() => SIGNS.find(sign => new URL(sign.image, location.href).href === document.querySelector('.question-image').src).id);
    await page.locator(`[data-answer="${correct}"]`).click();
    await page.locator('#next-question').click();
  }
  assert.equal((await events('quiz_start')).length, 1);
  assert.equal((await events('quiz_complete')).length, 1);
  assert.equal((await events('page_view')).length, 1);
  for (const event of [...await events('quiz_start'), ...await events('quiz_complete')]) {
    assert.deepEqual(event[2], { send_to: ID, quiz_mode: 'learn', question_count: 10, quiz_category: 'all', is_retry: false });
  }
  assert.equal(await page.evaluate(() => QuizAnalytics.trackQuiz('answer', { mode: 'learn', total: 10, score: 1000 })), false);
  assert.doesNotMatch(JSON.stringify(await events()), /"score"|"answers"|"signId"|"selectedId"|"rewardId"/);
});

test('Wycofanie zgody blokuje zdarzenia i usuwa tylko własne pliki cookie', async () => {
  await open();
  await allow();
  await page.evaluate(() => {
    document.cookie = 'znak_ga_fixture=remove; path=/';
    document.cookie = 'unrelated_cookie=keep; path=/';
    localStorage.setItem('my-quiz-progress', 'keep');
  });
  await settings();
  await page.locator('#analytics-reject').click();
  assert.equal(await page.evaluate(id => window[`ga-disable-${id}`], ID), true);
  assert.doesNotMatch(await page.evaluate(() => document.cookie), /znak_ga_fixture/);
  assert.match(await page.evaluate(() => document.cookie), /unrelated_cookie=keep/);
  assert.equal(await page.evaluate(() => localStorage.getItem('my-quiz-progress')), 'keep');
  const before = (await events()).length;
  assert.equal(await page.evaluate(() => QuizAnalytics.trackQuiz('quiz_start', { mode: 'test', total: 10 })), false);
  assert.equal((await events()).length, before);
  assert.equal((await commands()).at(-1)[2].analytics_storage, 'denied');
  await page.reload();
  await page.locator('#start-quiz').waitFor();
  assert.equal(await page.locator('#google-analytics-tag').count(), 0);
});

test('Stara, uszkodzona lub dotycząca innej usługi zgoda nie uruchamia pomiaru', async () => {
  await open();
  const choices = [
    JSON.stringify({ version: 1, measurementId: ID, choice: 'granted', timestamp: 0 }),
    JSON.stringify({ version: 1, measurementId: 'G-OTHER12345', choice: 'granted', timestamp: Date.now() }),
    JSON.stringify({ version: 1, measurementId: ID, choice: 'granted', timestamp: Date.now() + 86400000 }),
    '{invalid json'
  ];
  for (const saved of choices) {
    await page.evaluate(({ key, saved }) => localStorage.setItem(key, saved), { key: KEY, saved });
    await page.reload();
    await page.locator('#start-quiz').waitFor();
    assert.equal(await page.locator('#analytics-banner').isVisible(), true);
    assert.equal(await page.locator('#google-analytics-tag').count(), 0);
  }
  assert.equal(tagRequests.length, 0);
});

test('Blokada pamięci lub skryptu Google nie psuje quizu', async () => {
  await page.addInitScript(() => {
    Object.defineProperty(Storage.prototype, 'setItem', { value() { throw new DOMException('Storage blocked', 'SecurityError'); } });
  });
  await page.route('https://www.googletagmanager.com/**', route => route.abort());
  await open();
  await allow();
  await page.waitForFunction(() => document.querySelector('#analytics-consent-status').textContent.includes('niedostępny'));
  assert.equal(await page.locator('#start-quiz').isEnabled(), true);
  await page.locator('#start-quiz').click();
  assert.equal(await page.locator('.answer').count(), 4);
  assert.equal(await page.evaluate(() => QuizAnalytics.trackQuiz('quiz_start', { mode: 'learn', total: 10 })), false);
});

test('Wycofanie zgody w innej karcie blokuje pomiar w otwartych kartach', async () => {
  await open();
  await allow();
  const other = await context.newPage();
  await other.goto(baseUrl);
  await other.locator('#start-quiz').waitFor();
  assert.equal(await other.locator('#google-analytics-tag').count(), 1);
  await settings();
  await page.locator('#analytics-reject').click();
  await other.waitForFunction(id => window[`ga-disable-${id}`] === true, ID);
  assert.equal(await other.evaluate(() => QuizAnalytics.trackQuiz('quiz_start', { mode: 'test', total: 10 })), false);
  await other.close();
});

test('GitHub Pages: ścieżka projektu jest zachowana w odsłonie i w ustawieniach cookie', async () => {
  await page.route(`${baseUrl}/project/**`, async route => {
    const pathname = new URL(route.request().url()).pathname.replace('/project/', '/');
    if (pathname === '/analytics-config.js') return route.fulfill({ contentType: 'text/javascript', body: config() });
    const response = await page.request.get(baseUrl + pathname);
    return route.fulfill({ response });
  });
  await open(`${baseUrl}/project/index.html?private=remove`);
  await allow();
  const calls = await commands();
  assert.equal(calls.find(args => args[0] === 'config')[2].cookie_path, '/project/');
  assert.equal((await events('page_view'))[0][2].page_location, `${baseUrl}/project/index.html`);
  assert.equal(await page.locator('.analytics-banner a').getAttribute('href'), 'privacy.html');
});
