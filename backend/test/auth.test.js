const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { app, request, connect, disconnect, registerUser, adminToken } = require('./helpers');

before(() => connect(__filename));
after(disconnect);

const bearer = token => ({ Authorization: `Bearer ${token}` });

test('nobody can register as an admin', async () => {
    const { res, email } = await registerUser({ type: 'admin' });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /"type" is not allowed/);
    assert.equal(await User.findOne({ email }), null);

    const { res: ok, token } = await registerUser();
    assert.equal(ok.body.type, 'user');
    await request(app).post('/api/admin/stations').set(bearer(token)).send({}).expect(403);
});

test('a validly signed token for a deleted account is rejected', async () => {
    const { token, email } = await registerUser();
    await User.deleteOne({ email });
    const res = await request(app).get('/api/auth/profile').set(bearer(token)).expect(401);
    assert.equal(res.body.message, 'Not authorized, user not found');

    // and a token for an id that never existed, signed with the real secret
    const forged = jwt.sign({ id: '64b000000000000000000000' }, process.env.JWT_SECRET);
    await request(app).get('/api/admin/stations').set(bearer(forged)).expect(401);
    await request(app).get('/api/auth/profile').set(bearer(jwt.sign({ id: 'not-an-id' }, process.env.JWT_SECRET)))
        .expect(401);
});

test('a token signed with another secret is rejected', async () => {
    const { res } = await registerUser();
    const forged = jwt.sign({ id: res.body._id }, 'supersecretkey');   // the secret once committed here
    await request(app).get('/api/auth/profile').set(bearer(forged)).expect(401);
});

test('concurrent sign-ups with one email create one account', async () => {
    const body = { name: 'Twin', email: 'twin@example.com', password: 'secret123' };
    const results = await Promise.all(
        Array.from({ length: 5 }, () => request(app).post('/api/auth/register').send(body)));
    assert.deepEqual(results.map(r => r.status).sort(), [201, 400, 400, 400, 400]);
    assert.equal(await User.countDocuments({ email: body.email }), 1);
});

test('errors carry no stack trace', async () => {
    const res = await request(app).get('/api/no-such-route').expect(404);
    assert.equal(res.body.stack, undefined);
    const bad = await request(app).delete('/api/admin/stations/not-an-id').set(bearer(await adminToken()))
        .expect(404);
    assert.equal(bad.body.stack, undefined);
});

test('blocked users are locked out, and admins cannot be blocked', async () => {
    const admin = await adminToken();
    const { res, token } = await registerUser();
    await request(app).put(`/api/admin/users/${res.body._id}/block`).set(bearer(admin)).expect(200);
    await request(app).get('/api/auth/profile').set(bearer(token)).expect(401);

    const adminId = jwt.decode(admin).id;
    await request(app).put(`/api/admin/users/${adminId}/block`).set(bearer(admin)).expect(400);
});
