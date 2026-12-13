/**
 * lib.js - Core logic of the Campaign Matcher: library scanning, persistent store, suggestions.
 *
 * Single source of truth: data/matches.json
 *   { version, updatedAt, books: { "<folder name>": { status, dbId, dbName, source, fileType, ... } } }
 */

const fs = require('fs');
const path = require('path');

const LIBRARY_PATH = process.env.CAMPAIGN_LIBRARY_PATH || 'D:\\My Books\\NOB\\AI Processing';
const DATA_FILE = path.join(__dirname, 'data', 'matches.json');
const EXCLUDED_FOLDERS = new Set(['source', 'shared_chroma_db', 'node_modules']);

const FILE_TYPES = {
    normal: 'brigade_campaign.json',
    verified: 'brigade_campaign_verified.json',
    grouped: 'brigade_campaign_grouped.json'
};

// ---------- Library scan ----------

// A "book" is any sub-folder of the library that contains at least one campaign file.
function scanLibrary() {
    const result = new Map();
    for (const entry of fs.readdirSync(LIBRARY_PATH, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name.startsWith('.') || EXCLUDED_FOLDERS.has(entry.name)) continue;

        const dir = path.join(LIBRARY_PATH, entry.name);
        let names;
        try { names = new Set(fs.readdirSync(dir)); } catch { continue; }

        const files = Object.keys(FILE_TYPES).filter(type => names.has(FILE_TYPES[type]));
        if (files.length === 0) continue;

        result.set(entry.name, { files, campaignName: readCampaignName(dir, files) });
    }
    return result;
}

function readCampaignName(dir, files) {
    const preferred = files.includes('verified') ? 'verified' : files[0];
    try {
        const data = JSON.parse(fs.readFileSync(path.join(dir, FILE_TYPES[preferred]), 'utf8'));
        return typeof data.brigade_name === 'string' ? data.brigade_name : '';
    } catch {
        return '';
    }
}

// ---------- Persistent store ----------

function loadStore() {
    let text;
    try {
        text = fs.readFileSync(DATA_FILE, 'utf8');
    } catch (error) {
        if (error.code === 'ENOENT') return { version: 1, updatedAt: null, books: {} };
        throw error;
    }
    const store = JSON.parse(text);
    if (!store || !store.books || typeof store.books !== 'object' || Array.isArray(store.books)) {
        throw new Error('Invalid matcher record: books must be an object');
    }
    return store;
}

// Write to a temp file first so a crash can't leave a half-written record
function saveStore(store) {
    store.updatedAt = new Date().toISOString();
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
    fs.renameSync(tmp, DATA_FILE);
}

// Merge the current library scan into the store. Returns true if anything changed.
function syncStore(store, scan, dbBrigades) {
    const before = JSON.stringify(store.books);

    for (const [folder, info] of scan) {
        let book = store.books[folder];
        if (!book) {
            book = store.books[folder] = {
                status: 'unmatched',
                dbId: null,
                dbName: null,
                source: null,
                fileType: null,
                notes: '',
                campaignPath: null,
                firstSeen: new Date().toISOString()
            };
        }
        book.files = info.files;
        book.campaignName = info.campaignName;
        book.missing = false;

        if (book.status === 'unmatched' && dbBrigades.length) {
            book.suggestion = suggest([folder, info.campaignName], dbBrigades);
        } else {
            delete book.suggestion;
        }
    }

    for (const folder of Object.keys(store.books)) {
        if (!scan.has(folder)) store.books[folder].missing = true;
    }

    return JSON.stringify(store.books) !== before;
}

function computeStats(store) {
    const present = Object.values(store.books).filter(b => !b.missing);
    const matched = present.filter(b => b.status === 'matched').length;
    return {
        total: present.length,
        matched,
        unmatched: present.length - matched,
        missing: Object.keys(store.books).length - present.length
    };
}

// ---------- Suggestions (hints only, never saved as a match) ----------

const ORDINAL_WORDS = {
    prva: 1, prvi: 1, druga: 2, drugi: 2, treca: 3, treci: 3, cetvrta: 4, peta: 5, sesta: 6,
    sedma: 7, osma: 8, deveta: 9, deseta: 10, jedanaesta: 11, dvanaesta: 12, trinaesta: 13,
    cetrnaesta: 14, petnaesta: 15, sesnaesta: 16, sedamnaesta: 17
};
const GENERIC_WORDS = new Set(['brigada', 'brigade', 'udarna', 'nou', 'i', 'od']);
const SUGGESTION_THRESHOLD = 0.5;

function tokenize(text) {
    const tokens = String(text || '')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
    return tokens.map(t => (ORDINAL_WORDS[t] ? String(ORDINAL_WORDS[t]) : t));
}

function sameWord(a, b) {
    return a === b || (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5));
}

function score(bookTokens, dbName) {
    const dbTokens = tokenize(dbName);
    const dbNums = dbTokens.filter(t => /^\d+$/.test(t));
    const dbWords = dbTokens.filter(t => !/^\d+$/.test(t) && !GENERIC_WORDS.has(t));
    const bookNums = bookTokens.filter(t => /^\d{1,3}$/.test(t));
    const bookWords = bookTokens.filter(t => !/^\d+$/.test(t));

    let numPart = 0.25;
    if (dbNums.length) {
        if (bookNums.includes(dbNums[0])) numPart = 0.5;
        else numPart = bookNums.length ? 0 : 0.25;
    }
    const wordPart = dbWords.length
        ? dbWords.filter(w => bookWords.some(bw => sameWord(w, bw))).length / dbWords.length
        : 0;
    return numPart + 0.5 * wordPart;
}

function suggest(candidates, dbBrigades) {
    let best = null;
    for (const text of candidates) {
        if (!text) continue;
        const tokens = tokenize(text);
        for (const db of dbBrigades) {
            const s = score(tokens, db.name);
            if (!best || s > best.score) best = { dbId: db.id, dbName: db.name, score: s };
        }
    }
    if (!best || best.score < SUGGESTION_THRESHOLD) return null;
    return { ...best, score: Math.round(best.score * 100) / 100 };
}

module.exports = {
    LIBRARY_PATH, DATA_FILE, FILE_TYPES,
    scanLibrary, loadStore, saveStore, syncStore, computeStats, suggest
};
