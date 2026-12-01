const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dotenv = require('dotenv');
const file = path.resolve(__dirname, '../.env.private');
const legacyFile = path.resolve(__dirname, '../.env');
const migrate = process.argv.includes('--move-from-env');
const legacy = migrate && fs.existsSync(legacyFile) ? fs.readFileSync(legacyFile, 'utf8') : '';
const existingSecret = dotenv.parse(legacy).JWT_SECRET;
const content = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
const current = dotenv.parse(content).JWT_SECRET;
if (current && current.length >= 32 && current !== 'SecretKey') {
  console.log('A server login secret is already configured. Its value has not been displayed or changed.');
} else {
  const line = `JWT_SECRET=${existingSecret && existingSecret.length >= 32 ? existingSecret : crypto.randomBytes(48).toString('hex')}`;
  const next = /^\s*JWT_SECRET\s*=/m.test(content) ? content.replace(/^\s*JWT_SECRET\s*=.*$/m, line) : `${content.trimEnd()}\n${line}\n`;
  const temporary = `${file}.${crypto.randomBytes(8).toString('hex')}.tmp`;
  fs.writeFileSync(temporary, next, { mode: 0o600, flag: 'wx' });
  fs.renameSync(temporary, file);
  console.log('Private login secret configured without displaying it. Restart the backend; existing sessions must sign in again.');
}
if (migrate && existingSecret && dotenv.parse(fs.readFileSync(file, 'utf8')).JWT_SECRET === existingSecret) {
  fs.writeFileSync(legacyFile, legacy.replace(/^JWT_SECRET=.*\r?\n?/m, ''), { mode: 0o600 });
  console.log('Login secret moved out of the tracked environment file into the ignored private file.');
}
