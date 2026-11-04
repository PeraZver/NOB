/**
 * filterHandlers.js - This file is part of the NOB web project.
 * 
 * Event handlers for year and month filtering functionality. Now uses a timeline slider
 * instead of buttons for date-based filtering.
 * 
 * Created: 11/2025
 * Updated: 02/2026
 * Authors: Pero & GitHub Copilot
 */

import layerState from '../layerState.js';
import { resetTimeline, initializeTimeline } from './timelineSlider.js';

/**
 * Clear year and month filter
 */
export function clearYearFilter() {
    layerState.selectedYear = null;
    layerState.selectedMonth = null;
    resetTimeline();
}

/**
 * Initialize filter handlers - sets up timeline slider
 */
export function initializeFilterHandlers() {
    initializeTimeline();
}
