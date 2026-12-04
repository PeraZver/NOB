import layerState from './layerState.js';
import { API_ENDPOINTS } from './config.js';
import { map, setLayerVisibility, isLayerVisible } from './map.js';
import { showCampaigns, ensureFreeTerritoryOverlayConfigIndex, isFreeTerritoryActiveAt, refreshFreeTerritoryOverlays } from './map_layers.js';

const TOGGLES = {
    toggleDetachments: { layer: 'Detachments', group: 'detachmentLayer' },
    toggleBrigades: { layer: 'Brigades', group: 'brigadesLayer' },
    toggleDivisions: { layer: 'Divisions', group: 'divisionLayer' },
    toggleCorps: { layer: 'Corps', group: 'corpsLayer' },
    toggleFreeTerritories: { layer: 'Free Territories' },
    toggleBattles: { layer: 'Battles' },
    toggleCrimes: { layer: 'Crimes' }
};

let campaignBrigades = [];
let freeTerritoryOverlays = null;

function formatTerritoryDate(date) {
    if (!date || !Number.isInteger(date.month) || date.month < 1 || date.month > 12 || !Number.isInteger(date.year)) {
        return null;
    }
    return `${new Date(Date.UTC(date.year, date.month - 1)).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })} ${date.year}`;
}

function formatTerritoryRange(entry) {
    const start = formatTerritoryDate(entry.visibleFrom || entry.displayFrom || entry.start);
    const end = formatTerritoryDate(entry.visibleTo || entry.displayTo || entry.end);
    if (!start || !end) return 'All timeline dates';
    return start === end ? start : `${start} - ${end}`;
}

function renderFreeTerritoryList() {
    const list = document.getElementById('freeTerritoryList');
    if (!list) return;
    list.innerHTML = '';
    if (!freeTerritoryOverlays || Object.keys(freeTerritoryOverlays).length === 0) {
        const empty = document.createElement('div');
        empty.className = 'acc-empty';
        empty.textContent = freeTerritoryOverlays ? 'No territory overlays' : 'Could not load territory overlays';
        list.appendChild(empty);
        return;
    }

    Object.entries(freeTerritoryOverlays).forEach(([key, entry]) => {
        const row = document.createElement('div');
        row.className = 'opt territory-opt';
        row.dataset.territoryId = key;
        row.setAttribute('role', 'checkbox');
        row.tabIndex = 0;
        const label = document.createElement('span');
        label.className = 'opt-label';
        const name = document.createElement('span');
        name.textContent = entry.name || key;
        const dates = document.createElement('span');
        dates.className = 'territory-dates';
        dates.textContent = formatTerritoryRange(entry);
        label.appendChild(name);
        label.appendChild(dates);
        row.appendChild(label);
        const checkbox = document.createElement('span');
        checkbox.className = 'cb';
        row.appendChild(checkbox);

        const activate = () => {
            if (!isLayerVisible('Free Territories')) {
                layerState.disabledFreeTerritoryOverlays.delete(key);
                setLayerVisibility('Free Territories', true);
            } else {
                if (layerState.disabledFreeTerritoryOverlays.has(key)) {
                    layerState.disabledFreeTerritoryOverlays.delete(key);
                } else {
                    layerState.disabledFreeTerritoryOverlays.add(key);
                }
                refreshFreeTerritoryOverlays();
            }
            syncState();
        };
        row.addEventListener('click', activate);
        row.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                activate();
            }
        });
        list.appendChild(row);
    });
    syncState();
}

async function loadFreeTerritoryList() {
    freeTerritoryOverlays = await ensureFreeTerritoryOverlayConfigIndex();
    renderFreeTerritoryList();
}

function normalizeToken(token) {
    return token.replace(/^(\d+)(\.|st|nd|rd|th|\.?-?(a|ja|va))?$/, '$1');
}

function tokenize(text) {
    return text.toLowerCase().split(/[\s,]+/).filter(Boolean).map(normalizeToken);
}

/**
 * Numeric tokens must match exactly ("1." must not match "11."), text tokens match word prefixes.
 */
function nameMatches(name, query) {
    const queryTokens = tokenize(query);
    if (queryTokens.length === 0) return true;
    const nameTokens = tokenize(name);
    return queryTokens.every(q => /^\d+$/.test(q)
        ? nameTokens.includes(q)
        : nameTokens.some(n => n.startsWith(q)));
}

function parseLocation(location) {
    const match = /POINT\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s*\)/.exec(location || '');
    return match ? [parseFloat(match[2]), parseFloat(match[1])] : null;
}

