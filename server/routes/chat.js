import { Router } from 'express';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Product from '../models/Product.js';
import auth from '../middleware/auth.js';
import { clean, httpError, validId } from '../utils/helpers.js';

const router = Router();
router.use(auth);

const present = (c, me) => {
  const iAmBuyer = String(c.buyer._id ?? c.buyer) === me;
  const other = iAmBuyer ? c.seller : c.buyer;
  return {
    _id: c._id,
    product: c.product && { _id: c.product._id, title: c.product.title, price: c.product.price, images: (c.product.images || []).map(String), status: c.product.status },
    other: { id: other._id, name: other.name, username: other.username, avatar: other.avatar },
    lastMessage: c.lastMessage,
    lastMessageAt: c.lastMessageAt,
    unread: iAmBuyer ? c.unreadBuyer : c.unreadSeller,
  };
};

async function mine(id, userId) {
  if (!validId(id)) throw httpError(404, 'Chat not found');
  const c = await Conversation.findById(id);
  if (!c || (String(c.buyer) !== userId && String(c.seller) !== userId)) throw httpError(404, 'Chat not found');
  return c;
}

// Start (or reopen) a chat with the seller of a listing
router.post('/', async (req, res) => {
  if (!validId(req.body?.productId)) throw httpError(400, 'Choose a listing');
  const p = await Product.findById(req.body.productId);
  if (!p || p.status === 'removed') throw httpError(404, 'Listing not found');
  if (String(p.seller) === req.userId) throw httpError(400, 'This is your own listing');
  const c = await Conversation.findOneAndUpdate(
    { product: p._id, buyer: req.userId },
    { $setOnInsert: { product: p._id, buyer: req.userId, seller: p.seller } },
    { upsert: true, returnDocument: 'after' }
  );
  res.status(201).json({ _id: c._id });
});

router.get('/', async (req, res) => {
  const rows = await Conversation.find({ $or: [{ buyer: req.userId }, { seller: req.userId }], lastMessage: { $ne: '' } })
    .sort({ lastMessageAt: -1 }).limit(100)
    .populate('product', 'title price images status').populate('buyer', 'name username avatar').populate('seller', 'name username avatar');
  res.json(rows.map((c) => present(c, req.userId)));
});

router.get('/unread', async (req, res) => {
  const [asBuyer, asSeller] = await Promise.all([
    Conversation.find({ buyer: req.userId, unreadBuyer: { $gt: 0 } }).select('unreadBuyer'),
    Conversation.find({ seller: req.userId, unreadSeller: { $gt: 0 } }).select('unreadSeller'),
  ]);
  res.json({ unread: asBuyer.reduce((s, c) => s + c.unreadBuyer, 0) + asSeller.reduce((s, c) => s + c.unreadSeller, 0) });
});

// Messages of one chat. ?after=<ISO time> returns only newer ones, so the page can poll cheaply.
router.get('/:id/messages', async (req, res) => {
  const c = await mine(req.params.id, req.userId);
  const filter = { conversation: c._id };
  const after = new Date(String(req.query.after || ''));
  if (!isNaN(after)) filter.createdAt = { $gt: after };
  const messages = await Message.find(filter).sort({ createdAt: 1 }).limit(200);

  const field = String(c.buyer) === req.userId ? 'unreadBuyer' : 'unreadSeller';
  if (c[field] > 0) await Conversation.updateOne({ _id: c._id }, { [field]: 0 });
  res.json(messages.map((m) => ({ _id: m._id, text: m.text, mine: String(m.sender) === req.userId, createdAt: m.createdAt })));
});

router.post('/:id/messages', async (req, res) => {
  const c = await mine(req.params.id, req.userId);
  const text = clean(req.body?.text, 1000);
  if (!text) throw httpError(400, 'Type a message');
  const m = await Message.create({ conversation: c._id, sender: req.userId, text });
  const other = String(c.buyer) === req.userId ? 'unreadSeller' : 'unreadBuyer';
  await Conversation.updateOne({ _id: c._id }, { lastMessage: text.slice(0, 80), lastMessageAt: m.createdAt, $inc: { [other]: 1 } });
  res.status(201).json({ _id: m._id, text: m.text, mine: true, createdAt: m.createdAt });
});

export default router;
