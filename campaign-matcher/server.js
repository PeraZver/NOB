/**
 * server.js - Campaign Matcher: maps campaign books in the remote library to brigades in the NOB database.
 *
 * Mounted by the main server (src/app.js) at /campaign-matcher (UI) and
 * /campaign-matcher/api (API), sharing its port and database pool.
 * Env: CAMPAIGN_LIBRARY_PATH (DB_* come from the project's .env)
 */

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const express = require('express');
const pool = require('../src/db/pool');
const lib = require('./lib');
const { exportCampaigns } = require('./export');

const PROJECT_ROOT = path.join(__dirname, '..');
const IMPORT_SCRIPT = path.join(PROJECT_ROOT, 'scripts', 'importCampaigns.js');
const DB_CACHE_MS = 60 * 1000;
const CAMPAIGN_DESTINATION = path.join(__dirname, '..', 'public', 'assets', 'brigades', 'json', 'campaigns');

let dbBrigadesCache = { at: 0, rows: [] };

async function getDbBrigades() {
    if (Date.now() - dbBrigadesCache.at < DB_CACHE_MS) return dbBrigadesCache.rows;
    const [rows] = await pool.query('SELECT id, name FROM brigades ORDER BY name');
    dbBrigadesCache = { at: Date.now(), rows };
    return rows;
}

// Re-scan the library, merge into the store, persist if changed.
// Runs on every list request, so a newly added book shows up without a restart.
async function refresh() {
    const store = lib.loadStore();
    let libraryError = null;
    let dbError = null;
    let newBooks = 0;

    let dbBrigades = [];
    try { dbBrigades = await getDbBrigades(); } catch (e) { dbError = e.message; }

    try {
        const scan = lib.scanLibrary();
        newBooks = [...scan.keys()].filter(f => !store.books[f]).length;
        if (lib.syncStore(store, scan, dbBrigades)) lib.saveStore(store);
    } catch (e) {
        libraryError = `Cannot read library "${lib.LIBRARY_PATH}": ${e.message}`;
    }
    return { store, libraryError, dbError, newBooks };
}

function bookList(store) {
    return Object.entries(store.books).map(([folder, b]) => ({ folder, ...b }));
}

const router = express.Router();
router.use(express.json());

