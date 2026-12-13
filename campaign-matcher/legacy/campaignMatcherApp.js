/**
 * campaignMatcherApp.js - Manual Campaign Brigade Matcher
 * 
 * A web app that allows manual mapping of unmatched campaign brigades to database brigades
 * Features:
 * - Lists unmatched brigades
 * - Dropdown search for brigade selection
 * - Campaign file type selection (normal/verified/grouped)
 * - Saves manual mappings to reference file
 */

const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');
const fs = require('fs');
const { database } = require('../src/config/config');

const app = express();
const PORT = process.env.MATCHER_PORT || 3001;

app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

let dbConnection;
let matchCache = {};

// Initialize database connection
async function initializeDatabase() {
    try {
        dbConnection = await mysql.createConnection(database);
        console.log('✅ Database connection established');
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
        process.exit(1);
    }
}

const RAG_PATH = process.env.CAMPAIGN_LIBRARY_PATH || 'D:\\My Books\\NOB\\AI Processing';
const EXCLUDED_FOLDERS = new Set(['source', 'shared_chroma_db', 'node_modules']);

// Scan the remote library on every request so newly added books show up automatically.
// A book counts when its folder contains a brigade_campaign*.json file.
function scanCampaignFolders() {
    try {
        return fs.readdirSync(RAG_PATH, { withFileTypes: true })
            .filter(d => d.isDirectory() && !d.name.startsWith('.') && !EXCLUDED_FOLDERS.has(d.name))
            .filter(d => fs.readdirSync(path.join(RAG_PATH, d.name))
                .some(f => /^brigade_campaign.*\.json$/i.test(f)))
            .map(d => d.name)
            .sort((a, b) => a.localeCompare(b));
    } catch (error) {
        console.error('Error scanning campaign library:', error.message);
        return [];
    }
}

// Combine library folders, auto-matches and manual overrides into one list.
// A manual mapping with dbId null is an explicit "no match" that overrides an auto-match.
function buildState() {
    const folders = scanCampaignFolders();
    const autoMatches = loadAutoMatches();
    const mappingMap = new Map(loadManualMappings().mappings.map(m => [m.folder, m]));

    const brigades = folders.map(folder => {
        const auto = autoMatches.get(folder);
        const manual = mappingMap.get(folder) || null;
        return {
            folder,
            campaignName: folder,
            autoMatch: auto ? { dbId: auto.db_id, dbName: auto.db_brigade_name, score: auto.similarity_score } : null,
            currentMapping: manual
        };
    });

    const isMatched = b => b.currentMapping ? b.currentMapping.dbId != null : !!b.autoMatch;
    brigades.sort((a, b) => Number(isMatched(a)) - Number(isMatched(b)));

    const matched = brigades.filter(isMatched).length;
    return {
        brigades,
        total: brigades.length,
        matched,
        unmatched: brigades.length - matched,
        manuallyMapped: brigades.filter(b => b.currentMapping && b.currentMapping.dbId != null).length
    };
}

// Auto-matched brigades keyed by campaign folder
function loadAutoMatches() {
    const matchesFile = path.join(__dirname, 'campaign_matches_v2.json');
    try {
        const data = JSON.parse(fs.readFileSync(matchesFile, 'utf8'));
        return new Map((data.matches || []).map(m => [m.campaign_folder, m]));
    } catch (error) {
        console.error('Error loading auto matches:', error.message);
        return new Map();
    }
}

// Load existing manual mappings if available
function loadManualMappings() {
    const mappingsFile = path.join(__dirname, 'manual_campaign_mappings.json');
    try {
        if (fs.existsSync(mappingsFile)) {
            return JSON.parse(fs.readFileSync(mappingsFile, 'utf8'));
        }
    } catch (error) {
        console.error('Error loading manual mappings:', error.message);
    }
    return { mappings: [], lastUpdated: null };
}

