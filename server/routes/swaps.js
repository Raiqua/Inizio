import { Router } from 'express';
import Swap from '../models/Swap.js';
import Product from '../models/Product.js';
import Transaction from '../models/Transaction.js';
import auth from '../middleware/auth.js';
import { clean, httpError, validId } from '../utils/helpers.js';

const router = Router();
router.use(auth);

const LITTLE = 'title price images status city';
const present = (s) => ({
  _id: s._id,
  status: s.status,
  message: s.message,
  createdAt: s.createdAt,
  updatedAt: s.updatedAt,
  product: s.product && { _id: s.product._id, title: s.product.title, price: s.product.price, images: (s.product.images || []).map(String), status: s.product.status },
  offeredProduct: s.offeredProduct && { _id: s.offeredProduct._id, title: s.offeredProduct.title, price: s.offeredProduct.price, images: (s.offeredProduct.images || []).map(String), status: s.offeredProduct.status },
  owner: s.owner && { id: s.owner._id, name: s.owner.name, username: s.owner.username },
  requester: s.requester && { id: s.requester._id, name: s.requester.name, username: s.requester.username },
});

async function load(query) {
  const rows = await Swap.find(query).sort({ updatedAt: -1 }).limit(100)
    .populate('product', LITTLE).populate('offeredProduct', LITTLE)
    .populate('owner', 'name username').populate('requester', 'name username');
  return rows.map(present);
}

router.get('/', async (req, res) => {
  const [incoming, outgoing] = await Promise.all([load({ owner: req.userId }), load({ requester: req.userId })]);
  res.json({ incoming, outgoing });
});

// Ask to swap one of your items for someone else's
router.post('/', async (req, res) => {
  const { productId, offeredProductId } = req.body ?? {};
  if (!validId(productId) || !validId(offeredProductId)) throw httpError(400, 'Choose the item you want and the item you offer');
  const [wanted, offered] = await Promise.all([Product.findById(productId), Product.findById(offeredProductId)]);

  if (!wanted || wanted.status !== 'available') throw httpError(400, 'That item is not available');
  if (String(wanted.seller) === req.userId) throw httpError(400, 'You cannot swap with yourself');
  if (!wanted.openToSwap) throw httpError(400, 'The seller does not accept swaps for this item');
  if (!offered || String(offered.seller) !== req.userId || offered.status !== 'available')
    throw httpError(400, 'Pick one of your own available items to offer');
  if (await Swap.exists({ product: wanted._id, offeredProduct: offered._id, requester: req.userId, status: 'pending' }))
    throw httpError(409, 'You already sent this swap request');

  const swap = await Swap.create({
    product: wanted._id, owner: wanted.seller, requester: req.userId, offeredProduct: offered._id,
    message: clean(req.body?.message, 300),
  });
  res.status(201).json({ _id: swap._id, status: swap.status });
});

// action: accept / reject (owner), cancel (requester, or either side once accepted), complete (either side once accepted)
router.patch('/:id', async (req, res) => {
  if (!validId(req.params.id)) throw httpError(404, 'Swap not found');
  const swap = await Swap.findById(req.params.id);
  if (!swap) throw httpError(404, 'Swap not found');
  const isOwner = String(swap.owner) === req.userId, isRequester = String(swap.requester) === req.userId;
  if (!isOwner && !isRequester) throw httpError(404, 'Swap not found');
  const action = req.body?.action;
  const ids = [swap.product, swap.offeredProduct];

  if (action === 'accept' || action === 'reject') {
    if (!isOwner) throw httpError(403, 'Only the owner can answer a swap request');
    if (swap.status !== 'pending') throw httpError(400, 'This request was already answered');
    if (action === 'reject') swap.status = 'rejected';
    else {
      const items = await Product.find({ _id: { $in: ids } });
      if (items.length !== 2 || items.some((p) => p.status !== 'available')) throw httpError(400, 'One of the items is no longer available');
      await Product.updateMany({ _id: { $in: ids } }, { status: 'reserved' });
      swap.status = 'accepted';
    }
  } else if (action === 'cancel') {
    if (swap.status === 'pending' && !isRequester) throw httpError(403, 'Only the requester can cancel a pending request');
    if (!['pending', 'accepted'].includes(swap.status)) throw httpError(400, 'This swap is already closed');
    if (swap.status === 'accepted') await Product.updateMany({ _id: { $in: ids }, status: 'reserved' }, { status: 'available' });
    swap.status = 'cancelled';
  } else if (action === 'complete') {
    if (swap.status !== 'accepted') throw httpError(400, 'Accept the swap before completing it');
    await Product.updateMany({ _id: { $in: ids } }, { status: 'sold' });
    const wanted = await Product.findById(swap.product);
    await Transaction.create({
      type: 'swap', product: swap.product, productTitle: wanted?.title || 'Item', price: wanted?.price || 0,
      buyer: swap.requester, seller: swap.owner, swap: swap._id, status: 'completed', completedAt: new Date(),
    });
    // other open requests for the same two items can no longer happen
    await Swap.updateMany(
      { _id: { $ne: swap._id }, status: { $in: ['pending', 'accepted'] }, $or: [{ product: { $in: ids } }, { offeredProduct: { $in: ids } }] },
      { status: 'cancelled' }
    );
    swap.status = 'completed';
  } else throw httpError(400, 'Unknown action');

  await swap.save();
  res.json({ _id: swap._id, status: swap.status });
});

export default router;
