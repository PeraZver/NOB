const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class Element {
  constructor() {
    this.listeners = {};
    this.children = [];
    this.style = {};
    this.dataset = {};
    this.classList = { toggle() {} };
    this.value = '';
  }

  addEventListener(type, listener) {
    (this.listeners[type] ||= []).push(listener);
  }

  dispatch(type, event = {}) {
    for (const listener of this.listeners[type] || []) listener(event);
  }

  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
  }

  set innerHTML(value) {
    if (value === '') this.children = [];
  }

  contains(element) {
    return element === this || this.children.some(child => child.contains(element));
  }

  setAttribute() {}
}

function loadModule(filename, context, result = '') {
  const source = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', filename), 'utf8')
    .replace(/^import .* from .*;\s*$/gm, '')
    .replace(/^export function /gm, 'function ');
  return vm.runInNewContext(`(function () { ${source}\n${result} })()`, context);
}

function setup() {
  const container = new Element();
  const search = new Element();
  const suggestions = new Element();
  const campaigns = new Element();
  container.appendChild(search);
  container.appendChild(suggestions);
  const elements = { 'search-box': search, suggestions, campaignList: campaigns };
  const document = new Element();
  document.getElementById = id => elements[id] || null;
  document.querySelectorAll = () => [];
  document.createElement = () => new Element();
  document.dispatchEvent = event => document.dispatch(event.type, event);

  const requests = [];
  const fetch = url => {
    if (url === '/brigades') {
      return Promise.resolve({ json: async () => [
        { id: 1, name: 'First Brigade', has_campaigns: true },
        { id: 2, name: 'Second Brigade', has_campaigns: true }
      ] });
    }
    return new Promise(resolve => requests.push({ url, resolve }));
  };
  const context = {
    document, fetch, console, setTimeout,
    CustomEvent: class { constructor(type) { this.type = type; } },
    API_ENDPOINTS: { search: '/search', brigades: '/brigades' },
    MAP_CONFIG: {}, map: {}, layerState: { visibleCampaignBrigades: {} },
    setLayerVisibility() {}, isLayerVisible() { return false; },
    handleMarkerClick() {}, handleBattleMarkerClick() {}, showCampaigns() {}
  };
  loadModule('search.js', context);
  loadModule('sidebarMenu.js', context, 'return initSidebarMenu;')();

  const respond = (index, items) => requests[index].resolve({
    ok: true, json: async () => items
  });
  const names = () => campaigns.children.map(row => row.children[0]?.textContent || row.textContent);
  return { container, search, suggestions, document, requests, respond, names };
}

const settle = () => new Promise(resolve => setImmediate(resolve));

test('dismissing suggestions preserves the campaign filter until the search text changes', async () => {
  const ui = setup();
  await settle();
  ui.search.value = 'First';
  ui.search.dispatch('input');
  ui.respond(0, [{ id: 1, type: 'brigades', name: 'First Brigade' }]);
  await settle();
  assert.equal(ui.suggestions.style.display, 'block');
  assert.deepEqual(ui.names(), ['First Brigade']);

  ui.container.dispatch('mouseleave');
  assert.equal(ui.suggestions.style.display, 'none');
  assert.equal(ui.search.value, 'First');
  assert.deepEqual(ui.names(), ['First Brigade']);

  ui.search.value = 'Second';
  ui.search.dispatch('input');
  ui.respond(1, [{ id: 2, type: 'brigades', name: 'Second Brigade' }]);
  await settle();
  assert.equal(ui.suggestions.style.display, 'block');
  assert.deepEqual(ui.names(), ['Second Brigade']);
  ui.document.dispatch('pointerdown', { target: new Element() });
  assert.equal(ui.suggestions.style.display, 'none');
  assert.deepEqual(ui.names(), ['Second Brigade']);

  ui.search.value = '';
  ui.search.dispatch('input');
  assert.deepEqual(ui.names(), ['First Brigade', 'Second Brigade']);
});

test('late responses cannot reopen dismissed suggestions or replace newer results', async () => {
  const ui = setup();
  await settle();
  ui.search.value = 'First';
  ui.search.dispatch('input');
  ui.container.dispatch('mouseleave');
  ui.respond(0, [{ name: 'First Brigade' }]);
  await settle();
  assert.equal(ui.suggestions.style.display, 'none');
  assert.deepEqual(ui.names(), ['First Brigade']);

  ui.search.value = 'First';
  ui.search.dispatch('input');
  ui.search.value = 'Second';
  ui.search.dispatch('input');
  ui.respond(2, [{ name: 'Second Brigade' }]);
  await settle();
  ui.respond(1, [{ name: 'First Brigade' }]);
  await settle();
  assert.equal(ui.suggestions.style.display, 'block');
  assert.equal(ui.suggestions.children[0].textContent, 'Second Brigade');
  ui.search.dispatch('keydown', { key: 'Escape' });
  assert.equal(ui.suggestions.style.display, 'none');
  assert.deepEqual(ui.names(), ['Second Brigade']);
});

test('selecting a suggestion still updates the campaign filter', async () => {
  const ui = setup();
  await settle();
  ui.search.value = 'First';
  ui.search.dispatch('input');
  ui.respond(0, [{ id: 1, type: 'brigades', name: 'First Brigade' }]);
  await settle();

  const suggestion = ui.suggestions.children[0];
  ui.document.dispatch('pointerdown', { target: suggestion });
  assert.equal(ui.suggestions.style.display, 'block');
  suggestion.onclick();
  assert.equal(ui.search.value, 'First Brigade');
  assert.equal(ui.suggestions.style.display, 'none');
  assert.deepEqual(ui.names(), ['First Brigade']);
  assert.equal(ui.requests[1].url, '/search/brigades/1');
});
