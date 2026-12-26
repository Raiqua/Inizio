import mongoose from 'mongoose';

const ref = (name, required = true) => ({ type: mongoose.Schema.Types.ObjectId, ref: name, required, index: true });

const swapSchema = new mongoose.Schema(
  {
    product: ref('Product'),          // the item the requester wants
    owner: ref('User'),               // who owns it
    requester: ref('User'),           // who asks for the swap
    offeredProduct: ref('Product'),   // what the requester offers in return
    message: { type: String, default: '', trim: true, maxlength: 300 },
    status: { type: String, enum: ['pending', 'accepted', 'rejected', 'cancelled', 'completed'], default: 'pending' },
  },
  { timestamps: true }
);

export default mongoose.model('Swap', swapSchema);
