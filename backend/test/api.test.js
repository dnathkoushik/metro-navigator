const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { app, request, seedCity, testville, otherville, connect, disconnect, registerUser } = require('./helpers');

let token;

before(async () => {
    await connect(__filename);
    await seedCity(testville);
    await seedCity(otherville);
    ({ token } = await registerUser());
});
after(disconnect);

test('lists cities and their stations', async () => {
    const cities = await request(app).get('/api/cities').expect(200);
    assert.deepEqual(cities.body.map(c => c.slug), ['otherville', 'testville']);
    const stations = await request(app).get('/api/cities/testville/stations').expect(200);
    assert.deepEqual(stations.body.map(s => s.name).sort(), ['M', 'P', 'Q', 'S', 'T', 'U']);
    await request(app).get('/api/cities/atlantis').expect(404);
});

test('register, log in and read the profile', async () => {
    const { res, email, password } = await registerUser({ name: 'Asha' });
    assert.equal(res.status, 201);
    const login = await request(app).post('/api/auth/login').send({ email, password }).expect(200);
    const profile = await request(app).get('/api/auth/profile')
        .set('Authorization', `Bearer ${login.body.token}`).expect(200);
    assert.equal(profile.body.name, 'Asha');
    await request(app).post('/api/auth/login').send({ email, password: 'wrong-password' }).expect(401);
});

test('route search needs a token', async () => {
    await request(app).post('/api/path/min-stations')
        .send({ from: 'S', to: 'T', citySlug: 'testville' }).expect(401);
});

test('fewest stations and fastest route differ when a change costs time', async () => {
    const stops = await request(app).post('/api/path/min-stations').set('Authorization', `Bearer ${token}`)
        .send({ from: 'S', to: 'T', citySlug: 'testville' }).expect(200);
    assert.deepEqual(stops.body.path, ['S', 'M', 'T']);

    const fast = await request(app).post('/api/path/min-time').set('Authorization', `Bearer ${token}`)
        .send({ from: 'S', to: 'T', citySlug: 'testville' }).expect(200);
    assert.deepEqual(fast.body.path, ['S', 'P', 'Q', 'T']);   // 3 x 2 min beats 2 x 2 + 5 min
    assert.equal(fast.body.time, 6);
});

test('cities never share a graph', async () => {
    const route = (body) => request(app).post('/api/path/min-time').set('Authorization', `Bearer ${token}`).send(body);
    // Otherville also has a "Red Line" and a station "Q"; Z exists only there.
    const missing = await route({ from: 'Q', to: 'Z' }).expect(400);
    assert.equal(missing.body.message, 'City (citySlug) is required');
    const typo = await route({ from: 'Q', to: 'Z', citySlug: 'testvile' }).expect(404);
    assert.equal(typo.body.message, 'City not found: testvile');
    const other = await route({ from: 'Q', to: 'Z', citySlug: 'testville' }).expect(404);
    assert.equal(other.body.message, 'Not a station in Testville: Z');
    await route({ from: 'Q', to: 'Q', citySlug: 'testville' }).expect(400);

    const ok = await route({ from: 'Q', to: 'U', citySlug: 'testville' }).expect(200);
    assert.deepEqual(ok.body.path, ['Q', 'T', 'U']);
    assert.deepEqual(ok.body.legs, [
        { line: 'Red Line', from: 'Q', to: 'T', stops: 1 },
        { line: 'Blue Line', from: 'T', to: 'U', stops: 1 }
    ]);
    assert.equal(ok.body.time, 2 + 2 + 5);
});

test('fare for the shortest distance', async () => {
    const res = await request(app).post('/api/path/min-cost').set('Authorization', `Bearer ${token}`)
        .send({ from: 'S', to: 'U', citySlug: 'testville' }).expect(200);
    assert.deepEqual(res.body.path, ['S', 'M', 'T', 'U']);
    assert.equal(res.body.distance, '4.50 km');
    assert.equal(res.body.cost, 10);
});