router.get('/books', async (req, res) => {
    try {
        const { store, libraryError, dbError, newBooks } = await refresh();
        res.json({
            books: bookList(store),
            stats: lib.computeStats(store),
            updatedAt: store.updatedAt,
            libraryPath: lib.LIBRARY_PATH,
            libraryError,
            dbError,
            newBooks
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.get('/db-brigades', async (req, res) => {
    try {
        const q = String(req.query.q || '').trim();
        const [rows] = q
            ? await pool.query('SELECT id, name FROM brigades WHERE name LIKE ? ORDER BY name LIMIT 30', [`%${q}%`])
            : await pool.query('SELECT id, name FROM brigades ORDER BY name LIMIT 30');
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.post('/export-campaigns', async (req, res) => {
    try {
        const store = lib.loadStore();
        const [brigades] = await pool.query('SELECT id, name FROM brigades');
        res.json(exportCampaigns(store, brigades, lib.LIBRARY_PATH, CAMPAIGN_DESTINATION));
    } catch (error) {
        console.error('Error exporting campaigns:', error);
        res.status(500).json({ error: `Could not export campaigns: ${error.message}` });
    }
});

router.post('/import-campaign', async (req, res) => {
    try {
        const { folder } = req.body || {};
        const store = lib.loadStore();
        if (!store.books[folder]) return res.status(404).json({ error: 'Unknown book folder' });

        const [brigades] = await pool.query('SELECT id, name FROM brigades');
        const exported = exportCampaigns(store, brigades, lib.LIBRARY_PATH, CAMPAIGN_DESTINATION, folder);
        if (exported.errors.length) return res.status(400).json({ error: exported.errors[0].error });

        const { filename } = exported.copied[0];
        const file = path.join(CAMPAIGN_DESTINATION, filename);
        execFile(process.execPath, [IMPORT_SCRIPT, '-f', file], { cwd: PROJECT_ROOT, timeout: 120000 }, (error, stdout, stderr) => {
            const output = `${stdout || ''}${stderr || ''}`.replace(/^(\[dotenv|Campaign record ).*\r?\n/gm, '').trim();
            if (error) return res.status(500).json({ error: `Import failed: ${output || error.message}`, filename });
            res.json({ filename, output });
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Rewrites brigade_<id>.json from the campaigns table, keeping any other top-level keys already in the file.
router.post('/update-from-database', async (req, res) => {
    try {
        const { folder } = req.body || {};
        const book = lib.loadStore().books[folder];
        if (!book) return res.status(404).json({ error: 'Unknown book folder' });
        if (book.status !== 'matched') return res.status(400).json({ error: 'Book is not matched' });

        const id = Number(book.dbId);
        const [brigades] = await pool.query('SELECT id, name FROM brigades WHERE id = ?', [id]);
        if (brigades.length === 0) return res.status(400).json({ error: `Brigade ID ${id} not found in database` });

        const [rows] = await pool.query(
            `SELECT DATE_FORMAT(date, '%Y-%m-%d') AS date, place, ST_Y(geo_location) AS lat, ST_X(geo_location) AS lng,
                    operation, division, division_id, note
             FROM campaigns WHERE brigade_id = ? ORDER BY date, id`, [id]);

        const filename = `brigade_${id}.json`;
        const target = path.join(CAMPAIGN_DESTINATION, filename);
        let campaign = {};
        if (fs.existsSync(target)) {
            try { campaign = JSON.parse(fs.readFileSync(target, 'utf8')) || {}; } catch (e) { campaign = {}; }
        }
        campaign.brigade_id = id;
        campaign.brigade_name = brigades[0].name;
        campaign.movements = rows.map(r => {
            const m = { date: r.date, place: r.place };
            if (r.lat != null && r.lng != null) m.coordinates = { lat: r.lat, lng: r.lng };
            if (r.operation != null) m.operation = r.operation;
            if (r.division != null) m.division = r.division;
            if (r.division_id != null) m.division_id = r.division_id;
            if (r.note != null) m.notes = r.note;
            return m;
        });

        fs.mkdirSync(CAMPAIGN_DESTINATION, { recursive: true });
        fs.writeFileSync(target, JSON.stringify(campaign, null, 2) + '\n');
        res.json({ filename, count: rows.length });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.post('/match', async (req, res) => {
    try {
        const { folder, dbId, fileType, notes } = req.body || {};
        const store = lib.loadStore();
        const book = store.books[folder];
        if (!book) return res.status(404).json({ error: 'Unknown book folder' });
        if (!lib.FILE_TYPES[fileType]) return res.status(400).json({ error: 'Invalid file type' });
        if (book.files && !book.files.includes(fileType)) {
            return res.status(400).json({ error: `This book has no "${fileType}" campaign file` });
        }

        const [rows] = await pool.query('SELECT id, name FROM brigades WHERE id = ?', [Number(dbId)]);
        if (rows.length === 0) return res.status(400).json({ error: 'Brigade not found in database' });

        Object.assign(book, {
            status: 'matched',
            dbId: rows[0].id,
            dbName: rows[0].name,
            source: 'manual',
            fileType,
            notes: String(notes || ''),
            campaignPath: path.join(lib.LIBRARY_PATH, folder, lib.FILE_TYPES[fileType]),
            matchedAt: new Date().toISOString()
        });
        delete book.suggestion;
        lib.saveStore(store);
        res.json({ book: { folder, ...book }, stats: lib.computeStats(store) });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.post('/unmatch', (req, res) => {
    try {
        const { folder } = req.body || {};
        const store = lib.loadStore();
        const book = store.books[folder];
        if (!book) return res.status(404).json({ error: 'Unknown book folder' });

        Object.assign(book, {
            status: 'unmatched', dbId: null, dbName: null, source: null,
            fileType: null, notes: '', campaignPath: null
        });
        delete book.matchedAt;
        if (dbBrigadesCache.rows.length) {
            book.suggestion = lib.suggest([folder, book.campaignName], dbBrigadesCache.rows);
        }
        lib.saveStore(store);
        res.json({ book: { folder, ...book }, stats: lib.computeStats(store) });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
