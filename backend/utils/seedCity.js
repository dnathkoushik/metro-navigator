const City = require('../models/City');
const Station = require('../models/Station');

// Creates a city and its stations from { name, slug, state, description, lines, coordinates },
// where lines is [{ name, stations: [stationName, ...] }] in travel order. A station on
// several lines is stored once, with one { line, sequence } entry per line.
// Station documents (without a city id) for one city's line data.
const stationsFromCityData = (cityData) => {
    const stationMap = {};
    cityData.lines.forEach(lineCtx => {
        lineCtx.stations.forEach((stationName, index) => {
            if (!stationMap[stationName]) {
                const coords = (cityData.coordinates || {})[stationName] || { x: 100, y: 100 };
                stationMap[stationName] = {
                    name: stationName,
                    lines: [],
                    isInterchange: false,
                    x: coords.x,
                    y: coords.y
                };
            }
            stationMap[stationName].lines.push({ line: lineCtx.name, sequence: index + 1 });
            if (stationMap[stationName].lines.length > 1) {
                stationMap[stationName].isInterchange = true;
            }
        });
    });
    return Object.values(stationMap);
};

const seedCity = async (cityData) => {
    const city = await City.create({
        name: cityData.name,
        slug: cityData.slug,
        state: cityData.state,
        description: cityData.description,
        totalLines: cityData.lines.length,
        isActive: true
    });

    const docs = stationsFromCityData(cityData).map(st => ({ ...st, city: city._id }));
    const stations = await Station.insertMany(docs);
    await City.findByIdAndUpdate(city._id, { totalStations: stations.length });
    return { city, stations };
};

module.exports = seedCity;
module.exports.stationsFromCityData = stationsFromCityData;
