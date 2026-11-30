const asyncHandler = require('express-async-handler');
const City = require('../models/City');
const { graphFor } = require('../routing/cache');
const { fewestStops, cheapest } = require('../routing/search');

const TRANSFER_MINUTES = 5;   // added to the fastest route for each change of line

const calculateFare = (distance) => {
    if (distance <= 2) return 5;
    if (distance <= 5) return 10;
    if (distance <= 10) return 15;
    if (distance <= 20) return 20;
    return 25;
};

// The requested city's graph and the two stations' ids. Answers 404 for an
// unknown city or for a station that is not in that city. The old code fell
// back to one graph of every city when the slug was missing or misspelled.
const resolve = async (req, res) => {
    const { from, to, citySlug } = req.body;
    const city = await City.findOne({ slug: citySlug, isActive: true });
    if (!city) {
        res.status(404);
        throw new Error(`City not found: ${citySlug}`);
    }
    const graph = await graphFor(city._id);
    const missing = [from, to].filter(name => !graph.byName.has(name));
    if (missing.length) {
        res.status(404);
        throw new Error(`Not a station in ${city.name}: ${missing.join(', ')}`);
    }
    return { graph, from: graph.byName.get(from), to: graph.byName.get(to) };
};

const named = (graph, id) => graph.nodes.get(id).name;

const routeBody = (graph, route) => ({
    path: route.path.map(id => named(graph, id)),
    transfers: route.legs.length - 1,
    legs: route.legs.map(l => ({ line: l.line, from: named(graph, l.from), to: named(graph, l.to), stops: l.stops }))
});

const notConnected = (res) => {
    res.status(404);
    throw new Error('No path found between these stations');
};

const getMinStationsPath = asyncHandler(async (req, res) => {
    const { graph, from, to } = await resolve(req, res);
    const path = fewestStops(graph, from, to);
    if (!path) notConnected(res);
    res.json({
        path: path.map(id => named(graph, id)),
        stationsCount: path.length,
        message: 'Shortest path based on minimum stations (BFS)'
    });
});

const getMinTimePath = asyncHandler(async (req, res) => {
    const { graph, from, to } = await resolve(req, res);
    const route = cheapest(graph, from, to, { weight: 'minutes', transferPenalty: TRANSFER_MINUTES });
    if (!route) notConnected(res);
    res.json({
        ...routeBody(graph, route),
        time: route.total,
        message: `Fastest path: segment minutes plus ${TRANSFER_MINUTES} min per change of line (Dijkstra)`
    });
});

const getMinCostPath = asyncHandler(async (req, res) => {
    const { graph, from, to } = await resolve(req, res);
    const route = cheapest(graph, from, to, { weight: 'km' });
    if (!route) notConnected(res);
    res.json({
        ...routeBody(graph, route),
        distance: route.total.toFixed(2) + ' km',
        cost: calculateFare(route.total),
        message: 'Shortest distance, with the fare for that distance (Dijkstra)'
    });
});

module.exports = {
    getMinStationsPath,
    getMinTimePath,
    getMinCostPath,
    calculateFare
};
