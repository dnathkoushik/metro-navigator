// The Express app without a database connection or a listening port, so tests can
// load it with supertest. server.js connects to MongoDB and listens.
const express = require('express');
const cors = require('cors');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

app.use(express.json());
app.use(cors());

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/path', require('./routes/pathRoutes'));
app.use('/api/stations', require('./routes/stationRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/cities', require('./routes/cityRoutes'));

app.get('/', (req, res) => {
    res.send('API is running...');
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;
