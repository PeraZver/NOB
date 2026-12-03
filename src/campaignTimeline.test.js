const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('timeline filters and restores all selected brigade campaigns', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const listeners = {};
    const elements = {};
    const classList = { add() {}, remove() {}, contains() { return false; } };
    for (const id of ['timelineTicks', 'timelineSliderAfter', 'timelineSliderBefore', 'timelineTrackFill', 'timelineTooltipAfter', 'timelineTooltipBefore']) {
        elements[id] = {
            value: id === 'timelineSliderBefore' ? 49 : 0,
            style: {}, classList, appendChild() {},
            addEventListener(type, handler) { listeners[`${id}:${type}`] = handler; }
        };
    }
    const legendItems = { innerHTML: '' };
    elements.campaignMovementLegend = { classList, querySelector() { return legendItems; } };
    const document = {
        getElementById(id) { return elements[id] || null; },
        createElement() { return { classList, style: {}, appendChild() {} }; },
        addEventListener() {}, dispatchEvent() {}
    };
    const map = { removeLayer() {} };
    const panels = new Map();
    function group() {
        return { layers: [], addTo() { return this; }, addLayer(layer) { this.layers.push(layer); }, removeLayer(layer) { this.layers = this.layers.filter(item => item !== layer); } };
    }
    const L = {
        layerGroup: group,
        polyline(coords) { return { type: 'line', coords, setLatLngs(next) { this.coords = next; } }; },
        circleMarker(coords) { return { type: 'marker', coords, bindTooltip() {}, bindPopup() {}, on() {} }; }
    };
    const context = vm.createContext({ console, document, L, CustomEvent: class {}, setTimeout, clearTimeout, URLSearchParams });
    const modules = new Map();
    function sourceModule(relativePath) {
        const absolutePath = path.resolve(__dirname, '..', relativePath);
        if (!modules.has(absolutePath)) {
            modules.set(absolutePath, new vm.SourceTextModule(fs.readFileSync(absolutePath, 'utf8'), { context, identifier: absolutePath }));
        }
        return modules.get(absolutePath);
    }
    function stub(exports) {
        return new vm.SyntheticModule(Object.keys(exports), function () {
            for (const [name, value] of Object.entries(exports)) this.setExport(name, value);
        }, { context });
    }
    const stubs = {
        './map.js': stub({ map }),
        './sidebar.js': stub({
            updateSidebar() {}, loadDefaultText() {}, hideMapInfoOverlay() {},
            showCampaignListPanel(items, title, options) { panels.set(options.brigadeId, items); },
            hideCampaignListPanel() { panels.clear(); }
        }),
        './utils/markerUtils.js': stub({ createMarker() {} }),
        './utils/popupUtils.js': stub({ generatePopupContent() {}, generateBattlePopupContent() {}, generateCrimePopupContent() {} }),
        './utils/dateUtils.js': stub({ formatCampaignDate(date) { return date; } }),
        './utils/splineUtils.js': stub({ catmullRomSpline(coords) { return coords; } }),
        './config.js': stub({ icons: {}, OCCUPIED_TERRITORY_CONFIG: {}, LAYER_MAPPING: {}, API_ENDPOINTS: {} })
    };
    const mapLayers = sourceModule('public/js/map_layers.js');
    const stateModule = sourceModule('public/js/layerState.js');
    const timeline = sourceModule('public/js/handlers/timelineSlider.js');
    async function linker(specifier, referencingModule) {
        if (stubs[specifier] && referencingModule === mapLayers) return stubs[specifier];
        const absolutePath = path.resolve(path.dirname(referencingModule.identifier), specifier);
        return sourceModule(path.relative(path.resolve(__dirname, '..'), absolutePath));
    }
    await timeline.link(linker);
    await timeline.evaluate();
    const state = stateModule.namespace.default;
    state.allLayerData.campaigns = {
        1: [
            { date: '1942-01-15', geo_location: 'POINT(1 1)' },
            { date: '1942-02-28T12:00:00Z', geo_location: 'POINT(2 2)' },
            { date: '1942-03-15', geo_location: 'POINT(3 3)' }
        ],
        2: [
            { date: '1942-02-01', geo_location: 'POINT(4 4)' },
            { date: '1942-03-15', geo_location: 'POINT(5 5)' }
        ]
    };
    state.selectedBrigadeId = 1;
    mapLayers.namespace.showCampaigns({ brigadeName: 'First' });
    state.selectedBrigadeId = 2;
    mapLayers.namespace.showCampaigns({ brigadeName: 'Second' });
    timeline.namespace.initializeTimeline();

    function move(id, value) {
        elements[id].value = value;
        listeners[`${id}:input`]({ target: elements[id] });
    }
    function counts(id) {
        const layers = state.visibleCampaignBrigades[id].layer.layers;
        return [layers.filter(layer => layer.type === 'marker').length, layers.filter(layer => layer.type === 'line').length];
    }
    function advance(ms) {
        for (let elapsed = 0; elapsed < ms; elapsed += 16) t.mock.timers.tick(16);
    }
    move('timelineSliderBefore', 10);
    assert.deepEqual(counts('1'), [2, 1]);
    assert.deepEqual(counts('2'), [1, 0]);
    assert.equal(panels.get('1').length, 2);
    move('timelineSliderBefore', 0);
    assert.deepEqual(counts('1'), [0, 0]);
    assert.deepEqual(counts('2'), [0, 0]);
    assert.equal(Object.keys(state.visibleCampaignBrigades).length, 2);
    move('timelineSliderBefore', 11);
    // Forward moves reveal one campaign at a time instead of all at once.
    assert.deepEqual(counts('1'), [1, 0]);
    assert.deepEqual(counts('2'), [1, 0]);
    advance(300);
    assert.ok(counts('1')[0] < 3);
    advance(10000);
    assert.deepEqual(counts('1'), [3, 1]);
    assert.deepEqual(counts('2'), [2, 1]);
    assert.equal(panels.get('1').length, 3);

    // Moving back in time removes them all at once.
    move('timelineSliderBefore', 10);
    assert.deepEqual(counts('1'), [2, 1]);
    assert.deepEqual(counts('2'), [1, 0]);
    move('timelineSliderBefore', 11);
    advance(10000);
    assert.deepEqual(counts('1'), [3, 1]);
    assert.deepEqual(counts('2'), [2, 1]);
    move('timelineSliderAfter', 10);
    assert.deepEqual(counts('1'), [2, 1]);
    assert.deepEqual(counts('2'), [2, 1]);
    timeline.namespace.resetTimeline();
    assert.deepEqual(counts('1'), [3, 1]);
    assert.deepEqual(counts('2'), [2, 1]);

    // A large jump reveals everything within the 1.5s budget.
    state.allLayerData.campaigns[3] = Array.from({ length: 60 }, (_, i) => ({
        date: '1942-03-10',
        geo_location: `POINT(${10 + i} ${10 + i})`
    }));
    state.selectedBrigadeId = 3;
    mapLayers.namespace.showCampaigns({ brigadeName: 'Third' });
    move('timelineSliderBefore', 0);
    assert.deepEqual(counts('3'), [0, 0]);
    move('timelineSliderBefore', 11);
    advance(1500);
    assert.deepEqual(counts('3'), [60, 1]);
});