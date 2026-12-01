const mongoose = require("mongoose");
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env.private') });

const database = process.env.DATABASE;
if (!database) throw new Error('DATABASE is not configured. Set it in server/.env or server/.env.private.');

mongoose.connect(database, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  useCreateIndex: true,
}).then(() => {
  console.log('Database Connected Successfully');
}).catch((err) => {
  console.error('Database Not Connected:', err.message);
});
