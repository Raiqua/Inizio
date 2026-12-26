import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import auth from '../middleware/auth.js';
import { clean, escapeRegex } from '../utils/helpers.js';

const router = Router();

const token = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

export const publicUser = (u) => ({
  id: u._id, name: u.name, username: u.username, email: u.email, role: u.role,
  city: u.city, phone: u.phone, avatar: u.avatar, createdAt: u.createdAt,
});

router.post('/register', async (req, res) => {
  const name = clean(req.body?.name, 60);
  const username = clean(req.body?.username, 20).toLowerCase();
  const email = clean(req.body?.email, 120).toLowerCase();
  const city = clean(req.body?.city, 60);
  const password = String(req.body?.password ?? '');

  if (!name) return res.status(400).json({ message: 'Name is required' });
  if (!/^[a-z0-9_]{3,20}$/.test(username))
    return res.status(400).json({ message: 'Username: 3 to 20 letters, numbers or underscores' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email' });
  if (!city) return res.status(400).json({ message: 'City is required' });
  if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
  if (await User.findOne({ email })) return res.status(409).json({ message: 'Email is already registered' });
  if (await User.findOne({ username })) return res.status(409).json({ message: 'Username is taken' });

  const user = await User.create({ name, username, email, city, password: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: token(user), user: publicUser(user) });
});

// Log in with email or username
router.post('/login', async (req, res) => {
  const id = clean(req.body?.email ?? req.body?.identifier, 120).toLowerCase();
  const password = String(req.body?.password ?? '');
  const user = await User.findOne({ $or: [{ email: id }, { username: id }] }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ message: 'Wrong email or password' });
  if (user.disabled) return res.status(403).json({ message: 'This account has been blocked' });

  await User.updateOne({ _id: user._id }, { lastActiveAt: new Date() });
  res.json({ token: token(user), user: publicUser(user) });
});

router.get('/me', auth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ message: 'User not found' });
  // record activity at most once an hour
  await User.updateOne(
    { _id: user._id, lastActiveAt: { $lt: new Date(Date.now() - 3600 * 1000) } },
    { lastActiveAt: new Date() }
  );
  res.json(publicUser(user));
});

router.put('/me', auth, async (req, res) => {
  const name = clean(req.body?.name, 60);
  if (!name) return res.status(400).json({ message: 'Name is required' });
  const city = clean(req.body?.city, 60);
  if (!city) return res.status(400).json({ message: 'City is required' });
  const phone = clean(req.body?.phone, 20);
  if (phone && !/^[0-9+\-\s]{6,20}$/.test(phone)) return res.status(400).json({ message: 'Enter a valid phone number' });
  const user = await User.findByIdAndUpdate(req.userId, { name, city, phone }, { returnDocument: 'after' });
  res.json(publicUser(user));
});

// Profile photo: a small JPEG data URL; an empty string removes it
router.put('/me/avatar', auth, async (req, res) => {
  const avatar = String(req.body?.avatar ?? '');
  if (avatar && (avatar.length > 80000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar)))
    return res.status(400).json({ message: 'Invalid photo' });
  const user = await User.findByIdAndUpdate(req.userId, { avatar }, { returnDocument: 'after' });
  res.json(publicUser(user));
});

// Public profile of a seller
router.get('/users/:username', async (req, res) => {
  const user = await User.findOne({ username: String(req.params.username).toLowerCase() });
  if (!user || user.disabled) return res.status(404).json({ message: 'User not found' });
  res.json({ id: user._id, name: user.name, username: user.username, city: user.city, avatar: user.avatar, createdAt: user.createdAt });
});

export { escapeRegex };
export default router;
