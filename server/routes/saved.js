import { Router } from 'express';
import Saved from '../models/Saved.js';
import Product from '../models/Product.js';
import auth from '../middleware/auth.js';
import { httpError, validId } from '../utils/helpers.js';
import { presentProduct } from './products.js';

const router = Router();
router.use(auth);

router.get('/', async (req, res) => {
  const rows = await Saved.find({ user: req.userId }).sort({ createdAt: -1 }).limit(100)
    .populate({ path: 'product', populate: { path: 'seller', select: 'name username city avatar createdAt' } });
  res.json(rows.filter((r) => r.product && r.product.status !== 'removed').map((r) => presentProduct(r.product)));
});

// Save if not saved, unsave if saved
router.post('/:productId', async (req, res) => {
  if (!validId(req.params.productId)) throw httpError(404, 'Listing not found');
  const product = await Product.findById(req.params.productId);
  if (!product || product.status === 'removed') throw httpError(404, 'Listing not found');

  const existing = await Saved.findOneAndDelete({ user: req.userId, product: product._id });
  if (existing) return res.json({ saved: false });
  await Saved.create({ user: req.userId, product: product._id });
  res.json({ saved: true });
});

export default router;
