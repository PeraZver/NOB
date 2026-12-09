/**
 * divisionShade.js - Computes the shared "division shade" path for brigade campaigns.
 *
 * Brigades whose campaign events share a division_id are grouped. The shade starts at the
 * first date at which two different brigades are both attached to that division and follows
 * the per-date centroid of all those brigades' events from then on.
 */

/**
 * @param {Array<{brigadeId: string, events: Array<{date: string, lat: number, lng: number, divisionId: *, divisionName: string}>}>} brigades
 * @returns {Array<{divisionId: string, name: string, points: Array<[number, number]>}>}
 */
export function computeDivisionShades(brigades) {
    const byDivision = new Map();
    brigades.forEach(({ brigadeId, events }) => {
        events.forEach(ev => {
            if (ev.divisionId === null || ev.divisionId === undefined || ev.divisionId === '' || !ev.date) return;
            const key = String(ev.divisionId);
            if (!byDivision.has(key)) byDivision.set(key, []);
            byDivision.get(key).push({ ...ev, brigadeId: String(brigadeId) });
        });
    });

    const shades = [];
    byDivision.forEach((events, divisionId) => {
        const firstDateByBrigade = {};
        events.forEach(ev => {
            const d = firstDateByBrigade[ev.brigadeId];
            if (!d || ev.date < d) firstDateByBrigade[ev.brigadeId] = ev.date;
        });
        const firstDates = Object.values(firstDateByBrigade).sort();
        if (firstDates.length < 2) return;
        const start = firstDates[1];

        const byDate = new Map();
        events.filter(ev => ev.date >= start).forEach(ev => {
            const acc = byDate.get(ev.date) || { lat: 0, lng: 0, n: 0 };
            acc.lat += ev.lat;
            acc.lng += ev.lng;
            acc.n += 1;
            byDate.set(ev.date, acc);
        });
        const points = [...byDate.entries()]
            .sort((a, b) => (a[0] < b[0] ? -1 : 1))
            .map(([, a]) => [a.lat / a.n, a.lng / a.n]);
        if (points.length < 2) return;

        const name = events.find(ev => ev.divisionName)?.divisionName || `Division ${divisionId}`;
        shades.push({ divisionId, name, points });
    });
    return shades;
}
