const dotenv = require('dotenv');

dotenv.config();

// Refuse to start without the settings that keep the API safe: there is no
// default JWT secret and no default admin account.
const missing = ['MONGO_URI', 'JWT_SECRET'].filter(name => !process.env[name]);
if (missing.length) {
    console.error(`Missing environment variables: ${missing.join(', ')} (see backend/.env.example)`);
    process.exit(1);
}
if (process.env.JWT_SECRET.length < 32) {
    console.error('JWT_SECRET must be at least 32 characters (see backend/.env.example)');
    process.exit(1);
}

const connectDB = require('./config/db');
const app = require('./app');

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