// Save manual mappings to file
function saveManualMappings(mappings) {
    const mappingsFile = path.join(__dirname, 'manual_campaign_mappings.json');
    const data = {
        mappings,
        lastUpdated: new Date().toISOString(),
        totalMappings: mappings.length
    };
    try {
        fs.writeFileSync(mappingsFile, JSON.stringify(data, null, 2));
        console.log(`✅ Saved ${mappings.length} manual mappings`);
        return true;
    } catch (error) {
        console.error('Error saving mappings:', error.message);
        return false;
    }
}

// API: Get all unmatched brigades with current mappings
app.get('/api/unmatched-brigades', (req, res) => {
    try {
        res.json(buildState());
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Get all brigades from database (for dropdown)
app.get('/api/database-brigades', async (req, res) => {
    try {
        if (!dbConnection) await initializeDatabase();
        const [brigades] = await dbConnection.execute(
            'SELECT id, name FROM brigades ORDER BY name'
        );
        res.json(brigades);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Search brigades by name
app.get('/api/search-brigades', async (req, res) => {
    try {
        const query = req.query.q || '';
        if (query.length < 1) {
            return res.json([]);
        }

        if (!dbConnection) await initializeDatabase();
        const [brigades] = await dbConnection.execute(
            'SELECT id, name FROM brigades WHERE name LIKE ? ORDER BY name LIMIT 20',
            [`%${query}%`]
        );
        res.json(brigades);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Save a manual mapping
app.post('/api/save-mapping', express.json(), (req, res) => {
    try {
        const { folder, dbId, dbName, campaignFileType, notes } = req.body;

        if (!folder || !dbId || !dbName || !campaignFileType) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const manualMappings = loadManualMappings();
        
        // Update or add mapping
        const existingIndex = manualMappings.mappings.findIndex(m => m.folder === folder);
        const newMapping = {
            folder,
            dbId,
            dbName,
            campaignFileType,
            notes: notes || '',
            mappedAt: new Date().toISOString(),
            campaignPath: path.join(RAG_PATH, folder, `brigade_campaign${
                campaignFileType === 'verified' ? '_verified' : 
                campaignFileType === 'grouped' ? '_grouped' : 
                ''
            }.json`)
        };

        if (existingIndex >= 0) {
            manualMappings.mappings[existingIndex] = newMapping;
        } else {
            manualMappings.mappings.push(newMapping);
        }

        saveManualMappings(manualMappings.mappings);
        res.json({ success: true, mapping: newMapping });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Delete a mapping
app.post('/api/delete-mapping', express.json(), (req, res) => {
    try {
        const { folder } = req.body;
        if (!folder) {
            return res.status(400).json({ error: 'Folder name required' });
        }

        const manualMappings = loadManualMappings();
        manualMappings.mappings = manualMappings.mappings.filter(m => m.folder !== folder);

        // An auto-match can't be removed by deleting an override, so store an explicit "no match"
        let mapping = null;
        if (loadAutoMatches().has(folder)) {
            mapping = { folder, dbId: null, dbName: null, campaignFileType: 'normal', notes: '', mappedAt: new Date().toISOString() };
            manualMappings.mappings.push(mapping);
        }

        saveManualMappings(manualMappings.mappings);
        res.json({ success: true, mapping });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// API: Get summary statistics
app.get('/api/summary', (req, res) => {
    try {
        const manualMappings = loadManualMappings();
        const s = buildState();

        res.json({
            total: s.total,
            matched: s.matched,
            unmatched: s.unmatched,
            manuallyMapped: s.manuallyMapped,
            completionPercentage: ((s.matched / (s.total || 1)) * 100).toFixed(1),
            lastUpdated: manualMappings.lastUpdated
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Start server
async function start() {
    await initializeDatabase();
    
    app.listen(PORT, () => {
        console.log(`\n🚀 Campaign Matcher App running on: http://localhost:${PORT}`);
        console.log(`\n📄 Manual mappings will be saved to: scripts/manual_campaign_mappings.json`);
        console.log(`\n✅ Ready to accept manual brigade mappings\n`);
    });
}

start();
