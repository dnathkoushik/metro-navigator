// The network of ONE city. Nodes are station ids, so two cities can share a line
// name ("Blue Line") or a station name without their graphs ever touching.
// Consecutive stations on a line (by `sequence`) are joined in both directions.

// Used when a line entry carries no measured segment data. The seed data has
// none: its x/y values are schematic map pixels, not distances.
const DEFAULT_MINUTES = 2;
const DEFAULT_KM = 1.5;

const buildGraph = (stations) => {
    const nodes = new Map();      // id -> { id, name }
    const byName = new Map();     // name -> id (names are unique within a city)
    const edges = new Map();      // id -> [{ to, line, minutes, km }]
    const lines = new Map();      // line -> [{ id, sequence, minutes, km }]

    for (const s of stations) {
        const id = String(s._id);
        nodes.set(id, { id, name: s.name });
        byName.set(s.name, id);
        edges.set(id, []);
        for (const l of s.lines) {
            if (!lines.has(l.line)) lines.set(l.line, []);
            lines.get(l.line).push({
                id,
                sequence: l.sequence,
                minutes: l.minutesToNext ?? DEFAULT_MINUTES,
                km: l.kmToNext ?? DEFAULT_KM
            });
        }
    }

    for (const [line, stops] of lines) {
        stops.sort((a, b) => a.sequence - b.sequence);
        for (let i = 0; i + 1 < stops.length; i++) {
            const a = stops[i], b = stops[i + 1];
            edges.get(a.id).push({ to: b.id, line, minutes: a.minutes, km: a.km });
            edges.get(b.id).push({ to: a.id, line, minutes: a.minutes, km: a.km });
        }
    }

    return { nodes, byName, edges };
};

module.exports = { buildGraph, DEFAULT_MINUTES, DEFAULT_KM };
