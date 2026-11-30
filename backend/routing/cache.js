// One built graph per city, rebuilt only when that city's stations change.
// The old code queried every station and rebuilt the graph on every request.
// The cache lives in this process: after re-seeding the database, restart the
// server (admin edits through the API invalidate it themselves).
const Station = require('../models/Station');
const { buildGraph } = require('./graph');

const graphs = new Map();     // city id -> Promise<graph>

const graphFor = (cityId) => {
    const id = String(cityId);
    if (!graphs.has(id)) {
        const built = Station.find({ city: cityId }).lean().then(buildGraph);
        built.catch(() => graphs.delete(id));      // do not cache a failed load
        graphs.set(id, built);
    }
    return graphs.get(id);
};

const invalidate = (cityId) => graphs.delete(String(cityId));

const clear = () => graphs.clear();

module.exports = { graphFor, invalidate, clear };
