import { Router } from 'express';
import Product from '../models/Product.js';
import Saved from '../models/Saved.js';
import Swap from '../models/Swap.js';
import Transaction from '../models/Transaction.js';
import Conversation from '../models/Conversation.js';
import auth from '../middleware/auth.js';
import { presentProduct } from './products.js';

const router = Router();

router.get('/', auth, async (req, res) => {
  const me = req.userId;
  const [mine, saved, swapsIn, swapsOut, buyIn, buyOut, completed, convos, recent] = await Promise.all([
    Product.find({ seller: me, status: { $ne: 'removed' } }).select('status'),
    Saved.countDocuments({ user: me }),
    Swap.countDocuments({ owner: me, status: 'pending' }),
    Swap.countDocuments({ requester: me, status: { $in: ['pending', 'accepted'] } }),
    Transaction.countDocuments({ seller: me, type: 'buy', status: 'requested' }),
    Transaction.countDocuments({ buyer: me, type: 'buy', status: 'requested' }),
    Transaction.countDocuments({ $or: [{ buyer: me }, { seller: me }], status: 'completed' }),
    Conversation.find({ $or: [{ buyer: me, unreadBuyer: { $gt: 0 } }, { seller: me, unreadSeller: { $gt: 0 } }] }).select('buyer unreadBuyer unreadSeller'),
    Product.find({ status: 'available', seller: { $ne: me } }).sort({ createdAt: -1 }).limit(4).populate('seller', 'name username city avatar createdAt'),
  ]);
  const count = (s) => mine.filter((p) => p.status === s).length;
  res.json({
    listings: { total: mine.length, available: count('available'), reserved: count('reserved'), sold: count('sold') },
    saved,
    swaps: { incomingPending: swapsIn, outgoingOpen: swapsOut },
    purchases: { incomingRequests: buyIn, outgoingRequests: buyOut },
    completedDeals: completed,
    unreadMessages: convos.reduce((s, c) => s + (String(c.buyer) === me ? c.unreadBuyer : c.unreadSeller), 0),
    recent: recent.map((p) => presentProduct(p)),
  });
});

export default router;
