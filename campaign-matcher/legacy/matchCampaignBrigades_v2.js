/**
 * matchCampaignBrigades_v2.js - Better matching using actual campaign data
 * 
 * This improved version:
 * 1. Reads the campaign JSON files to extract the brigade_name
 * 2. Uses the campaign data for more accurate matching
 * 3. Provides better reporting
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { database } = require('../src/config/config');

const REMOTE_PATH = 'D:\\My Books\\NOB\\AI Processing';

// Normalize names for comparison
function normalizeName(name) {
    if (!name) return '';
    return name
        .toLowerCase()
        // Normalize special characters
        .replace(/š/g, 's').replace(/č/g, 'c').replace(/ć/g, 'c').replace(/đ/g, 'd')
        .replace(/ž/g, 'z').replace(/Š/g, 's').replace(/Č/g, 'c').replace(/Ć/g, 'c')
        .replace(/Đ/g, 'd').replace(/Ž/g, 'z')
        // Clean up
        .replace(/\b(brigada|brigade|brigade)\b/gi, 'brigada')
        .replace(/\b(udarna|udarni|udarnu)\b/gi, 'udarna')
        .replace(/\b(proleterska|proleterske)\b/gi, 'proleterska')
        .replace(/\b(nou|noi)\b/gi, 'nou')
        .replace(/\s+/g, ' ')
        .trim();
}

// Calculate similarity score
function calculateSimilarity(str1, str2) {
    const s1 = normalizeName(str1);
    const s2 = normalizeName(str2);
    
    if (!s1 || !s2) return 0;
    if (s1 === s2) return 1.0;
    
    // Check if one contains the other
    if (s1.includes(s2) || s2.includes(s1)) return 0.9;
    
    // Word-based matching
    const words1 = s1.split(/\s+/);
    const words2 = s2.split(/\s+/);
    const set2 = new Set(words2);
    
    let matches = 0;
    let weighedMatches = 0;
    
    for (const word of words1) {
        if (set2.has(word)) {
            matches++;
            // Weight longer words more heavily
            weighedMatches += Math.log(word.length + 1);
        }
    }
    
    // Also check reverse
    const set1 = new Set(words1);
    for (const word of words2) {
        if (set1.has(word) && !words1.includes(word)) {
            matches++;
            weighedMatches += Math.log(word.length + 1);
        }
    }
    
    // Normalize score
    const maxWords = Math.max(words1.length, words2.length);
    return Math.min(1.0, matches / (maxWords * 0.8));
}

async function main() {
    let connection;
    try {
        connection = await mysql.createConnection(database);
        
        // Get all brigades from database
        const [brigades] = await connection.execute('SELECT id, name FROM brigades ORDER BY name');
        console.log(`\n📊 Database has ${brigades.length} brigades\n`);
        
        // Create a brigade index for fast lookup
        const brigadeIndex = new Map();
        brigades.forEach(b => {
            const norm = normalizeName(b.name);
            brigadeIndex.set(norm, b);
        });
        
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
            const campaignFile = path.join(REMOTE_PATH, folder, 'brigade_campaign.json');
            
            let campaignBrigadeName = '';
            try {
                const campaignData = JSON.parse(fs.readFileSync(campaignFile, 'utf8'));
                campaignBrigadeName = campaignData.brigade_name || '';
            } catch (e) {
                console.warn(`Warning: Could not parse ${folder}/brigade_campaign.json`);
            }
            
            // Try matching with campaign brigade name first
            let bestMatch = null;
            let bestScore = 0;
            
            if (campaignBrigadeName) {
                for (const brigade of brigades) {
                    const score = calculateSimilarity(campaignBrigadeName, brigade.name);
                    if (score > bestScore) {
                        bestScore = score;
                        bestMatch = brigade;
                    }
                }
            }
            
            // Fall back to folder name if campaign name didn't match well
            if (bestScore < 0.6) {
                bestScore = 0;
                bestMatch = null;
                for (const brigade of brigades) {
                    const score = calculateSimilarity(folder, brigade.name);
                    if (score > bestScore) {
                        bestScore = score;
                        bestMatch = brigade;
                    }
                }
            }
            
            if (bestScore > 0.5 && bestMatch) {
                matches.push({
                    folder,
                    campaignName: campaignBrigadeName,
                    dbId: bestMatch.id,
                    dbName: bestMatch.name,
                    similarity: (bestScore * 100).toFixed(1),
                    source: campaignBrigadeName ? 'campaign_file' : 'folder_name'
                });
            } else {
                unmatched.push({
                    folder,
                    campaignName: campaignBrigadeName
                });
            }
        }
        
        // Sort by database ID
        matches.sort((a, b) => a.dbId - b.dbId);
        
        // Display results
        console.log('✅ MATCHED BRIGADES');
        console.log('='.repeat(120));
        console.log(
            'DB ID'.padEnd(8) +
            'Brigade Name (Database)'.padEnd(50) +
            'Campaign Data / Folder'.padEnd(60)
        );
        console.log('-'.repeat(120));
        
        matches.forEach(match => {
            const source = match.campaignName ? `📄 ${match.campaignName.substring(0, 40)}` : `📁 ${match.folder.substring(0, 40)}`;
            console.log(
                match.dbId.toString().padEnd(8) +
                match.dbName.substring(0, 48).padEnd(50) +
                source
            );
        });
        
        console.log('\n' + '='.repeat(120));
        console.log(`\n📈 SUMMARY`);
        console.log(`  ✅ Matched: ${matches.length} brigades`);
        console.log(`  ❌ Unmatched: ${unmatched.length} brigades`);
        console.log(`  📝 Matching threshold: > 50% similarity`);
        
        if (unmatched.length > 0) {
            console.log(`\n⚠️  UNMATCHED CAMPAIGN FOLDERS:`);
            unmatched.forEach(f => {
                const nameInfo = f.campaignName ? ` (from file: "${f.campaignName.substring(0, 40)}")` : '';
                console.log(`     - ${f.folder}${nameInfo}`);
            });
        }
        
        // Create detailed summary table
        const results = {
            timestamp: new Date().toISOString(),
            totalCampaigns: campaignFolders.length,
            matched: matches.length,
            unmatched: unmatched.length,
            matches: matches.map(m => ({
                db_id: m.dbId,
                db_brigade_name: m.dbName,
                campaign_folder: m.folder,
                campaign_brigade_name: m.campaignName,
                similarity_score: m.similarity,
                matched_by: m.source
            }))
        };
        
        fs.writeFileSync(
            path.join(__dirname, 'campaign_matches_v2.json'),
            JSON.stringify(results, null, 2)
        );
        
        console.log(`\n💾 Detailed results saved to: scripts/campaign_matches_v2.json\n`);
        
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
