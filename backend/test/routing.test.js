// Routing without a database: known answers on small networks, and every pair of
// stations in the six real cities checked against brute-force solvers.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const MinHeap = require('../routing/heap');
const { buildGraph } = require('../routing/graph');
const { fewestStops, cheapest } = require('../routing/search');
const { stationsFromCityData } = require('../utils/seedCity');
const { calculateFare } = require('../controllers/pathController');
const cities = require('../data/cities');
const { testville } = require('./helpers.data');

const graphOf = (cityData, patch = s => s) =>
    buildGraph(stationsFromCityData(cityData).map((s, i) => patch({ ...s, _id: `id${i}` })));
const ids = (g, ...names) => names.map(n => g.byName.get(n));
const names = (g, path) => path.map(id => g.nodes.get(id).name);

test('the heap pops in priority order', () => {
    const heap = new MinHeap();
    let seed = 7;
    const values = Array.from({ length: 500 }, () => (seed = (seed * 48271) % 2147483647) % 1000);
    values.forEach(v => heap.push(v, v));
    const out = [];
    while (heap.size) out.push(heap.pop().priority);
    assert.deepEqual(out, [...values].sort((a, b) => a - b));
});

test('known answers on Testville', () => {
    const g = graphOf(testville);
    assert.deepEqual(names(g, fewestStops(g, ...ids(g, 'S', 'T'))), ['S', 'M', 'T']);

    const fast = cheapest(g, ...ids(g, 'S', 'T'), { weight: 'minutes', transferPenalty: 5 });
    assert.deepEqual(names(g, fast.path), ['S', 'P', 'Q', 'T']);
    assert.equal(fast.total, 6);
    assert.deepEqual(fast.legs.map(l => [l.line, l.stops]), [['Red Line', 3]]);

    const free = cheapest(g, ...ids(g, 'S', 'T'), { weight: 'minutes', transferPenalty: 0 });
    assert.deepEqual(names(g, free.path), ['S', 'M', 'T']);
    assert.equal(free.total, 4);
    assert.deepEqual(free.legs.map(l => l.line), ['Green Line', 'Blue Line']);
});

test('segment data replaces the per-stop defaults', () => {
    // a slow Red Line: 10 min per segment, so changing at M is now faster
    const g = graphOf(testville, s => ({
        ...s, lines: s.lines.map(l => (l.line === 'Red Line' ? { ...l, minutesToNext: 10, kmToNext: 0.4 } : l))
    }));
    const fast = cheapest(g, ...ids(g, 'S', 'T'), { weight: 'minutes', transferPenalty: 5 });
    assert.deepEqual(names(g, fast.path), ['S', 'M', 'T']);
    assert.equal(fast.total, 2 + 2 + 5);
    const short = cheapest(g, ...ids(g, 'S', 'T'), { weight: 'km' });
    assert.deepEqual(names(g, short.path), ['S', 'P', 'Q', 'T']);
    assert.ok(Math.abs(short.total - 1.2) < 1e-9);
});

test('a known answer on the Kolkata data', () => {
    const g = graphOf(cities.find(c => c.slug === 'kolkata'));
    const r = cheapest(g, ...ids(g, 'Howrah', 'Park Street'), { weight: 'minutes', transferPenalty: 5 });
    assert.deepEqual(names(g, r.path), ['Howrah', 'Mahakaran', 'Esplanade', 'Park Street']);
    assert.equal(r.total, 3 * 2 + 5);
    assert.deepEqual(r.legs.map(l => l.line), ['Green Line', 'Blue Line']);
});

test('fares follow the distance slabs', () => {
    assert.deepEqual([0, 2, 2.01, 5, 10, 20, 20.5].map(calculateFare), [5, 5, 10, 10, 15, 20, 25]);
});

// --- brute force ---------------------------------------------------------------

// Hop counts between all stations (Floyd-Warshall).
const allPairsHops = (g) => {
    const v = [...g.nodes.keys()];
    const d = new Map(v.map(a => [a, new Map(v.map(b => [b, a === b ? 0 : Infinity]))]));
    for (const [a, es] of g.edges) for (const e of es) d.get(a).set(e.to, 1);
    for (const k of v) for (const i of v) for (const j of v) {
        const via = d.get(i).get(k) + d.get(k).get(j);
        if (via < d.get(i).get(j)) d.get(i).set(j, via);
    }
    return d;
};

// Least cost with change penalties from one station to all others (Bellman-Ford
// over (station, line) states: no heap, no early exit).
const bellmanFord = (g, from, weight, penalty) => {
    const dist = new Map([[`${from}|`, 0]]);
    for (let changed = true; changed;) {
        changed = false;
        for (const [k, d] of [...dist]) {
            const [station, line] = k.split('|');
            for (const e of g.edges.get(station)) {
                const nd = d + e[weight] + (line && line !== e.line ? penalty : 0);
                const nk = `${e.to}|${e.line}`;
                if (nd < (dist.get(nk) ?? Infinity) - 1e-9) {
                    dist.set(nk, nd);
                    changed = true;
                }
            }
        }
    }
    const best = new Map([[from, 0]]);
    for (const [k, d] of dist) {
        const s = k.split('|')[0];
        if (d < (best.get(s) ?? Infinity)) best.set(s, d);
    }
    return best;
};

// Recomputes a route's cost from its legs, checking every step is a real edge.
const costOf = (g, route, weight, penalty) => {
    let total = penalty * (route.legs.length - 1), i = 0;
    for (const leg of route.legs) {
        for (let n = 0; n < leg.stops; n++, i++) {
            const e = g.edges.get(route.path[i]).find(x => x.to === route.path[i + 1] && x.line === leg.line);
            assert.ok(e, `no ${leg.line} edge between consecutive path stations`);
            total += e[weight];
        }
    }
    assert.equal(i, route.path.length - 1);
    return total;
};

for (const city of cities) {
    test(`every pair of stations in ${city.name} matches brute force`, () => {
        const g = graphOf(city);
        const hops = allPairsHops(g);
        let pairs = 0, unreachable = 0;
        for (const a of g.nodes.keys()) {
            const time = bellmanFord(g, a, 'minutes', 5);
            const km = bellmanFord(g, a, 'km', 0);
            for (const b of g.nodes.keys()) {
                if (a === b) continue;
                if (hops.get(a).get(b) === Infinity) {       // e.g. Kolkata's Purple Line stands alone
                    assert.equal(fewestStops(g, a, b), null);
                    assert.equal(cheapest(g, a, b, { weight: 'minutes', transferPenalty: 5 }), null);
                    assert.equal(time.has(b), false);
                    unreachable++;
                    continue;
                }
                const path = fewestStops(g, a, b);
                assert.equal(path.length - 1, hops.get(a).get(b));
                const fast = cheapest(g, a, b, { weight: 'minutes', transferPenalty: 5 });
                assert.equal(fast.total, time.get(b));
                assert.equal(costOf(g, fast, 'minutes', 5), fast.total);
                const short = cheapest(g, a, b, { weight: 'km' });
                assert.ok(Math.abs(short.total - km.get(b)) < 1e-9);
                pairs++;
            }
        }
        assert.ok(pairs > 1000, `${pairs} pairs`);
        assert.equal(unreachable > 0, city.slug === 'kolkata');
    });
}
