const FILE_TYPES = ['normal', 'verified', 'grouped'];

const state = { books: [], filter: 'all', text: '', selected: null, chosen: null, firstLoad: true };
const $ = id => document.getElementById(id);

async function api(url, body) {
    const res = await fetch(url, body ? {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    } : undefined);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
}

const selectedBook = () => state.books.find(b => b.folder === state.selected) || null;

// ---------- Loading & rendering ----------

async function loadBooks() {
    try {
        const data = await api('api/books');
        state.books = data.books;
        renderStats(data.stats);
        renderList();

        const errors = [data.libraryError, data.dbError && `Database: ${data.dbError}`].filter(Boolean);
        if (errors.length) showBanner(errors.join(' | '), false);
        else if (data.newBooks > 0 && !state.firstLoad) showBanner(`${data.newBooks} new book(s) detected in the library`, true);

        $('scanInfo').textContent = `Library: ${data.libraryPath} - checked ${new Date().toLocaleTimeString()}`;
        state.firstLoad = false;
    } catch (e) {
        showBanner(`Cannot reach server: ${e.message}`, false);
    }
}

function showBanner(text, info) {
    const banner = $('banner');
    banner.textContent = text;
    banner.classList.toggle('info', info);
    banner.hidden = false;
    if (info) setTimeout(() => { banner.hidden = true; }, 8000);
}

function renderStats(stats) {
    $('statTotal').textContent = stats.total;
    $('statMatched').textContent = stats.matched;
    $('statUnmatched').textContent = stats.unmatched;
    $('statMissingBox').hidden = stats.missing === 0;
    $('statMissing').textContent = stats.missing;
    $('progressFill').style.width = `${stats.total ? (stats.matched / stats.total) * 100 : 0}%`;
}

function isNew(book) {
    return book.firstSeen && Date.now() - new Date(book.firstSeen).getTime() < 24 * 3600 * 1000;
}

function visibleBooks() {
    const text = state.text.toLowerCase();
    return state.books
        .filter(b => state.filter === 'all' || b.status === state.filter)
        .filter(b => !text || [b.folder, b.campaignName, b.dbName].some(s => (s || '').toLowerCase().includes(text)))
        .sort((a, b) =>
            (a.missing - b.missing) ||
            ((a.status === 'matched') - (b.status === 'matched')) ||
            a.folder.localeCompare(b.folder));
}

function renderList() {
    const list = $('bookList');
    list.replaceChildren();

    for (const book of visibleBooks()) {
        const item = document.createElement('div');
        item.className = `book ${book.status}${book.missing ? ' missing' : ''}${book.folder === state.selected ? ' active' : ''}`;
        item.dataset.folder = book.folder;

        const name = document.createElement('div');
        name.className = 'book-name';
        name.textContent = book.folder;
        if (isNew(book)) name.append(badge('NEW', ''));
        if (book.missing) name.append(badge('MISSING', 'gray'));

        const status = document.createElement('div');
        status.className = 'book-status';
        if (book.status === 'matched') {
            const how = book.source === 'auto' ? 'auto' : book.fileType || 'manual';
            status.textContent = `✓ ${book.dbName} (ID ${book.dbId}) · ${how}`;
        } else if (book.suggestion) {
            status.textContent = `⚠ Unmatched · suggestion: ${book.suggestion.dbName}`;
        } else {
            status.textContent = '⚠ Unmatched';
        }

        item.append(name, status);
        list.append(item);
    }
}

function badge(text, cls) {
    const el = document.createElement('span');
    el.className = `badge ${cls}`;
    el.textContent = text;
    return el;
}

// ---------- Form ----------

