/**
 * matchCampaignBrigades.js - Match campaign files with database brigades
 * 
 * This script:
 * 1. Scans the remote RAG library for campaign files
 * 2. Queries the local database for brigades
 * 3. Matches folder names with brigade names using fuzzy matching
 * 4. Displays results with database IDs
 * 
 * Usage: node matchCampaignBrigades.js
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { database } = require('../src/config/config');

const REMOTE_PATH = 'D:\\My Books\\NOB\\AI Processing';

// Simple fuzzy matching function
function normalizeName(name) {
    return name
        .toLowerCase()
        // Normalize special characters
        .replace(/š/g, 's').replace(/č/g, 'c').replace(/ć/g, 'c').replace(/đ/g, 'd')
        .replace(/ž/g, 'z').replace(/Š/g, 's').replace(/Č/g, 'c').replace(/Ć/g, 'c')
        .replace(/Đ/g, 'd').replace(/Ž/g, 'z')
        // Remove author names and prefixes (before dash or after words like "Bogdan", "Vladimir", etc)
        .replace(/^[a-z\s.]+ [-–—] /, '') // Remove "Author Name - " prefix
        .replace(/^[a-z\s.]+ (?=\d+\.)/, '') // Remove "Author " before number
        // Remove trailing suffixes
        .replace(/\s+monografija\s*$/i, '') // Remove monografija suffix
        .replace(/\s+brigada\s*$/i, '') // Remove brigada suffix
        .trim();
}

// Extract key identifiers from brigade name
function extractBrigadeId(name) {
    const normalized = normalizeName(name);
    
    // Try to extract number and type patterns
    const patterns = [
        /(\d+)\.?\s*([\w\s]+brigada)/i, // "1. dalmatinska brigada"
        /(\w+)\s*(\d+)\.?\s*([\w\s]+brigada)/i, // "prva 1. brigada"
        /(\d+)\.?\s*([\w\s]+)/i // "1. something"
    ];
    
    for (const pattern of patterns) {
        const match = normalized.match(pattern);
        if (match) return match[0];
    }
    
    return normalized;
}

// Calculate similarity score between two strings
function calculateSimilarity(folderName, dbName) {
    const folder = normalizeName(folderName);
    const db = normalizeName(dbName);
    
    if (folder === db) return 1.0;
    
    // Check if one contains the other (flexible matching)
    if (folder.includes(db) || db.includes(folder)) return 0.95;
    
    // Extract brigade identifiers (numbers and key words)
    const folderWords = new Set(folder.split(/\s+/));
    const dbWords = new Set(db.split(/\s+/));
    
    // Check for number matches (e.g., "1st", "dalmatinska", etc)
    let wordMatches = 0;
    let totalWords = Math.max(folderWords.size, dbWords.size);
    
    for (const word of folderWords) {
        if (word.length > 2 && dbWords.has(word)) {
            wordMatches++;
        }
    }
    
    // Bonus for matching numbers at the start
    const folderNum = folder.match(/^\d+/);
    const dbNum = db.match(/^\d+/);
    if (folderNum && dbNum && folderNum[0] === dbNum[0]) {
        wordMatches += 2; // Give more weight to matching numbers
    }
    
    return Math.min(1.0, wordMatches / Math.max(1, totalWords - 1));
}

async function main() {
    let connection;
    try {
        // Connect to database
        connection = await mysql.createConnection(database);
        
        // Get all brigades from database
        const [brigades] = await connection.execute('SELECT id, name FROM brigades ORDER BY name');
        console.log(`\n📊 Database has ${brigades.length} brigades\n`);
        
        // Get all campaign folders
        const campaignFolders = fs.readdirSync(REMOTE_PATH)
            .filter(f => fs.statSync(path.join(REMOTE_PATH, f)).isDirectory())
            .filter(f => {
                const campaignFile = path.join(REMOTE_PATH, f, 'brigade_campaign.json');
                return fs.existsSync(campaignFile);
            });
        
        console.log(`📁 Found ${campaignFolders.length} brigade folders with campaign files\n`);
        
        // Match folders with database brigades
        const matches = [];
        const unmatched = [];
        
        for (const folder of campaignFolders) {
            let bestMatch = null;
            let bestScore = 0;
            
            for (const brigade of brigades) {
                const score = calculateSimilarity(folder, brigade.name);
                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = brigade;
                }
            }
            
            // Lower threshold to 0.4 to catch more matches
            if (bestScore > 0.4) {
                matches.push({
                    folder,
                    dbId: bestMatch.id,
                    dbName: bestMatch.name,
                    similarity: (bestScore * 100).toFixed(1)
                });
            } else {
                unmatched.push(folder);
            }
        }
        
        // Sort by similarity
        matches.sort((a, b) => parseFloat(b.similarity) - parseFloat(a.similarity));
        
        // Display results
        console.log('✅ MATCHED BRIGADES (with similarity score)');
        console.log('=' .repeat(100));
        console.log(
            'Brigade ID'.padEnd(12) +
            'Similarity'.padEnd(12) +
            'Database Brigade Name'.padEnd(45) +
            'Campaign Folder Name'
        );
        console.log('-'.repeat(100));
        
        matches.forEach(match => {
            console.log(
                match.dbId.toString().padEnd(12) +
                (match.similarity + '%').padEnd(12) +
                match.dbName.substring(0, 43).padEnd(45) +
                match.folder.substring(0, 40)
            );
        });
        
        console.log('\n' + '='.repeat(100));
        console.log(`\n📈 SUMMARY`);
        console.log(`  ✅ Matched: ${matches.length} brigades`);
        console.log(`  ❌ Unmatched: ${unmatched.length} brigades`);
        
        if (unmatched.length > 0) {
            console.log(`\n⚠️  UNMATCHED CAMPAIGN FOLDERS:`);
            unmatched.forEach(f => console.log(`     - ${f}`));
        }
        
        // Export results
        const results = {
            timestamp: new Date().toISOString(),
            totalCampaigns: campaignFolders.length,
            matched: matches.length,
            unmatched: unmatched.length,
            matches,
            unmatched
        };
        
        fs.writeFileSync(
            path.join(__dirname, 'campaign_matches.json'),
            JSON.stringify(results, null, 2)
        );
        
        console.log(`\n💾 Results saved to: scripts/campaign_matches.json\n`);
        
    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

main();
