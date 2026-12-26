import mongoose from 'mongoose';

// One row per purchase request or swap. Title and price are copied so history survives deletions.
const transactionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['buy', 'swap'], required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productTitle: { type: String, required: true },
    price: { type: Number, default: 0 },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    swap: { type: mongoose.Schema.Types.ObjectId, ref: 'Swap' },
    status: { type: String, enum: ['requested', 'completed', 'cancelled'], default: 'requested' },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model('Transaction', transactionSchema);