function selectBook(folder) {
    state.selected = folder;
    const book = selectedBook();
    if (!book) return;

    $('emptyState').hidden = true;
    $('form').hidden = false;
    $('bookTitle').textContent = book.folder;
    $('bookMeta').textContent = [
        book.campaignName && `Campaign name: ${book.campaignName}`,
        `Files: ${(book.files || []).join(', ') || 'none'}`
    ].filter(Boolean).join(' · ');

    const sug = book.status === 'unmatched' ? book.suggestion : null;
    $('suggestionBox').hidden = !sug;
    if (sug) {
        $('suggestionName').textContent = `${sug.dbName} (ID ${sug.dbId})`;
        $('suggestionScore').textContent = `${Math.round(sug.score * 100)}% confidence`;
    }

    state.chosen = book.status === 'matched' ? { id: book.dbId, name: book.dbName } : null;
    renderChosen();
    $('dbSearch').value = '';
    $('notes').value = book.notes || '';
    $('btnUnmatch').hidden = book.status !== 'matched';
    $('btnImport').hidden = book.status !== 'matched';
    $('btnFromDb').hidden = book.status !== 'matched';
    $('importResult').hidden = true;
    renderFileTypes(book);
    setMessage('');
    renderList();
}

function renderFileTypes(book) {
    const files = book.files || [];
    const current = book.fileType || (files.includes('verified') ? 'verified' : files[0]);
    const box = $('fileTypes');
    box.replaceChildren();

    for (const type of FILE_TYPES) {
        const available = files.includes(type);
        const label = document.createElement('label');
        label.className = available ? '' : 'disabled';

        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'fileType';
        radio.value = type;
        radio.disabled = !available;
        radio.checked = type === current;

        label.append(radio, ` ${type}${available ? '' : ' (not available)'}`);
        box.append(label);
    }
}

function renderChosen() {
    const box = $('chosen');
    box.hidden = !state.chosen;
    if (state.chosen) box.textContent = `Selected: ${state.chosen.name} (DB ID ${state.chosen.id})`;
    $('btnSave').disabled = !state.chosen;
}

function setMessage(text, ok) {
    const el = $('message');
    el.textContent = text;
    el.className = `message ${text ? (ok ? 'ok' : 'err') : ''}`;
}

// ---------- Brigade search ----------

let searchTimer;

function scheduleSearch() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(runSearch, 200);
}

async function runSearch() {
    try {
        const rows = await api(`api/db-brigades?q=${encodeURIComponent($('dbSearch').value.trim())}`);
        const results = $('dbResults');
        results.replaceChildren();

        if (rows.length === 0) {
            const none = document.createElement('div');
            none.className = 'result';
            none.textContent = 'No brigades found';
            results.append(none);
        }
        for (const row of rows) {
            const item = document.createElement('div');
            item.className = 'result';
            item.dataset.id = row.id;
            item.dataset.name = row.name;
            item.textContent = row.name;
            const id = document.createElement('small');
            id.textContent = `ID ${row.id}`;
            item.append(id);
            results.append(item);
        }
        results.hidden = false;
    } catch (e) {
        setMessage(e.message, false);
    }
}

function chooseBrigade(id, name) {
    state.chosen = { id: Number(id), name };
    renderChosen();
    $('dbResults').hidden = true;
    $('dbSearch').value = '';
}

// ---------- Actions ----------

async function exportCampaigns() {
    if (!confirm('Copy all saved matches to the campaign folder? Existing brigade_ID.json files will be replaced.')) return;
    const button = $('btnExport');
    const result = $('exportResult');
    button.disabled = true;
    result.hidden = false;
    result.classList.remove('error');
    result.textContent = 'Copying campaigns...';
    try {
        const data = await api('api/export-campaigns', {});
        const lines = [`Copied ${data.copied.length} of ${data.totalMatched} matched campaigns.`];
        if (data.errors.length) {
            result.classList.add('error');
            lines.push('Could not copy:');
            for (const item of data.errors) lines.push(`${item.folder}: ${item.error}`);
        }
        result.textContent = lines.join('\n');
    } catch (error) {
        result.classList.add('error');
        result.textContent = `Copy failed: ${error.message}`;
    } finally {
        button.disabled = false;
    }
}

async function importCampaign() {
    const book = selectedBook();
    if (!book || book.status !== 'matched') return setMessage('Save a match first', false);
    if (!confirm(`Copy the campaign file for "${book.folder}" and import it into the database?`)) return;
    const button = $('btnImport');
    const result = $('importResult');
    button.disabled = true;
    result.hidden = false;
    result.classList.remove('error');
    result.textContent = 'Copying and importing...';
    try {
        const data = await api('api/import-campaign', { folder: book.folder });
        result.textContent = `Copied ${data.filename} and imported it.\n${data.output}`;
    } catch (error) {
        result.classList.add('error');
        result.textContent = error.message;
    } finally {
        button.disabled = false;
    }
}

