const router = require('express').Router();
const { loginCheck, isAdmin } = require('../middleware/auth');
const Product = require('../models/products');
const Category = require('../models/categories');
const csv = require('../config/csv');
const fs = require('fs');
const path = require('path');
const headers = ['id', 'name', 'description', 'price', 'stock', 'categoryId', 'status', 'images', 'seoTitle', 'seoDescription', 'costPrice', 'hsn'];
router.use(loginCheck, isAdmin);
router.get('/export', async (req, res) => {
  try { const products = await Product.find({}).select('+costPrice').lean(); res.type('text/csv').attachment('hayroo-products.csv').send(csv.stringify(products.map((p) => ({ id: p._id, name: p.pName, description: p.pDescription, price: p.pPrice, stock: p.pQuantity, categoryId: p.pCategory, status: p.pStatus, images: p.pImages.join('|'), seoTitle: p.seoTitle, seoDescription: p.seoDescription, costPrice: p.costPrice, hsn: p.hsn })), headers)); }
  catch (e) { res.status(400).json({ error: e.message }); }
});
router.post('/import', async (req, res) => {
  try {
    const rows = csv.parse(req.body.csv); if (!rows.length || rows.length > 200) throw new Error('Import 1–200 rows at a time');
    const categories = await Category.find({}).select('_id').lean(); const ids = new Set(categories.map((c) => String(c._id)));
    const seen = new Set(), planned = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], existing = r.id ? await Product.findById(r.id) : null;
      if (r.id && (!existing || seen.has(r.id))) throw new Error(`Row ${i + 2}: duplicate or unknown product ID`); seen.add(r.id || `new-${i}`);
      if (!r.name || !r.description || !ids.has(r.categoryId) || !['Active', 'Disabled'].includes(r.status) || !Number.isFinite(Number(r.price)) || Number(r.price) <= 0 || !Number.isInteger(Number(r.stock)) || Number(r.stock) < 0) throw new Error(`Row ${i + 2}: check name, description, price, stock, category and status`);
      if (existing && existing.variants.length && Number(r.stock) !== existing.pQuantity) throw new Error(`Row ${i + 2}: change variant stock on the Stock page`);
      const images = String(r.images || '').split('|').filter(Boolean); if (!images.length || images.some((p) => /[/\\]/.test(p))) throw new Error(`Row ${i + 2}: use uploaded image filenames separated by |`);
      if (images.some((name) => !fs.existsSync(path.join(__dirname, '../public/uploads/products', name)))) throw new Error(`Row ${i + 2}: an image has not been uploaded. Upload it in Products first.`);
      if (r.costPrice && (!Number.isFinite(Number(r.costPrice)) || Number(r.costPrice) < 0)) throw new Error(`Row ${i + 2}: invalid cost price`);
      planned.push({ existing, data: { pName: r.name, pDescription: r.description, pPrice: Number(r.price), pQuantity: Number(r.stock), pCategory: r.categoryId, pStatus: r.status, pImages: images, seoTitle: r.seoTitle, seoDescription: r.seoDescription, costPrice: r.costPrice ? Number(r.costPrice) : undefined, hsn: r.hsn } });
    }
    if (!req.body.apply) return res.json({ preview: planned.map((p) => ({ name: p.data.pName, action: p.existing ? 'Update' : 'Create', stock: p.data.pQuantity, price: p.data.pPrice })) });
    const results = [];
    for (const p of planned) {
      try {
        if (p.existing) {
          const saved = await Product.findOneAndUpdate({ _id: p.existing._id, updatedAt: p.existing.updatedAt }, { $set: p.data, $push: { stockHistory: { delta: p.data.pQuantity - p.existing.pQuantity, reason: 'CSV import', actor: String(req.userDetails._id) } } }, { runValidators: true }); if (!saved) throw new Error('Product changed. Re-import after refreshing');
        } else await Product.create({ ...p.data, stockHistory: [{ delta: p.data.pQuantity, reason: 'CSV import', actor: String(req.userDetails._id) }] });
        results.push({ name: p.data.pName, saved: true });
      } catch (e) { results.push({ name: p.data.pName, error: e.message }); }
    }
    res.json({ results });
  } catch (e) { res.status(400).json({ error: e.message }); }
});
module.exports = router;
