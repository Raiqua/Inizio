import { Router } from 'express';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Swap from '../models/Swap.js';
import Transaction from '../models/Transaction.js';
import Report from '../models/Report.js';
import Saved from '../models/Saved.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Image from '../models/Image.js';
import auth, { adminOnly } from '../middleware/auth.js';
import { clean, escapeRegex, httpError, validId } from '../utils/helpers.js';
import { deleteProductData, presentProduct } from './products.js';

const router = Router();
router.use(auth, adminOnly);

const monthKey = (d) => d.toISOString().slice(0, 7);
function lastSixMonths() {
  const out = [], d = new Date();
  d.setUTCDate(1);
  for (let i = 0; i < 6; i++) {
    out.unshift(monthKey(d));
    d.setUTCMonth(d.getUTCMonth() - 1);
  }
  return out;
}
const perMonth = (Model, field, extra = {}) => Model.aggregate([
  { $match: { [field]: { $gte: new Date(`${lastSixMonths()[0]}-01T00:00:00Z`) }, ...extra } },
  { $group: { _id: { $dateToString: { format: '%Y-%m', date: `$${field}` } }, n: { $sum: 1 } } },
]);

async function computeStats() {
  const since30 = new Date(Date.now() - 30 * 86400000);
  const [users, active, newUsers, byStatus, swaps, deals, dealsByType, openReports, listingsM, dealsM] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ lastActiveAt: { $gte: since30 } }),
    User.countDocuments({ createdAt: { $gte: since30 } }),
    Product.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Swap.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Transaction.countDocuments({ status: 'completed' }),
    Transaction.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: '$type', n: { $sum: 1 } } }]),
    Report.countDocuments({ status: 'open' }),
    perMonth(Product, 'createdAt'),
    perMonth(Transaction, 'createdAt', { status: 'completed' }),
  ]);
  const get = (rows, k) => rows.find((r) => r._id === k)?.n || 0;
  const listed = ['available', 'reserved', 'sold'].reduce((s, k) => s + get(byStatus, k), 0);
  const sold = get(byStatus, 'sold');
  return {
    users, activeUsers: active, newUsers,
    engagementRate: users ? Math.round((active / users) * 100) : 0,
    listings: { total: listed, available: get(byStatus, 'available'), reserved: get(byStatus, 'reserved'), sold, removed: get(byStatus, 'removed') },
    conversionRate: listed ? Math.round((sold / listed) * 100) : 0,
    swaps: { total: swaps.reduce((s, r) => s + r.n, 0), pending: get(swaps, 'pending'), accepted: get(swaps, 'accepted'), completed: get(swaps, 'completed') },
    deals: { total: deals, buy: get(dealsByType, 'buy'), swap: get(dealsByType, 'swap') },
    openReports,
    months: lastSixMonths().map((m) => ({ month: m, listings: get(listingsM, m), deals: get(dealsM, m) })),
  };
}

router.get('/stats', async (req, res) => res.json(await computeStats()));

router.get('/users', async (req, res) => {
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search).slice(0, 60)), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { username: rx }, { city: rx }];
  }
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(100);
  const counts = await Product.aggregate([
    { $match: { seller: { $in: users.map((u) => u._id) }, status: { $ne: 'removed' } } },
    { $group: { _id: '$seller', n: { $sum: 1 } } },
  ]);
  res.json(users.map((u) => ({
    _id: u._id, name: u.name, username: u.username, email: u.email, city: u.city, role: u.role,
    disabled: !!u.disabled, createdAt: u.createdAt, lastActiveAt: u.lastActiveAt,
    listings: counts.find((c) => String(c._id) === String(u._id))?.n || 0,
  })));
});

router.patch('/users/:id', async (req, res) => {
  if (!validId(req.params.id)) throw httpError(400, 'Invalid id');
  if (req.params.id === req.userId) throw httpError(400, 'You cannot change your own account here');
  const update = {};
  if (req.body?.role !== undefined) {
    if (!['user', 'admin'].includes(req.body.role)) throw httpError(400, 'Invalid role');
    update.role = req.body.role;
  }
  if (req.body?.disabled !== undefined) update.disabled = req.body.disabled === true;
  if (!Object.keys(update).length) throw httpError(400, 'Nothing to update');
  const u = await User.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after' });
  if (!u) throw httpError(404, 'User not found');
  res.json({ _id: u._id, role: u.role, disabled: !!u.disabled });
});

// Deletes a user and everything they created
router.delete('/users/:id', async (req, res) => {
  if (!validId(req.params.id)) throw httpError(400, 'Invalid id');
  if (req.params.id === req.userId) throw httpError(400, 'You cannot delete your own account');
  const u = await User.findByIdAndDelete(req.params.id);
  if (!u) throw httpError(404, 'User not found');
  const products = await Product.find({ seller: u._id }).select('_id');
  await deleteProductData(products.map((p) => p._id));
  const convos = await Conversation.find({ $or: [{ buyer: u._id }, { seller: u._id }] }).select('_id');
  await Promise.all([
    Message.deleteMany({ conversation: { $in: convos.map((c) => c._id) } }),
    Conversation.deleteMany({ _id: { $in: convos.map((c) => c._id) } }),
    Saved.deleteMany({ user: u._id }),
    Image.deleteMany({ owner: u._id }),
    Swap.updateMany({ $or: [{ owner: u._id }, { requester: u._id }], status: { $in: ['pending', 'accepted'] } }, { status: 'cancelled' }),
    Transaction.updateMany({ $or: [{ buyer: u._id }, { seller: u._id }], status: 'requested' }, { status: 'cancelled' }),
    Report.deleteMany({ reporter: u._id }),
  ]);
  res.json({ message: 'Deleted' });
});

