const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../assets/analytics.js'), 'utf8');
const choiceKey = 'brag_website_analytics';

function boot({ host = 'bragbag.app', choice, globalPrivacyControl, doNotTrack, blocked = false } = {}) {
  const values = { ph_phc_old_posthog: 'legacy identifier', __ph_opt_in_out_phc_old: '1', unrelated: 'keep' };
  if (choice) values[choiceKey] = choice;
  const scripts = [];
  const session = new Map([['brag_website_source', 'legacy attribution']]);
  let reloads = 0;
  const button = { hidden: false, addEventListener(event, callback) { this[event] = callback; } };
  const status = {};
  const settings = { hidden: true, querySelector(selector) { return selector === 'button' ? button : status; } };
  const document = {
    querySelector() { return settings; },
    createElement() { return { setAttribute(key, value) { this[key] = value; } }; },
    body: { appendChild(script) { scripts.push(script); } }
  };
  const localStorage = Object.assign(values, {
    getItem(key) { if (blocked) throw new Error('blocked'); return this[key] ?? null; },
    setItem(key, value) { this[key] = value; },
    removeItem(key) { delete this[key]; }
  });
  vm.runInNewContext(source, {
    navigator: { globalPrivacyControl, doNotTrack },
    location: { hostname: host, reload() { reloads++; } },
    document,
    localStorage,
    sessionStorage: { removeItem(key) { session.delete(key); } }
  });
  return { scripts, localStorage, session, button, settings, status, get reloads() { return reloads; } };
}

const visitor = boot();
assert.equal(visitor.scripts.length, 1);
assert.equal(visitor.scripts[0].type, 'module');
assert.equal(visitor.scripts[0].src, 'https://static.cloudflareinsights.com/beacon.min.js');
assert.match(JSON.parse(visitor.scripts[0]['data-cf-beacon']).token, /^[a-f0-9]{32}$/);
assert.equal(visitor.localStorage[choiceKey], undefined);
assert.equal(visitor.localStorage.ph_phc_old_posthog, undefined);
assert.equal(visitor.localStorage.__ph_opt_in_out_phc_old, undefined);
assert.equal(visitor.localStorage.unrelated, 'keep');
assert.equal(visitor.session.has('brag_website_source'), false);
visitor.button.click();
assert.equal(visitor.localStorage[choiceKey], 'declined');
assert.equal(visitor.reloads, 1);

const declined = boot({ choice: 'declined' });
assert.equal(declined.scripts.length, 0);
assert.equal(declined.button.textContent, 'Enable website analytics');
declined.button.click();
assert.equal(declined.localStorage[choiceKey], undefined);
assert.equal(declined.reloads, 1);

assert.equal(boot({ choice: 'accepted' }).scripts.length, 1);
assert.equal(boot({ host: 'www.bragbag.app' }).scripts.length, 1);
assert.equal(boot({ host: 'localhost' }).scripts.length, 0);
assert.equal(boot({ host: 'nicoledyan.github.io' }).scripts.length, 0);
assert.equal(boot({ globalPrivacyControl: true, choice: 'accepted' }).scripts.length, 0);
assert.equal(boot({ doNotTrack: '1' }).scripts.length, 0);
assert.equal(boot({ blocked: true }).scripts.length, 0);
console.log('PASS: Cloudflare beacon, legacy opt-outs, browser privacy signals, preview exclusion, opt-out controls and obsolete storage cleanup. No network events sent.');
