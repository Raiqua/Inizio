import { Router } from 'express';
import Report from '../models/Report.js';
import Product from '../models/Product.js';
import auth from '../middleware/auth.js';
import { clean, httpError, validId } from '../utils/helpers.js';

const router = Router();
router.use(auth);

// Report a listing (and its seller) to the admins
router.post('/', async (req, res) => {
  if (!validId(req.body?.productId)) throw httpError(400, 'Choose a listing');
  const reason = clean(req.body?.reason, 500);
  if (reason.length < 5) throw httpError(400, 'Tell us what is wrong (at least 5 characters)');
  const p = await Product.findById(req.body.productId);
  if (!p) throw httpError(404, 'Listing not found');
  if (String(p.seller) === req.userId) throw httpError(400, 'You cannot report your own listing');
  if (await Report.exists({ reporter: req.userId, product: p._id, status: 'open' }))
    throw httpError(409, 'You already reported this listing');
  await Report.create({ reporter: req.userId, product: p._id, targetUser: p.seller, reason });
  res.status(201).json({ message: 'Thanks. An admin will review it.' });
});

export default router;
