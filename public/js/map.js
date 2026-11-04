/**
 * map.js - This file is part of the NOB web project.
 * 
 * Main map initialization and UI control logic. Handles Leaflet map setup,
 * sidebar toggling, layer switching, and event listener registration.
 * 
 * Created: 11/2025
 * Authors: Pero & Github Copilot
 */

import layerState from './layerState.js';
import { showLayerFromAPI, showOccupiedTerritory, showFreeTerritories, showBattles, showCrimes, removeLayer, refreshAllVisibleLayers, handleBrigadeMarkerClick, showCampaigns, initTestMode, clearActiveBattleOverlayIfOutside } from './map_layers.js';
import { updateSidebar, hideMapInfoOverlay } from './sidebar.js';
import { initializeFilterHandlers } from './handlers/filterHandlers.js';
import { MAP_CONFIG, MARKDOWN_PATHS, API_ENDPOINTS } from './config.js';
import { initializeMenuHandlers } from './menuHandlers.js';
import { initSidebarMenu } from './sidebarMenu.js';

// Declare the map variable globally
export let map = null;

// Initialize map if Leaflet is available
if (typeof L !== 'undefined') {
    map = L.map('map', {
        minZoom: MAP_CONFIG.minZoom,
        maxBounds: MAP_CONFIG.maxBounds,
        maxBoundsViscosity: MAP_CONFIG.maxBoundsViscosity
    }).setView(MAP_CONFIG.defaultCenter, MAP_CONFIG.defaultZoom);

    // Load a basic tile layer
    L.tileLayer(MAP_CONFIG.tileLayerUrl, {
        attribution: MAP_CONFIG.tileLayerAttribution
    }).addTo(map);

    map.on('click', function (e) {
        console.log(`Clicked at ${e.latlng.lat}, ${e.latlng.lng}`);
    });

    // Map click: restore state that may have been changed by marker/campaign clicks,
    // but do NOT open the sidebar – that only happens via marker clicks or menu buttons.
    map.on('click', function (e) {
        // Hide the battle overlay image if the click landed outside its bounds
        clearActiveBattleOverlayIfOutside(e.latlng);

        // Restore brigade markers if they were temporarily hidden by campaign marker click
        if (layerState.brigadesLayerTemporarilyHidden && layerState.brigadesLayer) {
            map.addLayer(layerState.brigadesLayer);
            layerState.brigadesLayerTemporarilyHidden = false;
        }
        // Only hide Campaign button and reset selection if campaign markers are NOT visible
        if (!layerState.isCampaignsLayerVisible) {
            const campaignButton = document.getElementById('toggleCampaign');
            if (campaignButton) {
                campaignButton.style.display = 'none';
            }
            layerState.selectedBrigadeId = null;
        }
    });

    // When the campaign list panel is shown, disable scroll-wheel zoom so that scrolling
    // over the map won't accidentally zoom it. Re-enable once the user explicitly clicks
    // on the map, or when the panel is hidden.
    document.addEventListener('campaignListPanelShown', () => {
        map.scrollWheelZoom.disable();
    });
    document.addEventListener('campaignListPanelHidden', () => {
        map.scrollWheelZoom.enable();
    });
    map.on('mousedown', () => {
        const panelContainer = document.getElementById('campaignListContainer');
        if (panelContainer && !panelContainer.classList.contains('hidden')) {
            map.scrollWheelZoom.enable();
        }
    });
}

const LAYER_VISIBLE_FLAGS = {
    'Occupied Territory': 'isOccupiedTerritoryLayerVisible',
    'Free Territories': 'isFreeTerritoriesLayerVisible',
    'Detachments': 'isDetachmentLayerVisible',
    'Brigades': 'isBrigadesLayerVisible',
    'Divisions': 'isDivisionLayerVisible',
    'Corps': 'isCorpsLayerVisible',
    'Battles': 'isBattlesLayerVisible',
    'Crimes': 'isCrimesLayerVisible'
};

export function isLayerVisible(layerName) {
    return Boolean(layerState[LAYER_VISIBLE_FLAGS[layerName]]);
}

/**
 * Show or hide a layer by name. Idempotent: does nothing if the layer is already in the requested state.
 * The timeline filter is left untouched so it keeps applying across layers.
 */
export function setLayerVisibility(layerName, visible) {
    const sidebar = document.getElementById('sidebar');
    const content = document.getElementById('content');

    if (isLayerVisible(layerName) === visible) {
        return;
    }

    if (visible) {
        sidebar.classList.add('visible');
        content.classList.add('visible');
        layerState.currentLayerName = layerName;
        showLayerByName(layerName);
        document.dispatchEvent(new CustomEvent('nob:layers-changed'));
        return;
    }

    removeLayer(layerName);
    document.dispatchEvent(new CustomEvent('nob:layers-changed'));
    const anyLayerVisible = Object.keys(LAYER_VISIBLE_FLAGS).some(isLayerVisible);
    if (!anyLayerVisible) {
        sidebar.classList.remove('visible');
        content.classList.remove('visible');
        hideMapInfoOverlay();
    }
}

function showLayerByName(layerName) {
    const markdownFile = MARKDOWN_PATHS[layerName];
    
    switch (layerName) {
        case 'Occupied Territory':
            showOccupiedTerritory();
            break;
        case 'Free Territories':
            showFreeTerritories();
            break;
        case 'Detachments':
            showLayerFromAPI(API_ENDPOINTS.detachments, 'detachmentLayer', 'assets/detachments/detachments.md', 'detachments');
            break;
        case 'Brigades':
            showLayerFromAPI(API_ENDPOINTS.brigades, 'brigadesLayer', 'assets/brigades/brigades.md', 'brigades', handleBrigadeMarkerClick);
            break;
        case 'Divisions':
            showLayerFromAPI(API_ENDPOINTS.divisions, 'divisionLayer', 'assets/divisions/divisions.md', 'divisions');           
            break;
        case 'Corps':
            content.innerHTML = `
                <h1>Corps</h1>
                <p>Information about corps will be displayed here.</p>
            `;
            showLayerFromAPI(API_ENDPOINTS.corps, 'corpsLayer', 'assets/korpusi.md', 'corps');
            break;
        case 'Battles':
            content.innerHTML = `
                <h1>Battles</h1>
                <p>Information about battles will be displayed here.</p>
            `;
            showBattles();
            break;
        case 'Crimes':
            content.innerHTML = `
                <h1>War Crimes</h1>
                <p>Information about war crimes will be displayed here.</p>
            `;
            showCrimes();
            break;
    }

    if (markdownFile) {
        fetch(markdownFile)
            .then(response => response.text())
            .then(markdown => {
                updateSidebar(marked.parse(markdown));
            })
            .catch(error => console.error('Error loading content:', error));
    }
}


// Campaign button to show campaigns for selected brigade
document.getElementById('toggleCampaign').addEventListener('click', () => {
    showCampaigns();
});

// Initialize the menu handlers (accordions and About modal)
initializeMenuHandlers();

// Initialize the layer toggles, campaign list and search filtering in the left sidebar
initSidebarMenu();

// Initialize the timeline slider and filter handlers
initializeFilterHandlers();

// Initialize test mode if URL contains testBrigade parameter
initTestMode();
