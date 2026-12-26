import jwt from 'jsonwebtoken';
import User from '../models/User.js';

async function load(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const { id } = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    return await User.findById(id).select('role disabled');
  } catch {
    return null;
  }
}

// Blocks anyone who is not logged in, and anyone an admin has blocked
export default async function auth(req, res, next) {
  const user = await load(req);
  if (!user) return res.status(401).json({ message: 'Please log in' });
  if (user.disabled) return res.status(403).json({ message: 'This account has been blocked' });
  req.userId = String(user._id);
  req.userRole = user.role;
  next();
}

// Lets visitors through but recognises logged-in users (used on public product pages)
export async function optionalAuth(req, res, next) {
  const user = await load(req);
  if (user && !user.disabled) {
    req.userId = String(user._id);
    req.userRole = user.role;
  }
  next();
}

export function adminOnly(req, res, next) {
  if (req.userRole !== 'admin') return res.status(403).json({ message: 'Admins only' });
  next();
}
