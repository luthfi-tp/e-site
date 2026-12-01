const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  _id: { type: String, default: 'store' },
  features: { type: mongoose.Schema.Types.Mixed, default: {} },
  revision: { type: Number, default: 0 },
  history: [{ actor: { type: mongoose.Schema.Types.ObjectId, ref: 'users' }, at: { type: Date, default: Date.now }, changes: [{ feature: String, enabled: Boolean }] }],
}, { timestamps: true });
module.exports = mongoose.model('featureControls', schema);
