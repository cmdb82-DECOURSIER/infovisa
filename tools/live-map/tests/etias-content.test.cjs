const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '../../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const locale = ['fr', 'en', 'de', 'es', 'pt'];
const fee = /(?:€20|20 €)/;
const outdated = /(?<!\d)7\s*(?:&nbsp;\s*)?€|€\s*7\b|\b[QT]4 2026\b|\bETIAS 2026\b|quatrième trimestre 2026|4\.(?:º trimestre de | Quartal )2026|late 2026/iu;

test('ETIAS guides and search metadata use the standard fee and the 2027 target', () => {
  for (const lang of locale) {
    const html = read(lang + '/etias.html');
    assert.doesNotMatch(html, outdated, lang);
    assert.match(html, /href="https:\/\/travel-europe\.europa\.eu\/etias"/, lang);
    for (const kind of ['name="description"', 'name="twitter:description"', 'property="og:description"']) {
      const copy = html.match(new RegExp('<meta ' + kind + ' content="([^"]*)"'))?.[1];
      assert.match(copy, fee, lang + ' ' + kind);
      assert.match(copy, /2027/, lang + ' ' + kind);
    }
    const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map(([, json]) => JSON.parse(json));
    assert.match(schemas.find(schema => schema['@type'] === 'Article').description ?? html, fee, lang);
    for (const file of ['index.html', 'faq.html']) assert.doesNotMatch(read(lang + '/' + file), outdated, lang + '/' + file);
  }
  for (const lang of locale) {
    const home = lang === 'fr' ? 'index.html' : lang + '/live/index.html';
    assert.doesNotMatch(read(home), outdated, home);
  }
});

test('ETIAS calculator uses €20 for an adult and no fee for age-exempt applicants', () => {
  const script = read('fr/frais-et-couts.html').match(/<script>\s*(\/\/ Calculator logic[\s\S]*?)<\/script>/)[1];
  for (const [age, expected] of [['adult', '20 €'], ['teen', '0 €'], ['child', '0 €'], ['under6', '0 €'], ['senior', '0 €']]) {
    const values = {age, type: 'ETIAS', provider: 'vfs', ins: 'yes', nb: '1', acc: 'yes'};
    const results = new Map();
    const document = {
      getElementById: id => ({ value: values[id.slice(5)] }),
      querySelector: selector => {
        if (!results.has(selector)) results.set(selector, { style: {} });
        return results.get(selector);
      },
      querySelectorAll: () => [],
    };
    vm.runInNewContext(script, { document });
    assert.equal(results.get('[data-out="totalAll"]').textContent, expected, age);
  }
  const window = {};
  vm.runInNewContext(read('assets/js/visa-data.js'), { window });
  assert.equal(window.FEES_2026.etias.value, 20);
  assert.match(read('assets/js/map.js'), /ETIAS \(demandes non ouvertes\)/);
});
