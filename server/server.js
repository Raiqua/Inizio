import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';

import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import imageRoutes from './routes/images.js';
import savedRoutes from './routes/saved.js';
import swapRoutes from './routes/swaps.js';
import chatRoutes from './routes/chat.js';
import transactionRoutes from './routes/transactions.js';
import reportRoutes from './routes/reports.js';
import dashboardRoutes from './routes/dashboard.js';
import adminRoutes from './routes/admin.js';

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '6mb' })); // up to 4 small photos per listing

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/images', imageRoutes);
app.use('/api/saved', savedRoutes);
app.use('/api/swaps', swapRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', (req, res) => res.status(404).json({ message: 'Not found' }));

// Errors: known ones keep their status; anything unexpected is a 500 and is logged
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'The photos are too large' });
  if (err.status && err.status < 500) return res.status(err.status).json({ message: err.message });
  if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors)[0]?.message || 'Invalid input' });
  if (err.code === 11000) return res.status(409).json({ message: 'That already exists' });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server' });
});

const port = process.env.PORT || 5000;
if (process.env.NO_DB !== '1') {
  mongoose.connect(process.env.MONGO_URI)
    .then(() => app.listen(port, () => console.log(`Inizio API running on port ${port}`)))
    .catch((e) => { console.error('Database connection failed:', e.message); process.exit(1); });
}
export default app;
