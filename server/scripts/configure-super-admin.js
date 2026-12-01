// Run only on the seller-controlled server, never through an HTTP endpoint.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const envFile = path.resolve(__dirname, '../.env.private');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: envFile });
const mongoose = require('mongoose');
const User = require('../models/users');
async function main() {
  const email = String(process.argv[2] || '').trim().toLowerCase();
  if (!email || !email.includes('@')) throw new Error('Usage: node scripts/configure-super-admin.js your-existing-login@email.com');
  if (!process.env.DATABASE) throw new Error('Configure DATABASE in server/.env first');
  await mongoose.connect(process.env.DATABASE, { useNewUrlParser: true, useUnifiedTopology: true, serverSelectionTimeoutMS: 10000 });
  const user = await User.findOne({ email }).select('_id');
  if (!user) throw new Error('Create this account in Hayroo first, then run this command again.');
  const id = String(user._id);
  const content = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
  const configured = String(require('dotenv').parse(content).SUPER_ADMIN_USER_IDS || '').trim();
  if (configured && configured !== id) throw new Error('A different super-admin is already configured. Review SUPER_ADMIN_USER_IDS on the server before changing its ownership.');
  const line = `SUPER_ADMIN_USER_IDS=${id}`;
  const next = /^\s*SUPER_ADMIN_USER_IDS\s*=/m.test(content) ? content.replace(/^\s*SUPER_ADMIN_USER_IDS\s*=.*$/m, line) : `${content.trimEnd()}\n${line}\n`;
  const temporary = `${envFile}.${crypto.randomBytes(8).toString('hex')}.tmp`;
  fs.writeFileSync(temporary, next, { mode: 0o600, flag: 'wx' });
  fs.renameSync(temporary, envFile);
  console.log('Super-admin configured. Restart the backend, sign in again, then open /super-admin.');
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
