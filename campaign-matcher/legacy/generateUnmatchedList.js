/**
 * generateUnmatchedList.js - Generate the unmatched brigades list
 * 
 * Reads all campaign folders from RAG library, extracts the ones NOT in campaign_matches_v2.json,
 * and adds them to the "unmatched" field
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const RAG_PATH = 'D:\\My Books\\NOB\\AI Processing';
const MATCHES_FILE = path.join(__dirname, 'campaign_matches_v2.json');

console.log('🔍 Generating unmatched brigades list...\n');

// Get all campaign folders from RAG library
function getAllCampaignFolders() {
    try {
        const folders = fs.readdirSync(RAG_PATH)
            .filter(f => {
                const stat = fs.statSync(path.join(RAG_PATH, f));
                return stat.isDirectory() && !['source', 'shared_chroma_db', '.venv', '.git'].includes(f);
            });
        return folders;
    } catch (error) {
        console.error('Error reading RAG folders:', error.message);
        return [];
    }
}

// Load existing matches
function loadMatches() {
    try {
        return JSON.parse(fs.readFileSync(MATCHES_FILE, 'utf8'));
    } catch (error) {
        console.error('Error loading matches:', error.message);
        return null;
    }
}

// Get matched folder names
function getMatchedFolders(matches) {
    return new Set(matches.matches.map(m => m.campaign_folder));
}

// Main function
function generateUnmatchedList() {
    // Load all folders
    const allFolders = getAllCampaignFolders();
    console.log(`✅ Found ${allFolders.length} campaign folders`);
    
    // Load matches
    const matchesData = loadMatches();
    if (!matchesData) {
        console.error('❌ Could not load campaign_matches_v2.json');
        process.exit(1);
    }
    
    console.log(`✅ Loaded matches (${matchesData.matches.length} matched brigades)\n`);
    
    // Get matched folders
    const matchedFolders = getMatchedFolders(matchesData);
    
    // Find unmatched folders
    const unmatchedFolders = allFolders.filter(folder => !matchedFolders.has(folder));
    console.log(`✅ Found ${unmatchedFolders.length} unmatched brigades:\n`);
    
    unmatchedFolders.forEach((folder, i) => {
        console.log(`  ${i + 1}. ${folder}`);
    });
    
    // Update matches file with unmatched array
    matchesData.unmatched = unmatchedFolders;
    matchesData.unmatchedCount = unmatchedFolders.length;
    
    fs.writeFileSync(MATCHES_FILE, JSON.stringify(matchesData, null, 2));
    
    console.log(`\n✅ Updated ${MATCHES_FILE}`);
    console.log(`   - Added "unmatched" array with ${unmatchedFolders.length} brigades`);
    console.log(`   - Added "unmatchedCount": ${unmatchedFolders.length}`);
}

generateUnmatchedList();
