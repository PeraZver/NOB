const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { exportCampaigns } = require('./export');

function fixture(t) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'campaign-export-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    return { library: path.join(root, 'library'), destination: path.join(root, 'destination') };
}

function source(library, folder, name, content) {
    const dir = path.join(library, folder);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
}

test('copies selected files, uses current database name, and replaces existing output', t => {
    const { library, destination } = fixture(t);
    const original = JSON.stringify({ brigade_id: 'old', brigade_name: 'old', movements: [{ place: 'Test' }] });
    source(library, 'Book A', 'brigade_campaign_grouped.json', original);
    source(library, 'Book A', 'brigade_campaign_verified.json', '{"movements":[]}');
    fs.mkdirSync(destination);
    fs.writeFileSync(path.join(destination, 'brigade_7.json'), 'old content');
    const store = { books: {
        'Book A': { status: 'matched', dbId: 7, dbName: 'stale name', fileType: 'grouped' },
        'Book B': { status: 'unmatched', dbId: 8 }
    } };
    const result = exportCampaigns(store, [{ id: 7, name: 'Current "name"' }], library, destination);
    assert.equal(result.totalMatched, 1);
    assert.equal(result.errors.length, 0);
    assert.equal(result.copied[0].fileType, 'grouped');
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(destination, 'brigade_7.json'), 'utf8')), {
        brigade_id: 7, brigade_name: 'Current "name"', movements: [{ place: 'Test' }]
    });
    assert.equal(fs.readFileSync(path.join(library, 'Book A', 'brigade_campaign_grouped.json'), 'utf8'), original);
    assert.deepEqual(fs.readdirSync(destination), ['brigade_7.json']);
});

test('uses verified only when no file choice was saved', t => {
    const { library, destination } = fixture(t);
    source(library, 'Old', 'brigade_campaign_verified.json', '{"notes":"verified"}');
    source(library, 'Missing', 'brigade_campaign.json', '{"notes":"normal"}');
    const store = { books: {
        Old: { status: 'matched', dbId: 1, fileType: null },
        Missing: { status: 'matched', dbId: 2, fileType: null }
    } };
    const result = exportCampaigns(store, [{ id: 1, name: 'First' }, { id: 2, name: 'Second' }], library, destination);
    assert.equal(result.copied.length, 1);
    assert.equal(result.copied[0].fileType, 'verified');
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0].folder, 'Missing');
    assert.equal(JSON.parse(fs.readFileSync(path.join(destination, 'brigade_1.json'))).notes, 'verified');
    assert.equal(fs.existsSync(path.join(destination, 'brigade_2.json')), false);
});

test('reports duplicate IDs, missing DB records, invalid JSON and missing selected files without overwriting', t => {
    const { library, destination } = fixture(t);
    fs.mkdirSync(destination);
    fs.writeFileSync(path.join(destination, 'brigade_1.json'), 'existing');
    fs.writeFileSync(path.join(destination, 'brigade_3.json'), 'existing');
    source(library, 'Bad JSON', 'brigade_campaign.json', 'not json');
    const store = { books: {
        A: { status: 'matched', dbId: 1, fileType: 'normal' },
        B: { status: 'matched', dbId: 1, fileType: 'normal' },
        'Unknown DB': { status: 'matched', dbId: 2, fileType: 'normal' },
        'Bad JSON': { status: 'matched', dbId: 3, fileType: 'normal' },
        'Missing file': { status: 'matched', dbId: 4, fileType: 'grouped' },
        '../escape': { status: 'matched', dbId: 5, fileType: 'normal' }
    } };
    const result = exportCampaigns(store, [{ id: 1, name: 'One' }, { id: 3, name: 'Three' },
        { id: 4, name: 'Four' }, { id: 5, name: 'Five' }], library, destination);
    assert.equal(result.copied.length, 0);
    assert.equal(result.errors.length, 6);
    assert.match(result.errors[0].error, /multiple books/);
    assert.match(result.errors[2].error, /not found in database/);
    assert.equal(fs.readFileSync(path.join(destination, 'brigade_1.json'), 'utf8'), 'existing');
    assert.equal(fs.readFileSync(path.join(destination, 'brigade_3.json'), 'utf8'), 'existing');
});
