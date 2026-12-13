/**
 * matcher.js - Frontend logic for Campaign Brigade Matcher
 */

let allBrigades = [];
let unmatchedBrigades = [];
let currentBrigadeIndex = 0;
let selectedBrigade = null;
let allDatabaseBrigades = [];

// Initialize the app
async function init() {
    await loadUnmatchedBrigades();
    await loadDatabaseBrigades();
    updateStats();
    displayBrigadeList();
    setupEventListeners();
}

// Load unmatched brigades from server
async function loadUnmatchedBrigades() {
    try {
        const response = await fetch('/api/unmatched-brigades');
        const data = await response.json();
        unmatchedBrigades = data.brigades;
        return unmatchedBrigades;
    } catch (error) {
        console.error('Error loading unmatched brigades:', error);
        showMessage('Error loading brigades', 'error');
    }
}

// Load all database brigades
async function loadDatabaseBrigades() {
    try {
        const response = await fetch('/api/database-brigades');
        allDatabaseBrigades = await response.json();
    } catch (error) {
        console.error('Error loading database brigades:', error);
        showMessage('Error loading database brigades', 'error');
    }
}

// Update statistics display
async function updateStats() {
    try {
        const response = await fetch('/api/summary');
        const data = await response.json();
        
        document.getElementById('totalUnmatched').textContent = data.total;
        document.getElementById('manuallyMapped').textContent = data.matched;
        document.getElementById('stillNeedMapping').textContent = data.unmatched;
        document.getElementById('completionPercentage').textContent = data.completionPercentage + '%';
        document.getElementById('progressFill').style.width = data.completionPercentage + '%';

        const allDone = data.unmatched === 0 && data.total > 0;
        document.getElementById('completeMessage').style.display = allDone ? 'block' : 'none';
    } catch (error) {
        console.error('Error updating stats:', error);
    }
}

function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function effectiveMatch(brigade) {
    if (brigade.currentMapping) {
        if (brigade.currentMapping.dbId == null) return null;
        return { id: brigade.currentMapping.dbId, name: brigade.currentMapping.dbName, source: 'manual' };
    }
    if (brigade.autoMatch) {
        return { id: brigade.autoMatch.dbId, name: brigade.autoMatch.dbName, source: 'auto' };
    }
    return null;
}

// Display list of all campaign brigades (unmatched first, then auto-matched)
function displayBrigadeList() {
    const container = document.getElementById('brigadeListContainer');
    
    if (unmatchedBrigades.length === 0) {
        container.innerHTML = '<div class="no-brigades">No brigades found</div>';
        return;
    }

    container.innerHTML = unmatchedBrigades.map((brigade, index) => {
        const match = effectiveMatch(brigade);
        let cls = '';
        let status = '⚠️ Needs mapping';
        if (match) {
            cls = ' mapped';
            status = match.source === 'manual'
                ? `✓ Mapped to: ${escapeHtml(match.name)} (ID ${match.id})`
                : `🤖 Auto-matched: ${escapeHtml(match.name)} (ID ${match.id})`;
        }
        
        return `
            <div class="brigade-item${cls}" data-index="${index}">
                <div class="brigade-name">${escapeHtml(brigade.folder)}</div>
                <div class="brigade-status">${status}</div>
            </div>
        `;
    }).join('');
}

// Select a brigade from the list
function selectBrigade(index) {
    currentBrigadeIndex = index;
    const brigade = unmatchedBrigades[index];
    
    // Update active state in list
    document.querySelectorAll('.brigade-item').forEach(el => el.classList.remove('active'));
    document.querySelector(`[data-index="${index}"]`).classList.add('active');

    // Show form and populate campaign folder
    document.getElementById('formContainer').style.display = 'block';
    document.getElementById('campaignFolder').textContent = brigade.folder;
    document.getElementById('campaignFolder').classList.remove('empty');
    
    // Reset form
    document.getElementById('brigadeSearchInput').value = '';
    document.getElementById('notesTextarea').value = '';
    document.getElementById('brigadeSearchInput').focus();
    selectedBrigade = null;
    updateSelectedBrigadeDisplay();

    // Load existing mapping (manual, else auto-match) if available
    const existing = effectiveMatch(brigade);
    if (existing) {
        selectedBrigade = { id: existing.id, name: existing.name };
        const fileType = brigade.currentMapping ? brigade.currentMapping.campaignFileType : 'normal';
        document.getElementById('fileTypeNormal').checked = fileType === 'normal';
        document.getElementById('fileTypeVerified').checked = fileType === 'verified';
        document.getElementById('fileTypeGrouped').checked = fileType === 'grouped';
        document.getElementById('notesTextarea').value = brigade.currentMapping ? (brigade.currentMapping.notes || '') : '';
        updateSelectedBrigadeDisplay();
    }

    // Clear dropdown
    closeBrigadeDropdown();
    clearMessage();
}

// Search brigades and show dropdown
async function searchBrigades(query) {
    if (!query || query.length < 1) {
        closeBrigadeDropdown();
        return;
    }

    try {
        const response = await fetch(`/api/search-brigades?q=${encodeURIComponent(query)}`);
        const brigades = await response.json();
        
        const dropdown = document.getElementById('brigadeDropdown');
        if (brigades.length === 0) {
            dropdown.innerHTML = '<div class="dropdown-item" style="color: #999;">No brigades found</div>';
        } else {
            dropdown.innerHTML = brigades.map(b => `
                <div class="dropdown-item" data-id="${b.id}" data-name="${escapeHtml(b.name)}">
                    <div style="font-weight: 500;">${escapeHtml(b.name)}</div>
                    <div class="brigade-id">ID: ${b.id}</div>
                </div>
            `).join('');
        }
        dropdown.classList.add('active');
    } catch (error) {
        console.error('Error searching brigades:', error);
    }
}

