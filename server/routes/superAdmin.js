const router = require('express').Router();
const { loginCheck } = require('../middleware/auth');
const User = require('../models/users');
const Control = require('../models/featureControl');
const policy = require('../config/features');
router.use(loginCheck);
router.use(async (req, res, next) => {
  try {
    const user = await User.findById(req.userDetails._id).select('_id name');
    if (!policy.isSuperAdmin(user)) return res.status(403).json({ error: 'Super-admin access required' });
    req.superAdmin = user;
    res.set('Cache-Control', 'no-store');
    next();
  } catch (e) { res.status(403).json({ error: 'Super-admin access required' }); }
});
router.get('/', async (req, res) => {
  try { const state = await policy.load(); const doc = await Control.findById('store').select('history').lean(); res.json({ ...state, catalog: policy.catalog, history: (doc?.history || []).slice(-30).reverse() }); }
  catch (e) { res.status(503).json({ error: 'Could not load feature controls' }); }
});
router.patch('/', async (req, res) => {
  const { features, revision } = req.body;
  const keys = new Set(policy.catalog.map((f) => f.key));
  if (!features || Array.isArray(features) || typeof features !== 'object' || !Number.isInteger(revision) || revision < 0 || Object.entries(features).some(([k, v]) => !keys.has(k) || typeof v !== 'boolean')) return res.status(400).json({ error: 'Use valid feature switches and refresh before saving' });
  try {
    // Compare-and-swap prevents overwriting another super-admin's changes.
    let current = await Control.findById('store').lean();
    if (!current) {
      try { await Control.create({ _id: 'store' }); } catch (e) { if (e.code !== 11000) throw e; }
      current = await Control.findById('store').lean();
    }
    if (current.revision !== revision) return res.status(409).json({ error: 'Settings changed in another session. Reload and try again.' });
    const configured = Object.fromEntries(policy.catalog.map(({ key }) => [key, features[key] ?? (current.features[key] !== false)]));
    const changes = Object.entries(configured).filter(([key, enabled]) => enabled !== (current.features[key] !== false)).map(([feature, enabled]) => ({ feature, enabled }));
    if (changes.length) {
      const saved = await Control.findOneAndUpdate({ _id: 'store', revision }, { $set: { features: configured }, $inc: { revision: 1 }, $push: { history: { $each: [{ actor: req.superAdmin._id, changes }], $slice: -100 } } }, { new: true });
      if (!saved) return res.status(409).json({ error: 'Settings changed in another session. Reload and try again.' });
    }
    const doc = await Control.findById('store').select('history').lean();
    res.json({ ...(await policy.load()), history: (doc?.history || []).slice(-30).reverse(), message: 'Feature switches saved' });
  } catch (e) { res.status(503).json({ error: 'Could not save feature switches. Please reload before trying again.' }); }
});
module.exports = router;
