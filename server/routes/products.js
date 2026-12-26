import { Router } from 'express';
import Product from '../models/Product.js';
import Image from '../models/Image.js';
import Saved from '../models/Saved.js';
import Swap from '../models/Swap.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import auth, { optionalAuth } from '../middleware/auth.js';
import { CATEGORIES, CONDITIONS, MAX_IMAGES } from '../utils/constants.js';
import { clean, escapeRegex, httpError, parseJpeg, validId } from '../utils/helpers.js';

const router = Router();
const SELLER_FIELDS = 'name username city avatar createdAt disabled';

export const presentProduct = (p, extra = {}) => ({
  _id: p._id,
  title: p.title,
  category: p.category,
  condition: p.condition,
  description: p.description,
  price: p.price,
  city: p.city,
  area: p.area,
  images: p.images.map(String),
  openToSwap: p.openToSwap,
  status: p.status,
  views: p.views,
  createdAt: p.createdAt,
  seller: p.seller && p.seller.name
    ? { id: p.seller._id, name: p.seller.name, username: p.seller.username, city: p.seller.city, avatar: p.seller.avatar, createdAt: p.seller.createdAt }
    : { id: p.seller },
  ...extra,
});

function readListing(body) {
  const title = clean(body?.title, 80);
  const category = String(body?.category ?? '');
  const condition = String(body?.condition ?? '');
  const description = clean(body?.description, 1000);
  const price = Number(body?.price);
  const city = clean(body?.city, 60);
  const area = clean(body?.area, 60);
  if (title.length < 3) throw httpError(400, 'Title must be at least 3 characters');
  if (!CATEGORIES.includes(category)) throw httpError(400, 'Choose a category');
  if (!CONDITIONS.includes(condition)) throw httpError(400, 'Choose a condition');
  if (!Number.isFinite(price) || price < 0 || price > 10000000) throw httpError(400, 'Enter a valid price');
  if (!city) throw httpError(400, 'City is required');
  return { title, category, condition, description, price: Math.round(price), city, area, openToSwap: body?.openToSwap !== false };
}

// Browse: search, filters, sort, pages
router.get('/', async (req, res) => {
  const { q, category, condition, city, sort = 'newest', status = 'available' } = req.query;
  const filter = { status: status === 'sold' ? 'sold' : status === 'all' ? { $in: ['available', 'reserved', 'sold'] } : 'available' };
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).slice(0, 60)), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { category: rx }];
  }
  if (CATEGORIES.includes(category)) filter.category = category;
  if (CONDITIONS.includes(condition)) filter.condition = condition;
  if (city) filter.city = new RegExp(escapeRegex(String(city).slice(0, 60)), 'i');
  const min = Number(req.query.minPrice), max = Number(req.query.maxPrice);
  if (req.query.minPrice !== undefined && req.query.minPrice !== '' && Number.isFinite(min)) filter.price = { ...filter.price, $gte: min };
  if (req.query.maxPrice !== undefined && req.query.maxPrice !== '' && Number.isFinite(max)) filter.price = { ...filter.price, $lte: max };
  if (req.query.swap === 'true') filter.openToSwap = true;

  const order = { newest: { createdAt: -1 }, price_asc: { price: 1, createdAt: -1 }, price_desc: { price: -1, createdAt: -1 }, popular: { views: -1, createdAt: -1 } }[sort] || { createdAt: -1 };
  const limit = 12;
  const page = Math.max(1, parseInt(req.query.page) || 1);

  const [items, total] = await Promise.all([
    Product.find(filter).sort(order).skip((page - 1) * limit).limit(limit).populate('seller', SELLER_FIELDS),
    Product.countDocuments(filter),
  ]);
  res.json({ items: items.map((p) => presentProduct(p)), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

router.get('/mine', auth, async (req, res) => {
  const items = await Product.find({ seller: req.userId, status: { $ne: 'removed' } }).sort({ createdAt: -1 });
  res.json(items.map((p) => presentProduct(p)));
});

router.get('/:id', optionalAuth, async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).json({ message: 'Listing not found' });
  const p = await Product.findById(req.params.id).populate('seller', SELLER_FIELDS);
  const isOwner = p && req.userId === String(p.seller?._id);
  if (!p || p.seller?.disabled || (p.status === 'removed' && req.userRole !== 'admin' && !isOwner))
    return res.status(404).json({ message: 'Listing not found' });

  if (!isOwner) await Product.updateOne({ _id: p._id }, { $inc: { views: 1 } });
  const saved = req.userId ? !!(await Saved.exists({ user: req.userId, product: p._id })) : false;
  res.json(presentProduct(p, { saved, isOwner: !!isOwner }));
});

