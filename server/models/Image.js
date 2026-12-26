import mongoose from 'mongoose';

// Product photos live in the database, so nothing is lost when the free host restarts.
const imageSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    data: { type: Buffer, required: true },
    contentType: { type: String, enum: ['image/jpeg', 'image/png', 'image/svg+xml'], default: 'image/jpeg' },
  },
  { timestamps: true }
);

export default mongoose.model('Image', imageSchema);