async function updateFromDatabase() {
    const book = selectedBook();
    if (!book || book.status !== 'matched') return setMessage('Save a match first', false);
    if (!confirm(`Overwrite the campaign JSON for "${book.folder}" with the current database content?`)) return;
    const button = $('btnFromDb');
    const result = $('importResult');
    button.disabled = true;
    result.hidden = false;
    result.classList.remove('error');
    result.textContent = 'Reading database...';
    try {
        const data = await api('api/update-from-database', { folder: book.folder });
        result.textContent = `Wrote ${data.count} movements to ${data.filename}.`;
    } catch (error) {
        result.classList.add('error');
        result.textContent = error.message;
    } finally {
        button.disabled = false;
    }
}

async function saveMatch() {
    const book = selectedBook();
    const radio = document.querySelector('input[name="fileType"]:checked');
    if (!book || !state.chosen || !radio) return setMessage('Choose a brigade and a campaign file', false);

    try {
        const data = await api('api/match', {
            folder: book.folder, dbId: state.chosen.id, fileType: radio.value, notes: $('notes').value
        });
        replaceBook(data.book);
        renderStats(data.stats);
        renderList();
        $('btnUnmatch').hidden = false;
        $('btnImport').hidden = false;
        $('btnFromDb').hidden = false;
        $('suggestionBox').hidden = true;
        setMessage(`Saved: ${book.folder} → ${data.book.dbName}`, true);
    } catch (e) {
        setMessage(e.message, false);
    }
}

async function unmatch() {
    const book = selectedBook();
    if (!book || !confirm(`Remove the match for "${book.folder}"?`)) return;

    try {
        const data = await api('api/unmatch', { folder: book.folder });
        replaceBook(data.book);
        renderStats(data.stats);
        selectBook(book.folder);
        setMessage('Match removed', true);
    } catch (e) {
        setMessage(e.message, false);
    }
}

function replaceBook(updated) {
    const i = state.books.findIndex(b => b.folder === updated.folder);
    if (i >= 0) state.books[i] = updated;
}

function nextUnmatched() {
    const list = visibleBooks().filter(b => b.status === 'unmatched' && !b.missing);
    if (list.length === 0) return setMessage('No unmatched books in the current view', true);
    const idx = list.findIndex(b => b.folder === state.selected);
    selectBook(list[(idx + 1) % list.length].folder);
}

// ---------- Wiring ----------

function init() {
    $('bookList').addEventListener('click', e => {
        const item = e.target.closest('.book');
        if (item) selectBook(item.dataset.folder);
    });

    document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        state.filter = tab.dataset.filter;
        renderList();
    }));

    $('listFilter').addEventListener('input', e => { state.text = e.target.value; renderList(); });

    $('dbSearch').addEventListener('input', scheduleSearch);
    $('dbSearch').addEventListener('focus', runSearch);
    $('dbResults').addEventListener('click', e => {
        const item = e.target.closest('.result[data-id]');
        if (item) chooseBrigade(item.dataset.id, item.dataset.name);
    });
    document.addEventListener('click', e => {
        if (!e.target.closest('.search-wrap')) $('dbResults').hidden = true;
    });

    $('btnAccept').addEventListener('click', () => {
        const sug = selectedBook() && selectedBook().suggestion;
        if (sug) chooseBrigade(sug.dbId, sug.dbName);
    });
    $('btnSave').addEventListener('click', saveMatch);
    $('btnUnmatch').addEventListener('click', unmatch);
    $('btnImport').addEventListener('click', importCampaign);
    $('btnFromDb').addEventListener('click', updateFromDatabase);
    $('btnNext').addEventListener('click', nextUnmatched);
    $('btnRescan').addEventListener('click', loadBooks);
    $('btnExport').addEventListener('click', exportCampaigns);

    loadBooks();
}

init();
