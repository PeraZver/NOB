/**
 * campaignsController.js - This file is part of the NOB web project.
 * 
 * Business logic controller for campaigns. Provides functions to fetch
 * campaign data for brigades from the database.
 * 
 * Created: 01/2026
 * Authors: Pero & Github Copilot
 */

const pool = require('../db/pool');

/**
 * Get all campaigns for a specific brigade
 * @param {number} brigadeId - ID of the brigade
 * @returns {Promise<Array>} Array of campaign objects
 */
async function getCampaignsByBrigade(brigadeId) {
    const query = `
        SELECT 
            c.id, 
            c.brigade_id, 
            c.date, 
            c.place, 
            ST_AsText(c.geo_location) AS geo_location, 
            c.operation, 
            c.division, 
            c.division_id, 
            d.name AS division_name, 
            c.note 
        FROM campaigns c
        LEFT JOIN divisions d ON d.id = c.division_id
        WHERE c.brigade_id = ?
        ORDER BY c.date ASC
    `;
    
    try {
        const [results] = await pool.query(query, [brigadeId]);
        return results;
    } catch (error) {
        console.error('Error fetching campaigns for brigade:', error);
        throw error;
    }
}

module.exports = {
    getCampaignsByBrigade
};
