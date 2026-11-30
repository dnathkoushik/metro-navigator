const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const City = require('../models/City');
const { app, request, seedCity, testville, otherville, connect, disconnect, registerUser, adminToken } =
    require('./helpers');

let admin, rider;

before(async () => {
    await connect(__filename);
    await seedCity(testville);
    await seedCity(otherville);
    admin = await adminToken();
    ({ token: rider } = await registerUser());
});
after(disconnect);

const addStation = (body, token = admin) =>
    request(app).post('/api/admin/stations').set('Authorization', `Bearer ${token}`)
        .send({ x: 10, y: 20, ...body });
const route = (from, to) =>
    request(app).post('/api/path/min-stations').set('Authorization', `Bearer ${rider}`)
        .send({ from, to, citySlug: 'testville' });

test('a new station is added to its city and is routable at once', async () => {
    await route('S', 'U').expect(200);                    // the city graph is now cached
    await route('S', 'V').expect(404);

    const res = await addStation({ city: 'testville', name: 'V', lines: [{ line: 'Blue Line', sequence: 4 }] })
        .expect(201);
    assert.equal(res.body.city, 'testville');
    assert.equal(res.body.isInterchange, false);

    const path = await route('S', 'V').expect(200);
    assert.deepEqual(path.body.path, ['S', 'M', 'T', 'U', 'V']);
    assert.equal((await City.findOne({ slug: 'testville' })).totalStations, 7);
});

test('station names are unique per city, not globally', async () => {
    const dup = await addStation({ city: 'testville', name: 'S', lines: [{ line: 'Red Line', sequence: 9 }] })
        .expect(400);
    assert.equal(dup.body.message, 'Station already exists in Testville');
    await addStation({ city: 'otherville', name: 'S', lines: [{ line: 'Red Line', sequence: 3 }] }).expect(201);
});

test('bad station requests are refused', async () => {
    const noCity = await addStation({ name: 'W', lines: [{ line: 'Red Line', sequence: 5 }] }).expect(400);
    assert.equal(noCity.body.message, 'City (slug) is required');
    await addStation({ city: 'atlantis', name: 'W', lines: [{ line: 'Red Line', sequence: 5 }] }).expect(404);
    const taken = await addStation({ city: 'testville', name: 'W', lines: [{ line: 'Red Line', sequence: 2 }] })
        .expect(400);
    assert.equal(taken.body.message, 'Sequence 2 on Red Line is already taken in Testville');
    await addStation({ city: 'testville', name: 'W',
        lines: [{ line: 'Red Line', sequence: 5 }, { line: 'Red Line', sequence: 6 }] }).expect(400);
    await addStation({ city: 'testville', name: 'W', lines: [{ line: 'Red Line', sequence: 5 }] }, rider)
        .expect(403);
});

test('a deleted station drops out of routing', async () => {
    const stations = await request(app).get('/api/cities/testville/stations').expect(200);
    const v = stations.body.find(s => s.name === 'V');
    await request(app).delete(`/api/admin/stations/${v._id}`).set('Authorization', `Bearer ${admin}`).expect(200);
    await route('S', 'V').expect(404);
    assert.equal((await City.findOne({ slug: 'testville' })).totalStations, 6);
});
