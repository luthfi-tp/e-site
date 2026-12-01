require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env.private') });
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw new Error('Set a private JWT_SECRET of at least 32 characters in server configuration. Run node scripts/secure-auth.js for local setup.');
module.exports = { JWT_SECRET: secret };