router.get('/products', async (req, res) => {
  const filter = {};
  if (['available', 'reserved', 'sold', 'removed'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.search) filter.title = new RegExp(escapeRegex(String(req.query.search).slice(0, 60)), 'i');
  const items = await Product.find(filter).sort({ createdAt: -1 }).limit(100).populate('seller', 'name username city avatar createdAt');
  res.json(items.map((p) => presentProduct(p)));
});

// Moderation: hide a listing (removed) or bring it back
router.patch('/products/:id', async (req, res) => {
  if (!validId(req.params.id)) throw httpError(400, 'Invalid id');
  const status = req.body?.status;
  if (!['removed', 'available'].includes(status)) throw httpError(400, 'Status must be removed or available');
  const p = await Product.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after' });
  if (!p) throw httpError(404, 'Listing not found');
  if (status === 'removed')
    await Swap.updateMany({ $or: [{ product: p._id }, { offeredProduct: p._id }], status: { $in: ['pending', 'accepted'] } }, { status: 'cancelled' });
  res.json({ _id: p._id, status: p.status });
});

router.get('/reports', async (req, res) => {
  const filter = ['open', 'resolved'].includes(req.query.status) ? { status: req.query.status } : {};
  const rows = await Report.find(filter).sort({ createdAt: -1 }).limit(100)
    .populate('reporter', 'name username').populate('targetUser', 'name username disabled').populate('product', 'title status');
  res.json(rows.map((r) => ({
    _id: r._id, reason: r.reason, status: r.status, adminNote: r.adminNote, createdAt: r.createdAt,
    reporter: r.reporter && { name: r.reporter.name, username: r.reporter.username },
    targetUser: r.targetUser && { id: r.targetUser._id, name: r.targetUser.name, username: r.targetUser.username, disabled: !!r.targetUser.disabled },
    product: r.product && { _id: r.product._id, title: r.product.title, status: r.product.status },
  })));
});

// Resolve a dispute; optionally hide the listing or block the seller at the same time
router.patch('/reports/:id', async (req, res) => {
  if (!validId(req.params.id)) throw httpError(400, 'Invalid id');
  const r = await Report.findById(req.params.id);
  if (!r) throw httpError(404, 'Report not found');
  const action = req.body?.action ?? 'none';
  if (!['none', 'remove_listing', 'block_seller'].includes(action)) throw httpError(400, 'Unknown action');

  if (action === 'remove_listing' && r.product) await Product.updateOne({ _id: r.product }, { status: 'removed' });
  if (action === 'block_seller' && r.targetUser && String(r.targetUser) !== req.userId)
    await User.updateOne({ _id: r.targetUser }, { disabled: true });
  r.status = 'resolved';
  r.adminNote = clean(req.body?.adminNote, 500);
  await r.save();
  res.json({ _id: r._id, status: r.status });
});

// CSV report. Cells starting with = + - or @ are neutralised so spreadsheets never run them as formulas.
const cell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
router.get('/report', async (req, res) => {
  const [stats, users] = await Promise.all([computeStats(), User.find().sort({ createdAt: -1 }).limit(1000)]);
  const counts = await Product.aggregate([{ $group: { _id: '$seller', n: { $sum: 1 } } }]);
  const lines = [
    ['Inizio analytics report', new Date().toISOString().slice(0, 10)],
    [], ['Metric', 'Value'],
    ['Total users', stats.users], ['Active users (30 days)', stats.activeUsers], ['New users (30 days)', stats.newUsers],
    ['Engagement rate %', stats.engagementRate],
    ['Listings created', stats.listings.total], ['Available', stats.listings.available], ['Sold', stats.listings.sold],
    ['Listing conversion rate %', stats.conversionRate],
    ['Completed deals', stats.deals.total], ['Purchases', stats.deals.buy], ['Swaps', stats.deals.swap],
    ['Open reports', stats.openReports],
    [], ['Month', 'Listings created', 'Deals completed'],
    ...stats.months.map((m) => [m.month, m.listings, m.deals]),
    [], ['Name', 'Username', 'Email', 'City', 'Role', 'Status', 'Joined', 'Listings'],
    ...users.map((u) => [u.name, u.username, u.email, u.city, u.role, u.disabled ? 'blocked' : 'active',
      u.createdAt.toISOString().slice(0, 10), counts.find((c) => String(c._id) === String(u._id))?.n || 0]),
  ];
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="inizio-report.csv"' });
  res.send(lines.map((l) => l.map(cell).join(',')).join('\n'));
});

export default router;
