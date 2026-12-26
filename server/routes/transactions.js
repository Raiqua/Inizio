import { Router } from 'express';
import Transaction from '../models/Transaction.js';
import Product from '../models/Product.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Swap from '../models/Swap.js';
import auth from '../middleware/auth.js';
import { httpError, validId } from '../utils/helpers.js';

const router = Router();
router.use(auth);

const present = (t) => ({
  _id: t._id, type: t.type, status: t.status, productTitle: t.productTitle, price: t.price,
  product: t.product && { _id: t.product._id, images: (t.product.images || []).map(String), status: t.product.status },
  buyer: t.buyer && { id: t.buyer._id, name: t.buyer.name, username: t.buyer.username },
  seller: t.seller && { id: t.seller._id, name: t.seller.name, username: t.seller.username },
  createdAt: t.createdAt, completedAt: t.completedAt,
});

async function load(query) {
  const rows = await Transaction.find(query).sort({ createdAt: -1 }).limit(100)
    .populate('product', 'images status').populate('buyer', 'name username').populate('seller', 'name username');
  return rows.map(present);
}

router.get('/', async (req, res) => {
  const [buying, selling] = await Promise.all([
    load({ buyer: req.userId, type: 'buy' }), load({ seller: req.userId, type: 'buy' }),
  ]);
  res.json({ buying, selling });
});

// "Buy": a purchase request. There is no online payment, so buyer and seller finish the deal in chat.
router.post('/', async (req, res) => {
  if (!validId(req.body?.productId)) throw httpError(400, 'Choose a listing');
  const p = await Product.findById(req.body.productId);
  if (!p || p.status !== 'available') throw httpError(400, 'This item is not available');
  if (String(p.seller) === req.userId) throw httpError(400, 'You cannot buy your own listing');
  if (await Transaction.exists({ product: p._id, buyer: req.userId, type: 'buy', status: 'requested' }))
    throw httpError(409, 'You already sent a request for this item');

  const t = await Transaction.create({ type: 'buy', product: p._id, productTitle: p.title, price: p.price, buyer: req.userId, seller: p.seller });

  // open the chat with a first message so the seller sees it straight away
  const c = await Conversation.findOneAndUpdate(
    { product: p._id, buyer: req.userId },
    { $setOnInsert: { product: p._id, buyer: req.userId, seller: p.seller } },
    { upsert: true, returnDocument: 'after' }
  );
  const text = `Hi! I would like to buy "${p.title}" for ₹${p.price.toLocaleString('en-IN')}. Is it still available?`;
  const m = await Message.create({ conversation: c._id, sender: req.userId, text });
  await Conversation.updateOne({ _id: c._id }, { lastMessage: text.slice(0, 80), lastMessageAt: m.createdAt, $inc: { unreadSeller: 1 } });

  res.status(201).json({ _id: t._id, conversationId: c._id });
});

// seller: complete or decline; buyer: cancel
router.patch('/:id', async (req, res) => {
  if (!validId(req.params.id)) throw httpError(404, 'Request not found');
  const t = await Transaction.findOne({ _id: req.params.id, type: 'buy' });
  const isSeller = t && String(t.seller) === req.userId, isBuyer = t && String(t.buyer) === req.userId;
  if (!t || (!isSeller && !isBuyer)) throw httpError(404, 'Request not found');
  if (t.status !== 'requested') throw httpError(400, 'This request is already closed');
  const action = req.body?.action;

  if (action === 'complete') {
    if (!isSeller) throw httpError(403, 'Only the seller can confirm a sale');
    const p = await Product.findById(t.product);
    if (!p || p.status !== 'available') throw httpError(400, 'This item is no longer available');
    p.status = 'sold';
    await p.save();
    t.status = 'completed';
    t.completedAt = new Date();
    await Transaction.updateMany({ _id: { $ne: t._id }, product: p._id, status: 'requested' }, { status: 'cancelled' });
    await Swap.updateMany({ $or: [{ product: p._id }, { offeredProduct: p._id }], status: 'pending' }, { status: 'cancelled' });
  } else if (action === 'decline' || action === 'cancel') {
    if (action === 'decline' && !isSeller) throw httpError(403, 'Only the seller can decline');
    if (action === 'cancel' && !isBuyer) throw httpError(403, 'Only the buyer can cancel');
    t.status = 'cancelled';
  } else throw httpError(400, 'Unknown action');

  await t.save();
  res.json({ _id: t._id, status: t.status });
});

export default router;
