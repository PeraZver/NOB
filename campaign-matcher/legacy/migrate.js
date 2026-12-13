// One-off: seed ../data/matches.json from the previous matcher's files. Safe to delete after running.
const fs = require('fs');
const path = require('path');

const out = path.join(__dirname, '..', 'data', 'matches.json');
if (fs.existsSync(out)) { console.log('matches.json already exists, nothing to do'); process.exit(0); }

const auto = JSON.parse(fs.readFileSync(path.join(__dirname, 'campaign_matches_v2.json'), 'utf8')).matches || [];
const manual = JSON.parse(fs.readFileSync(path.join(__dirname, 'manual_campaign_mappings.json'), 'utf8')).mappings || [];

const books = {};
const blank = { status: 'unmatched', dbId: null, dbName: null, source: null, fileType: null, notes: '', campaignPath: null };

for (const m of auto) {
    books[m.campaign_folder] = {
        ...blank, status: 'matched', dbId: m.db_id, dbName: m.db_brigade_name,
        source: 'auto', score: Number(m.similarity_score) / 100
    };
}
for (const m of manual) {
    if (m.dbId == null) { books[m.folder] = { ...blank }; continue; }
    books[m.folder] = {
        ...blank, status: 'matched', dbId: m.dbId, dbName: m.dbName, source: 'manual',
        fileType: m.campaignFileType, notes: m.notes || '', campaignPath: m.campaignPath || null,
        matchedAt: m.mappedAt
    };
}

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), books }, null, 2));
console.log(`Migrated ${Object.keys(books).length} books (${Object.values(books).filter(b => b.status === 'matched').length} matched)`);
