// Shared set-up for the API tests: a real MongoDB (MONGO_TEST_URI, default the
// docker container from the README) and small fixture cities with known routes.
const path = require('node:path');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-never-used-in-production';
process.env.NODE_ENV = process.env.NODE_ENV || 'test';

const app = require('../app');
const seedCity = require('../utils/seedCity');
const User = require('../models/User');

const MONGO_URI = process.env.MONGO_TEST_URI || 'mongodb://127.0.0.1:27018';

// Testville: S-P-Q-T on the Red Line takes 3 stops and no change; S-M-T takes 2
// stops but changes from Green to Blue at M.
const testville = {
    name: 'Testville', slug: 'testville', state: 'Test', description: 'fixture',
    lines: [
        { name: 'Red Line', stations: ['S', 'P', 'Q', 'T'] },
        { name: 'Green Line', stations: ['S', 'M'] },
        { name: 'Blue Line', stations: ['M', 'T', 'U'] }
    ]
};

// Otherville reuses a line name and a station name from Testville.
const otherville = {
    name: 'Otherville', slug: 'otherville', state: 'Test', description: 'fixture',
    lines: [{ name: 'Red Line', stations: ['Q', 'Z'] }]
};

// One database per test file, because node --test runs files in parallel.
async function connect(file) {
    await mongoose.connect(MONGO_URI, { dbName: 'metro-test-' + path.basename(file, '.test.js') });
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map(m => m.syncIndexes()));
}

async function disconnect() {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
}

let users = 0;
async function registerUser(fields = {}) {
    users += 1;
    const body = { name: 'Rider', email: `rider${users}@example.com`, password: 'secret123', ...fields };
    const res = await request(app).post('/api/auth/register').send(body);
    return { res, token: res.body.token, email: body.email, password: body.password };
}

async function adminToken() {
    const { email, password } = await registerUser();
    await User.updateOne({ email }, { type: 'admin' });
    const res = await request(app).post('/api/auth/login').send({ email, password });
    return res.body.token;
}

module.exports = { app, request, seedCity, testville, otherville, connect, disconnect, registerUser, adminToken };
