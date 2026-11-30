// Promotes a registered account to admin:  npm run make-admin -- someone@example.com
// The API never grants the admin role, and there is no default admin password:
// register through the app first, then run this on the server.
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');

dotenv.config();

const email = process.argv[2];
if (!email || !process.env.MONGO_URI) {
    console.error('usage: MONGO_URI=... node scripts/makeAdmin.js <email>');
    process.exit(1);
}

(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    const user = await User.findOneAndUpdate({ email }, { type: 'admin', isBlocked: false }, { new: true });
    console.log(user ? `${user.email} is now an admin` : `no account with email ${email}`);
    await mongoose.disconnect();
    process.exit(user ? 0 : 1);
})();