function renderCampaignList() {
    const list = document.getElementById('campaignList');
    if (!list) return;
    const query = document.getElementById('search-box')?.value.trim() || '';
    const items = campaignBrigades.filter(b => nameMatches(b.name, query));

    list.innerHTML = '';
    if (items.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'acc-empty';
        empty.textContent = campaignBrigades.length ? 'No matching brigades' : 'No campaign data';
        list.appendChild(empty);
        return;
    }

    items.forEach(brigade => {
        const row = document.createElement('div');
        row.className = 'opt campaign-opt';
        row.dataset.brigadeId = String(brigade.id);
        row.setAttribute('role', 'button');
        row.tabIndex = 0;

        const label = document.createElement('span');
        label.className = 'opt-label';
        label.textContent = brigade.name;
        row.appendChild(label);

        const activate = () => selectCampaign(brigade);
        row.addEventListener('click', activate);
        row.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                activate();
            }
        });
        list.appendChild(row);
    });
    syncState();
}

function selectCampaign(brigade) {
    layerState.selectedBrigadeId = brigade.id;
    const wasActive = Boolean(layerState.visibleCampaignBrigades[String(brigade.id)]);
    showCampaigns({ toggleIfVisible: true, brigadeName: brigade.name });
    const latLng = parseLocation(brigade.location);
    if (!wasActive && latLng && map) {
        map.flyTo(latLng, Math.max(map.getZoom(), 8));
    }
}

async function loadCampaignBrigades() {
    try {
        const response = await fetch(API_ENDPOINTS.brigades);
        const brigades = await response.json();
        campaignBrigades = brigades
            .filter(b => b.has_campaigns)
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    } catch (error) {
        console.error('Error loading campaign brigades:', error);
        campaignBrigades = [];
    }
    renderCampaignList();
}

/**
 * Reflect layer visibility, counts and active campaigns in the sidebar
 */
function syncState() {
    Object.entries(TOGGLES).forEach(([id, { layer, group }]) => {
        const el = document.getElementById(id);
        if (!el) return;
        const on = isLayerVisible(layer);
        el.classList.toggle('on', on);
        if (el.getAttribute('role') === 'checkbox') {
            el.setAttribute('aria-checked', String(on));
        }
        const count = el.querySelector('.opt-count');
        if (count) {
            const layers = group && on ? layerState[group]?.getLayers?.().length : 0;
            count.textContent = on ? (layers || '') : '';
        }
    });

    document.querySelectorAll('.campaign-opt').forEach(row => {
        row.classList.toggle('on', Boolean(layerState.visibleCampaignBrigades[row.dataset.brigadeId]));
    });
    const campaignsActive = Object.keys(layerState.visibleCampaignBrigades).length > 0;
    document.getElementById('toggleCampaigns')?.classList.toggle('has-active', campaignsActive);

    const territoriesVisible = isLayerVisible('Free Territories');
    document.getElementById('accFreeTerritories')?.classList.toggle('has-active', territoriesVisible);
    const timelineEnd = layerState.selectedYearEnd == null || layerState.selectedMonthEnd == null
        ? null : { year: layerState.selectedYearEnd, month: layerState.selectedMonthEnd };
    document.querySelectorAll('.territory-opt').forEach(row => {
        const key = row.dataset.territoryId;
        const enabled = territoriesVisible && !layerState.disabledFreeTerritoryOverlays.has(key);
        const active = enabled && isFreeTerritoryActiveAt(freeTerritoryOverlays[key], timelineEnd);
        row.classList.toggle('on', enabled);
        row.classList.toggle('territory-active', active);
        row.setAttribute('aria-checked', String(enabled));
        row.title = active ? 'Visible at the current timeline date'
            : enabled ? 'Only visible during the listed dates' : 'Overlay disabled';
    });
}

export function initSidebarMenu() {
    Object.entries(TOGGLES).forEach(([id, { layer }]) => {
        const el = document.getElementById(id);
        if (!el) return;
        const toggle = () => setLayerVisibility(layer, !isLayerVisible(layer));
        el.addEventListener('click', toggle);
        el.addEventListener('keydown', (e) => {
            if (el.getAttribute('role') === 'checkbox' && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                toggle();
            }
        });
    });

    document.getElementById('toggleOccupation')?.addEventListener('click', (e) => {
        e.preventDefault();
        setLayerVisibility('Occupied Territory', !isLayerVisible('Occupied Territory'));
    });

    document.addEventListener('nob:layers-changed', syncState);
    document.addEventListener('nob:search-changed', renderCampaignList);
    document.getElementById('search-box')?.addEventListener('input', renderCampaignList);

    // Close the mobile menu after picking a leaf item
    document.getElementById('mainMenu')?.addEventListener('click', (e) => {
        if (e.target.closest('[data-close-menu]')) {
            document.querySelector('.menu-wrapper')?.classList.remove('active');
        }
    });

    syncState();
    loadCampaignBrigades();
    loadFreeTerritoryList();
}
