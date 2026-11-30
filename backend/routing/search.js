const MinHeap = require('./heap');

// Fewest stations: breadth-first search over station ids. Returns the ids from
// `from` to `to`, or null when they are not connected.
const fewestStops = (graph, from, to) => {
    const prev = new Map([[from, null]]);
    const queue = [from];
    for (let head = 0; head < queue.length && !prev.has(to); head++) {
        const u = queue[head];
        for (const { to: v } of graph.edges.get(u)) {
            if (!prev.has(v)) {
                prev.set(v, u);
                queue.push(v);
            }
        }
    }
    if (!prev.has(to)) return null;
    const path = [];
    for (let v = to; v !== null; v = prev.get(v)) path.push(v);
    return path.reverse();
};

// Least total `weight` ('minutes' or 'km'), adding `transferPenalty` whenever the
// route changes line. Dijkstra over (station, line) states, because the cost of
// the next edge depends on the line you arrived on. Returns
// { path: [ids], total, legs: [{ line, from, to, stops }] } or null.
const cheapest = (graph, from, to, { weight, transferPenalty = 0 }) => {
    const key = (station, line) => `${station}|${line ?? ''}`;
    const dist = new Map([[key(from, null), 0]]);
    const prev = new Map();
    const heap = new MinHeap();
    heap.push(0, { station: from, line: null });

    while (heap.size > 0) {
        const { priority: d, value: state } = heap.pop();
        const k = key(state.station, state.line);
        if (d > dist.get(k)) continue;                 // stale heap entry
        if (state.station === to) return trace(prev, state, d, key);
        for (const e of graph.edges.get(state.station)) {
            const change = state.line !== null && state.line !== e.line ? transferPenalty : 0;
            const nd = d + e[weight] + change;
            const nk = key(e.to, e.line);
            if (nd < (dist.get(nk) ?? Infinity)) {
                dist.set(nk, nd);
                prev.set(nk, state);
                heap.push(nd, { station: e.to, line: e.line });
            }
        }
    }
    return null;
};

const trace = (prev, end, total, key) => {
    const states = [];
    for (let s = end; s; s = prev.get(key(s.station, s.line))) states.push(s);
    states.reverse();                    // states[0] is the start, with line null
    const legs = [];
    for (let i = 1; i < states.length; i++) {
        const { station, line } = states[i];
        const last = legs[legs.length - 1];
        if (last && last.line === line) {
            last.to = station;
            last.stops += 1;
        } else {
            legs.push({ line, from: states[i - 1].station, to: station, stops: 1 });
        }
    }
    return { path: states.map(s => s.station), total, legs };
};

module.exports = { fewestStops, cheapest };
