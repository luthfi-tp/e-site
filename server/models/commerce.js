const mongoose = require('mongoose');
const S = mongoose.Schema;
const ref = (name) => ({ type: S.Types.ObjectId, ref: name });
exports.Return = mongoose.model('returnRequests', new S({
  order: { ...ref('orders'), required: true, unique: true }, user: { ...ref('users'), required: true },
  type: { type: String, enum: ['Return', 'Exchange'], required: true }, reason: { type: String, maxlength: 1000, required: true },
  requestedExchange: String, status: { type: String, default: 'Requested', enum: ['Requested', 'Approved', 'Rejected', 'Received', 'Refund pending', 'Completed', 'Exchange shipped'] },
  note: String, exchangeCourier: String, exchangeTracking: String,
  history: [{ status: String, note: String, at: { type: Date, default: Date.now } }]
}, { timestamps: true }));
exports.Audit = mongoose.model('auditEvents', new S({ actor: ref('users'), actorName: String, action: String, target: String, summary: String }, { timestamps: true }));
exports.Checkout = mongoose.model('checkoutSessions', new S({
  user: { ...ref('users'), unique: true }, items: [S.Types.Mixed], total: Number,
  recovered: { type: Boolean, default: false }, reminderAt: Date
}, { timestamps: true }));
exports.Payment = mongoose.model('paymentAttempts', new S({ user: ref('users'), providerOrderId: { type: String, unique: true }, amount: Number, status: String, note: String, paymentId: String }, { timestamps: true }));
exports.Visit = mongoose.model('storeVisits', new S({ sessionId: { type: String, unique: true }, expires: { type: Date, expires: 0 } }, { timestamps: true }));
exports.Campaign = mongoose.model('campaigns', new S({ title: String, message: String, group: String, status: { type: String, default: 'Draft' }, recipients: [{ user: ref('users'), status: String, note: String }], sentAt: Date }, { timestamps: true }));
exports.Counter = mongoose.model('counters', new S({ _id: String, value: { type: Number, default: 0 } }));
exports.Claim = mongoose.model('checkoutClaims', new S({ _id: String, user: ref('users') }, { timestamps: true }));
