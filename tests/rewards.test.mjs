import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const code = await readFile(new URL('../rewards.js', import.meta.url), 'utf8');
const context = { window: {}, setTimeout, clearTimeout };
vm.runInNewContext(code, context);
const { getReward, renderReward } = context.window.QuizRewards;

test('Nagrody mają jasne, dokładne progi poprawności', () => {
  const examples = [[0,'starter'],[49,'starter'],[50,'bronze'],[69,'bronze'],[70,'silver'],[89,'silver'],[90,'gold'],[99,'gold'],[100,'master']];
  for (const [correct, expected] of examples) {
    const result = getReward({ correct, total: 100, mode: 'test' });
    assert.equal(result.id, expected, `${correct}%`);
    assert.equal(result.earned, correct >= 50);
  }
});

test('Zaokrąglenie procentów nie podwyższa odznaki', () => {
  assert.equal(getReward({ correct: 49, total: 99 }).id, 'starter');
  assert.equal(getReward({ correct: 69, total: 99 }).id, 'bronze');
  assert.equal(getReward({ correct: 89, total: 99 }).id, 'silver');
  assert.equal(getReward({ correct: 199, total: 200 }).id, 'gold');
  assert.equal(getReward({ correct: 29, total: 58 }).id, 'bronze');
  assert.equal(getReward({ correct: 7, total: 10 }).id, 'silver');
  assert.equal(getReward({ correct: 9, total: 10 }).id, 'gold');
  assert.equal(getReward({ correct: 1, total: 1 }).id, 'master');
});

test('Następny cel wskazuje minimalną liczbę poprawnych odpowiedzi', () => {
  const result = getReward({ correct: 8, total: 15 });
  assert.equal(result.id, 'bronze');
  assert.equal(result.nextThreshold, 70);
  assert.equal(result.correctNeeded, 3);
  assert.equal(getReward({ correct: 15, total: 15 }).nextThreshold, null);
  assert.equal(getReward({ correct: 15, total: 15 }).progress, 100);
});

test('Nauka i powtórki są oznaczone zgodnie z kontekstem rundy', () => {
  assert.equal(getReward({ correct: 9, total: 10, mode: 'learn' }).contextLabel, 'Spokojna nauka');
  assert.equal(getReward({ correct: 2, total: 2, mode: 'learn', retry: true }).contextLabel, 'Powtórka błędów');
  assert.match(renderReward({ correct: 2, total: 2, mode: 'learn', retry: true }), /Powtórka błędów/);
  assert.match(renderReward({ correct: 7, total: 10, mode: 'learn' }), /Spokojna nauka/);
});

test('Puste lub uszkodzone wyniki nie otrzymują medali', () => {
  for (const result of [{}, { correct: 0, total: 0 }, { correct: 10, total: -1 }, { correct: NaN, total: 10 }, { correct: Infinity, total: 10 }]) {
    assert.equal(getReward(result).id, 'starter');
  }
  assert.equal(getReward({ correct: 100, total: 10 }).correct, 10);
  assert.equal(getReward({ correct: 10, total: 10, bestStreak: 100 }).bestStreak, 10);
});

test('Komponent prezentuje osiągnięcie i nie wstrzykuje danych wyniku jako HTML', () => {
  const input = { correct: 9, total: 10, mode: '<img src=x onerror=alert(1)>', bestStreak: 5 };
  const html = renderReward(input);
  assert.match(html, /data-reward="gold"/);
  assert.match(html, /Złoty znawca/);
  assert.match(html, /Najlepsza seria: 5/);
  assert.match(html, /Mistrz 100%/);
  assert.doesNotMatch(html, /<img|onerror/);
  assert.equal(input.correct, 9, 'Moduł nie zmienia danych i punktacji');
});

test('Nagroda pokazuje punkty także przy wyniku zero, z formatowaniem polskim', () => {
  const zero = renderReward({ correct: 0, total: 10, score: 0 });
  assert.match(zero, /class="reward-score"><strong>0<\/strong><span>pkt<\/span>/);
  const earned = renderReward({ correct: 9, total: 10, score: 1600 });
  assert.match(earned, /class="reward-score"><strong>1\s600<\/strong><span>pkt<\/span>/);
  assert.ok(earned.indexOf('class="reward-score"') < earned.indexOf('class="reward-accuracy"'));
  assert.match(earned, /TWOJA ODZNAKA ZA RUNDĘ/);
  assert.doesNotMatch(earned, /NOWA ODZNAKA/);
});

test('Wynik punktowy ignoruje tekst, wartości niefinitywne i bezpiecznie ogranicza liczby', () => {
  for (const score of [undefined, '<img onerror=alert(1)>', '1600', Infinity, NaN]) {
    const html = renderReward({ correct: 9, total: 10, score });
    assert.doesNotMatch(html, /class="reward-score"|<img|onerror/);
  }
  assert.match(renderReward({ score: -5 }), /class="reward-score"><strong>0<\/strong>/);
  assert.match(renderReward({ score: 1600.9 }), /class="reward-score"><strong>1\s600<\/strong>/);
  const bounded = renderReward({ score: Number.MAX_VALUE });
  assert.ok(bounded.includes(Number.MAX_SAFE_INTEGER.toLocaleString('pl-PL')));
});
