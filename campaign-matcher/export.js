const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { FILE_TYPES } = require('./lib');

function exportCampaigns(store, brigades, libraryPath, destination, onlyFolder) {
    const matched = Object.entries(store.books).filter(([, book]) => book.status === 'matched');
    const ids = new Map();
    const db = new Map(brigades.map(brigade => [Number(brigade.id), brigade]));
    const copied = [];
    const errors = [];

    for (const [folder, book] of matched) {
        const id = Number(book.dbId);
        if (Number.isSafeInteger(id) && id > 0) {
            const folders = ids.get(id) || [];
            folders.push(folder);
            ids.set(id, folders);
        }
    }

    const targets = onlyFolder == null ? matched : matched.filter(([folder]) => folder === onlyFolder);
    if (onlyFolder != null && targets.length === 0) {
        errors.push({ folder: onlyFolder, error: 'Book is not matched' });
    }

    for (const [folder, book] of targets) {
        let temporaryPath;
        try {
            const id = Number(book.dbId);
            if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Invalid database brigade ID');
            if (ids.get(id).length > 1) {
                throw new Error(`Brigade ID ${id} is matched to multiple books: ${ids.get(id).join(', ')}`);
            }
            const brigade = db.get(id);
            if (!brigade || typeof brigade.name !== 'string') throw new Error(`Brigade ID ${id} not found in database`);
            if (!folder || folder === '.' || folder === '..' || path.basename(folder) !== folder || /[\\/]/.test(folder)) {
                throw new Error('Invalid book folder name');
            }

            const fileType = book.fileType == null ? 'verified' : book.fileType;
            if (!Object.hasOwn(FILE_TYPES, fileType)) throw new Error(`Invalid campaign file type: ${fileType}`);
            const source = path.join(libraryPath, folder, FILE_TYPES[fileType]);
            const campaign = JSON.parse(fs.readFileSync(source, 'utf8'));
            if (!campaign || typeof campaign !== 'object' || Array.isArray(campaign)) {
                throw new Error('Campaign JSON must be an object');
            }
            campaign.brigade_id = id;
            campaign.brigade_name = brigade.name;

            fs.mkdirSync(destination, { recursive: true });
            const filename = `brigade_${id}.json`;
            const target = path.join(destination, filename);
            temporaryPath = path.join(destination, `.${filename}.${crypto.randomUUID()}.tmp`);
            fs.writeFileSync(temporaryPath, JSON.stringify(campaign, null, 2) + '\n', { flag: 'wx' });
            fs.renameSync(temporaryPath, target);
            temporaryPath = null;
            copied.push({ folder, id, filename, fileType });
        } catch (error) {
            let message = error.message;
            if (temporaryPath) {
                try {
                    if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath);
                } catch (cleanupError) {
                    message += `; could not remove temporary file: ${cleanupError.message}`;
                }
            }
            errors.push({ folder, error: message });
        }
    }

    return { totalMatched: targets.length, copied, errors };
}

module.exports = { exportCampaigns };