// Select brigade from dropdown
function selectBrigadeFromDropdown(id, name) {
    selectedBrigade = { id, name };
    document.getElementById('brigadeSearchInput').value = name;
    updateSelectedBrigadeDisplay();
    closeBrigadeDropdown();
}

// Update selected brigade display
function updateSelectedBrigadeDisplay() {
    const selectedDiv = document.getElementById('selectedBrigade');
    if (selectedBrigade) {
        document.getElementById('selectedBrigadeName').textContent = selectedBrigade.name;
        document.getElementById('selectedBrigadeId').textContent = `DB ID: ${selectedBrigade.id}`;
        selectedDiv.classList.add('active');
        document.getElementById('btnSave').disabled = false;
    } else {
        selectedDiv.classList.remove('active');
        document.getElementById('btnSave').disabled = true;
    }
}

// Close brigade dropdown
function closeBrigadeDropdown() {
    document.getElementById('brigadeDropdown').classList.remove('active');
}

// Save mapping
async function saveMapping() {
    if (!selectedBrigade) {
        showMessage('Please select a brigade', 'error');
        return;
    }

    const brigade = unmatchedBrigades[currentBrigadeIndex];
    const fileType = document.querySelector('input[name="fileType"]:checked').value;
    const notes = document.getElementById('notesTextarea').value;

    try {
        const response = await fetch('/api/save-mapping', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                folder: brigade.folder,
                dbId: selectedBrigade.id,
                dbName: selectedBrigade.name,
                campaignFileType: fileType,
                notes: notes
            })
        });

        if (response.ok) {
            const data = await response.json();
            showMessage(`✅ Mapping saved for ${brigade.folder}`, 'success');
            
            // Update brigade list
            brigade.currentMapping = data.mapping;
            displayBrigadeList();
            updateStats();
            
            // Move to next
            setTimeout(() => selectNextBrigade(), 1000);
        } else {
            showMessage('Error saving mapping', 'error');
        }
    } catch (error) {
        console.error('Error saving mapping:', error);
        showMessage('Error saving mapping', 'error');
    }
}

// Delete mapping
async function deleteMapping() {
    if (!confirm('Are you sure you want to delete this mapping?')) {
        return;
    }

    const brigade = unmatchedBrigades[currentBrigadeIndex];

    try {
        const response = await fetch('/api/delete-mapping', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folder: brigade.folder })
        });

        if (response.ok) {
            const data = await response.json();
            showMessage('✅ Mapping removed', 'success');
            brigade.currentMapping = data.mapping;
            displayBrigadeList();
            updateStats();
            selectedBrigade = null;
            updateSelectedBrigadeDisplay();
            document.getElementById('brigadeSearchInput').value = '';
        }
    } catch (error) {
        console.error('Error deleting mapping:', error);
        showMessage('Error deleting mapping', 'error');
    }
}

// Select next unmapped brigade
function selectNextBrigade() {
    // Find next unmapped brigade
    for (let i = currentBrigadeIndex + 1; i < unmatchedBrigades.length; i++) {
        if (!effectiveMatch(unmatchedBrigades[i])) {
            selectBrigade(i);
            return;
        }
    }

    // If all are mapped, reload stats
    updateStats();
}

// Show message
function showMessage(text, type) {
    const msgDiv = document.getElementById('message');
    msgDiv.textContent = text;
    msgDiv.className = `message ${type}`;
    
    if (type === 'success') {
        setTimeout(() => msgDiv.className = 'message', 3000);
    }
}

// Clear message
function clearMessage() {
    document.getElementById('message').className = 'message';
}

// Setup event listeners
function setupEventListeners() {
    document.getElementById('brigadeListContainer').addEventListener('click', (e) => {
        const item = e.target.closest('.brigade-item');
        if (item) selectBrigade(Number(item.dataset.index));
    });

    document.getElementById('brigadeDropdown').addEventListener('click', (e) => {
        const item = e.target.closest('.dropdown-item[data-id]');
        if (item) selectBrigadeFromDropdown(Number(item.dataset.id), item.dataset.name);
    });

    // Search input
    const searchInput = document.getElementById('brigadeSearchInput');
    searchInput.addEventListener('input', (e) => {
        searchBrigades(e.target.value);
    });

    searchInput.addEventListener('blur', () => {
        setTimeout(() => closeBrigadeDropdown(), 200);
    });

    // Buttons
    document.getElementById('btnSave').addEventListener('click', saveMapping);
    document.getElementById('btnDelete').addEventListener('click', deleteMapping);
    document.getElementById('btnNext').addEventListener('click', selectNextBrigade);

    // Pick up newly added books when returning to the tab
    window.addEventListener('focus', async () => {
        const current = unmatchedBrigades[currentBrigadeIndex];
        const folder = current && current.folder;
        await loadUnmatchedBrigades();
        const idx = unmatchedBrigades.findIndex(b => b.folder === folder);
        currentBrigadeIndex = idx >= 0 ? idx : 0;
        displayBrigadeList();
        if (idx >= 0) {
            const el = document.querySelector(`[data-index="${idx}"]`);
            if (el) el.classList.add('active');
        }
        updateStats();
    });

    // Click outside dropdown to close
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            closeBrigadeDropdown();
        }
    });
}

// Start app when page loads
window.addEventListener('DOMContentLoaded', init);
