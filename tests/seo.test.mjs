import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const canonical = 'https://oosebossoo.github.io/znaki-na-czas/';
let server, browser, baseUrl;

before(async () => {
  server = spawn(process.execPath, ['server.cjs'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  baseUrl = await new Promise((resolve, reject) => {
    server.stdout.once('data', data => resolve(data.toString().match(/http:\/\/localhost:\d+/)[0]));
    server.once('error', reject);
  });
  browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
});

after(async () => { await browser?.close(); server?.kill(); });

test('Nazwa i opis quizu są dostępne w HTML bez JavaScriptu i bez zgody na Analytics', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    const response = await page.goto(baseUrl);
    assert.equal(response.status(), 200);
    assert.doesNotMatch(response.headers()['x-robots-tag'] || '', /noindex|none/i);
    assert.match(await page.title(), /Znak na czas.*quiz.*znaków drogowych/);
    assert.equal(await page.locator('main h1').count(), 1);
    assert.match(await page.locator('main h1').innerText(), /Znak na czas/);
    const content = await page.locator('main').innerText();
    assert.match(content, /60 znaków drogowych/);
    assert.match(content, /30 ostrzegawczych, 15 zakazu i 15 nakazu/);
    assert.match(content, /bez zakładania konta/);
    assert.equal(await page.locator('#analytics-banner').isVisible(), false);
    assert.equal(await page.locator('#learning-guide').isVisible(), true);
    assert.ok((await page.locator('meta[name="description"]').getAttribute('content')).includes('darmowy quiz'));
    assert.equal(await page.locator('meta[name="robots"][content*="noindex"]').count(), 0);
  } finally { await page.close(); }
});

test('Poradnik pozostaje na stronie głównej po zmianie ustawień i powrocie z quizu', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(baseUrl);
    await page.locator('#start-quiz').waitFor();
    const original = await page.locator('#learning-guide').textContent();
    await page.locator('[data-mode="learn"]').click();
    await page.locator('[data-count="10"]').click();
    assert.equal(await page.locator('#learning-guide').count(), 1);
    assert.equal(await page.locator('#learning-guide').textContent(), original);
    assert.ok(await page.locator('#learning-guide').evaluate(el => el.previousElementSibling.contains(document.querySelector('#start-quiz'))), 'Poradnik znajduje się pod ustawieniami quizu');
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Poradnik ${width}px`);
    }
    await page.locator('[data-view="library"]').click();
    assert.equal(await page.locator('#learning-guide').count(), 0);
    await page.locator('[data-view="home"]').click();
    assert.equal(await page.locator('#learning-guide').textContent(), original);
    await page.locator('#start-quiz').click();
    assert.equal(await page.locator('#learning-guide').count(), 0, 'Tekst poradnika nie zajmuje miejsca podczas rundy');
    assert.equal(await page.locator('.answer').count(), 4);
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#quit-quiz').click();
    assert.equal(await page.locator('#learning-guide').count(), 1);
    assert.equal(await page.locator('#learning-guide').textContent(), original);
  } finally { await page.close(); }
});

test('Adres kanoniczny, mapa witryny i metadane odnoszą się do publicznego adresu projektu', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto(`${baseUrl}/index.html?example=1`);
    assert.equal(await page.locator('link[rel="canonical"]').count(), 1);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), canonical);
    assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), canonical);
    assert.equal(await page.locator('meta[property="og:site_name"]').getAttribute('content'), 'Znak na czas');
    const response = await page.request.get(baseUrl + '/' + await page.locator('link[rel="sitemap"]').getAttribute('href'));
    assert.equal(response.status(), 200);
    assert.match(response.headers()['content-type'], /application\/xml/);
    const xml = await response.text();
    // Osobna karta z JS do użycia parsera XML, bez uruchamiania quizu i pomiaru.
    const parser = await browser.newPage();
    try {
      const result = await parser.evaluate(xml => {
        const doc = new DOMParser().parseFromString(xml, 'application/xml');
        return { error: Boolean(doc.querySelector('parsererror')), namespace: doc.documentElement.namespaceURI, locations: Array.from(doc.querySelectorAll('url > loc')).map(el => el.textContent.trim()) };
      }, xml);
      assert.equal(result.error, false);
      assert.equal(result.namespace, 'http://www.sitemaps.org/schemas/sitemap/0.9');
      assert.deepEqual(result.locations, [canonical]);
    } finally { await parser.close(); }
  } finally { await page.close(); }
});

test('Dane strukturalne opisują rzeczywistą aplikację, bez wymyślonych ocen', async () => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  try {
    await page.goto(baseUrl);
    const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    assert.equal(data['@context'], 'https://schema.org');
    assert.equal(data['@type'], 'WebApplication');
    assert.equal(data.url, canonical);
    assert.equal(data.name, 'Znak na czas');
    assert.equal(data.isAccessibleForFree, true);
    assert.equal(data.inLanguage, 'pl-PL');
    assert.equal(data.aggregateRating, undefined);
    assert.equal(data.review, undefined);
  } finally { await page.close(); }
});