router.post('/', auth, async (req, res) => {
  const data = readListing(req.body);
  const photos = Array.isArray(req.body?.images) ? req.body.images : [];
  if (photos.length < 1 || photos.length > MAX_IMAGES) throw httpError(400, `Add 1 to ${MAX_IMAGES} photos`);
  const buffers = photos.map(parseJpeg);
  if (buffers.some((b) => !b)) throw httpError(400, 'One of the photos is invalid or too large');

  const images = await Image.insertMany(buffers.map((data) => ({ owner: req.userId, data })));
  const p = await Product.create({ ...data, seller: req.userId, images: images.map((i) => i._id) });
  res.status(201).json(presentProduct(p));
});

router.put('/:id', auth, async (req, res) => {
  if (!validId(req.params.id)) throw httpError(404, 'Listing not found');
  const p = await Product.findOne({ _id: req.params.id, seller: req.userId, status: { $ne: 'removed' } });
  if (!p) throw httpError(404, 'Listing not found');
  Object.assign(p, readListing(req.body));

  // images = a mix of existing image ids to keep and new photo data URLs
  if (Array.isArray(req.body?.images)) {
    const list = req.body.images;
    if (list.length < 1 || list.length > MAX_IMAGES) throw httpError(400, `Add 1 to ${MAX_IMAGES} photos`);
    const kept = [], fresh = [];
    for (const item of list) {
      if (validId(item) && p.images.map(String).includes(String(item))) kept.push(String(item));
      else fresh.push(parseJpeg(item));
    }
    if (fresh.some((b) => !b)) throw httpError(400, 'One of the photos is invalid or too large');
    const created = fresh.length ? await Image.insertMany(fresh.map((data) => ({ owner: req.userId, data }))) : [];
    const removed = p.images.map(String).filter((id) => !kept.includes(id));
    p.images = [...kept, ...created.map((i) => i._id)];
    if (removed.length) await Image.deleteMany({ _id: { $in: removed } });
  }
  await p.save();
  res.json(presentProduct(p));
});

// Seller marks an item sold (optionally to a user on the site) or available again
router.patch('/:id/status', auth, async (req, res) => {
  if (!validId(req.params.id)) throw httpError(404, 'Listing not found');
  const p = await Product.findOne({ _id: req.params.id, seller: req.userId });
  if (!p || p.status === 'removed') throw httpError(404, 'Listing not found');
  const status = req.body?.status;
  if (!['available', 'sold'].includes(status)) throw httpError(400, 'Status must be available or sold');

  if (status === 'sold' && p.status !== 'sold') {
    const buyerName = clean(req.body?.buyerUsername, 20).toLowerCase();
    if (buyerName) {
      const buyer = await User.findOne({ username: buyerName });
      if (!buyer || String(buyer._id) === req.userId) throw httpError(400, 'Buyer username not found');
      await Transaction.create({ type: 'buy', product: p._id, productTitle: p.title, price: p.price,
        buyer: buyer._id, seller: req.userId, status: 'completed', completedAt: new Date() });
    }
    await Swap.updateMany({ $or: [{ product: p._id }, { offeredProduct: p._id }], status: 'pending' }, { status: 'cancelled' });
    await Transaction.updateMany({ product: p._id, status: 'requested' }, { status: 'cancelled' });
  }
  p.status = status;
  await p.save();
  res.json(presentProduct(p));
});

export async function deleteProductData(productIds) {
  const products = await Product.find({ _id: { $in: productIds } }).select('images');
  const imageIds = products.flatMap((p) => p.images);
  await Promise.all([
    Image.deleteMany({ _id: { $in: imageIds } }),
    Saved.deleteMany({ product: { $in: productIds } }),
    Swap.updateMany({ $or: [{ product: { $in: productIds } }, { offeredProduct: { $in: productIds } }], status: { $in: ['pending', 'accepted'] } }, { status: 'cancelled' }),
    Transaction.updateMany({ product: { $in: productIds }, status: 'requested' }, { status: 'cancelled' }),
    Product.deleteMany({ _id: { $in: productIds } }),
  ]);
}

router.delete('/:id', auth, async (req, res) => {
  if (!validId(req.params.id)) throw httpError(404, 'Listing not found');
  const p = await Product.findOne({ _id: req.params.id, seller: req.userId });
  if (!p) throw httpError(404, 'Listing not found');
  await deleteProductData([p._id]);
  res.json({ message: 'Deleted' });
});

export default router;
