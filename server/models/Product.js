import mongoose from 'mongoose';
import { CATEGORIES, CONDITIONS } from '../utils/constants.js';

const productSchema = new mongoose.Schema(
  {
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: CATEGORIES, required: true },
    condition: { type: String, enum: CONDITIONS, required: true },
    description: { type: String, default: '', trim: true, maxlength: 1000 },
    price: { type: Number, required: true, min: 0, max: 10000000 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    area: { type: String, default: '', trim: true, maxlength: 60 },
    images: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Image' }],
    openToSwap: { type: Boolean, default: true },
    status: { type: String, enum: ['available', 'reserved', 'sold', 'removed'], default: 'available' },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

productSchema.index({ status: 1, createdAt: -1 });
productSchema.index({ category: 1, status: 1 });
productSchema.index({ city: 1 });
productSchema.index({ price: 1 });

export default mongoose.model('Product', productSchema);
