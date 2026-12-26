// Fills the database with realistic demo data for the Inizio marketplace.
//   node seed.js          writes the data
//   node seed.js --dry    only checks it, writes nothing
// Photos: put any .jpg or .png pictures of art supplies in a folder named seed-images (next to this file) and they
// are used for the listings. With no pictures, simple illustrated cards are generated instead.
// Safe to run again: it replaces only the demo users below and what they created.
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import Product from './models/Product.js';
import Image from './models/Image.js';
import Saved from './models/Saved.js';
import Swap from './models/Swap.js';
import Conversation from './models/Conversation.js';
import Message from './models/Message.js';
import Transaction from './models/Transaction.js';
import Report from './models/Report.js';
import { deleteProductData } from './routes/products.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const USER_PASSWORD = 'Inizio@123';
const ADMIN_PASSWORD = 'Admin@12345';
const DAY = 86400000;
const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * 3600000);

const USERS = [
  ['Inizio Admin', 'admin', 'admin@inizio.app', 'Kolkata', 'admin', 120],
  ['Riya Sen', 'riya_sen', 'riya@inizio.app', 'Kolkata', 'user', 90],
  ['Arjun Mehta', 'arjun_m', 'arjun@inizio.app', 'Pune', 'user', 80],
  ['Neha Kulkarni', 'neha_k', 'neha@inizio.app', 'Mumbai', 'user', 75],
  ['Karan Malhotra', 'karan_m', 'karan@inizio.app', 'Delhi', 'user', 60],
  ['Divya Iyer', 'divya_iyer', 'divya@inizio.app', 'Bengaluru', 'user', 52],
  ['Sameer Khan', 'sameer_k', 'sameer@inizio.app', 'Hyderabad', 'user', 40],
  ['Ananya Das', 'ananya_das', 'ananya@inizio.app', 'Kolkata', 'user', 33],
  ['Rohit Verma', 'rohit_v', 'rohit@inizio.app', 'Jaipur', 'user', 20],
];

// seller username, title, category, condition, price, area, description, swap?, days ago, status
const LISTINGS = [
  ['riya_sen', 'Winsor & Newton Winton oil colours, set of 10', 'Oil paints', 'Like new', 1450, 'Salt Lake', 'Ten 21 ml tubes, bought for a college course and used only twice. Includes titanium white, ultramarine, burnt sienna and cadmium yellow hue.', true, 3, 'available'],
  ['riya_sen', 'Round and flat brush set, 12 pieces', 'Brushes', 'Used', 450, 'Salt Lake', 'Synthetic bristles in good shape, sizes 0 to 12. Two flat brushes have a little paint at the base but work perfectly.', true, 9, 'available'],
  ['riya_sen', 'Daler-Rowney stretched canvas, 16 x 20 in, pack of 3', 'Canvas', 'New', 900, 'Salt Lake', 'Primed cotton canvas on wooden frames. Never opened, I changed to paper for my course.', false, 14, 'available'],
  ['riya_sen', 'Faber-Castell Albrecht Durer watercolour pencils, 24 shades', 'Pencils & charcoal', 'Used', 800, 'Salt Lake', 'Tin of 24, around 70 percent left. Great for travel sketching. Comes with a water brush.', true, 25, 'sold'],
  ['arjun_m', 'Camlin Artists acrylic colours, 20 ml x 12 tubes', 'Acrylic paints', 'Used', 520, 'Kothrud', 'Twelve tubes, most half full. Good for beginners. Two tubes (red, white) are nearly new.', true, 2, 'available'],
  ['arjun_m', 'Wooden tabletop easel', 'Easels & stands', 'Used', 700, 'Kothrud', 'Beech wood easel that folds flat. Holds canvases up to 24 inches tall. Small paint marks, solid joints.', true, 7, 'available'],
  ['arjun_m', 'Brustro Artists watercolour paper pad, A3, 300 gsm', 'Paper & sketchbooks', 'New', 650, 'Kothrud', 'Cold-pressed, 20 sheets, still sealed. Bought the wrong size.', false, 11, 'available'],
  ['arjun_m', 'Mixing palette and palette knife set', 'Other', 'Used', 180, 'Kothrud', 'Plastic palette with 16 wells and three steel palette knives. Cleaned and ready to use.', true, 18, 'available'],
  ['neha_k', 'Fabriano sketchbook, A4, 120 pages', 'Paper & sketchbooks', 'Like new', 380, 'Bandra', 'Only the first six pages used for pencil practice. Heavy paper that takes ink and light washes.', true, 1, 'available'],
  ['neha_k', 'Winsor & Newton Cotman watercolour tin, 14 half pans', 'Watercolours', 'Used', 1100, 'Bandra', 'Pocket tin with a folding mixing tray. Colours used about a quarter. No cracks or dried pans.', true, 5, 'available'],
  ['neha_k', 'Kolinsky-style sable round brushes, set of 5', 'Brushes', 'New', 1250, 'Bandra', 'Sizes 2, 4, 6, 8 and 10 with protective caps. Gifted but I paint only in acrylic.', true, 12, 'available'],
  ['neha_k', 'Air-dry clay, 1 kg, with 6 sculpting tools', 'Clay & sculpting', 'New', 320, 'Bandra', 'Sealed pack of white air-dry clay and a wooden and metal tool set.', true, 16, 'reserved'],
  ['karan_m', 'Staedtler Mars Lumograph pencils, 12 grades (6B to 4H)', 'Pencils & charcoal', 'Like new', 420, 'Lajpat Nagar', 'Tin of 12, each pencil used only a few times. Perfect for sketching and shading.', true, 4, 'available'],
  ['karan_m', 'Compressed charcoal sticks and kneaded eraser', 'Pencils & charcoal', 'New', 240, 'Lajpat Nagar', 'Box of 12 sticks in soft, medium and hard, plus two kneaded erasers and a blending stump.', false, 8, 'available'],
  ['karan_m', 'Studio floor easel, adjustable', 'Easels & stands', 'Used', 2600, 'Lajpat Nagar', 'Heavy H-frame easel for large canvases up to 5 feet. Crank lift works smoothly. Moving cities, so must go.', false, 20, 'available'],
  ['karan_m', 'Oil painting medium set: linseed oil, turpentine, dipper', 'Oil paints', 'Used', 350, 'Lajpat Nagar', 'Two 250 ml bottles about half full with a double dipper. Sealed lids, no leaks.', true, 30, 'available'],
  ['divya_iyer', 'Fevicryl acrylic colour kit, 15 shades with brushes', 'Acrylic paints', 'Like new', 480, 'Indiranagar', 'Used for one weekend workshop. All 15 bottles are nearly full and come with three brushes.', true, 2, 'available'],
  ['divya_iyer', 'Canson Mi-Teintes pastel paper, 20 assorted sheets', 'Paper & sketchbooks', 'New', 560, 'Indiranagar', 'A3 sheets in assorted earth tones. Sealed packet, stored flat.', true, 6, 'available'],
  ['divya_iyer', 'Gouache set, Winsor & Newton Designers, 10 tubes', 'Watercolours', 'Used', 1350, 'Indiranagar', 'Ten 14 ml tubes in primary and secondary colours. Great opaque finish for illustration work.', true, 13, 'available'],
  ['divya_iyer', 'Canvas boards, 12 x 12 in, pack of 6', 'Canvas', 'New', 420, 'Indiranagar', 'Acid-free primed boards that are good for practice and gifts. Packet unopened.', true, 22, 'available'],
  ['sameer_k', 'Pot belly watercolour brushes and mop set', 'Brushes', 'Used', 390, 'Banjara Hills', 'Six brushes including two mop brushes for washes. Bristles keep a sharp tip.', true, 3, 'available'],
  ['sameer_k', 'Oil pastels, Camel 50 shades', 'Pencils & charcoal', 'Like new', 360, 'Banjara Hills', 'Box of 50, a few lightly used. Smooth, rich colours for beginners.', true, 10, 'available'],
  ['sameer_k', 'Pocket easel and sketching stool', 'Easels & stands', 'Used', 950, 'Banjara Hills', 'Lightweight aluminium tripod easel with carry bag, plus a folding stool for outdoor sketching.', true, 15, 'sold'],
  ['ananya_das', 'Liquitex Basics acrylic, 118 ml x 6 tubes', 'Acrylic paints', 'New', 1650, 'Gariahat', 'Six large tubes in primary colours plus white and black. Unopened.', false, 1, 'available'],
  ['ananya_das', 'Hand-made cotton watercolour paper, 10 sheets', 'Paper & sketchbooks', 'New', 780, 'Gariahat', 'Deckle-edge sheets, 300 gsm, A4. Excellent for botanical painting.', true, 9, 'available'],
  ['ananya_das', 'Terracotta clay, 2 kg, plus wire cutters', 'Clay & sculpting', 'Used', 280, 'Gariahat', 'Soft terracotta wrapped in plastic with a cutting wire and loop tools.', true, 17, 'available'],
  ['rohit_v', 'Wood paint box with 2 trays', 'Other', 'Used', 850, 'Malviya Nagar', 'Beautiful small wooden studio box for tubes and brushes. Some wear on the corners.', true, 5, 'available'],
  ['rohit_v', 'Oil colour set by Brustro, 12 x 12 ml', 'Oil paints', 'Used', 560, 'Malviya Nagar', 'Student-grade set. About 60 percent left in each tube. Free linseed oil bottle included.', true, 12, 'available'],
  ['rohit_v', 'Miniature canvas panels, 4 x 4 in, pack of 12', 'Canvas', 'New', 260, 'Malviya Nagar', 'Tiny panels for practice studies and gifts. Unused, with a bundle wrap.', true, 24, 'available'],
];

const COLORS = { 'Oil paints': ['#8c3b2a', '#e3b04b'], 'Acrylic paints': ['#2c6e8f', '#f08a4b'], Watercolours: ['#4a8f8c', '#e9a8c0'], Brushes: ['#6b4f3a', '#c9a66b'], Canvas: ['#8a8f7a', '#efe6d2'], 'Paper & sketchbooks': ['#b8a98a', '#faf5e6'], 'Pencils & charcoal': ['#3f4651', '#c7ccd4'], 'Easels & stands': ['#7a5a3a', '#d8c4a0'], 'Clay & sculpting': ['#b2573a', '#e9c4a0'], Other: ['#5b6b73', '#d4dde0'] };
const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function card(title, category, variant) {
  const [a, b] = COLORS[category] || COLORS.Other;
  const words = title.split(' '), lines = [''];
  for (const w of words) { if ((lines.at(-1) + ' ' + w).trim().length > 26 && lines.length < 3) lines.push(w); else lines[lines.length - 1] = (lines.at(-1) + ' ' + w).trim(); }
  const text = lines.map((l, i) => `<text x="40" y="${360 + i * 34}" font-family="Arial,sans-serif" font-size="26" font-weight="600" fill="#2b1d16">${xml(l)}</text>`).join('');
  const shapes = variant % 2
    ? `<circle cx="300" cy="150" r="90" fill="${b}"/><circle cx="210" cy="190" r="60" fill="${a}" opacity=".85"/><circle cx="380" cy="210" r="48" fill="${a}" opacity=".55"/>`
    : `<rect x="90" y="70" width="170" height="170" rx="14" fill="${b}"/><rect x="210" y="110" width="180" height="150" rx="14" fill="${a}" opacity=".8"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="#f4efe6"/><rect x="20" y="20" width="440" height="300" rx="18" fill="#fbf8f1" stroke="${a}" stroke-opacity=".35"/>${shapes}<rect x="20" y="330" width="440" height="130" rx="18" fill="#fbf8f1" stroke="${a}" stroke-opacity=".35"/>${text}<text x="40" y="448" font-family="Arial,sans-serif" font-size="16" fill="${a}">${xml(category)}</text></svg>`);
}

function photoFiles() {
  const dir = path.join(here, 'seed-images');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort().map((f) => ({
    data: fs.readFileSync(path.join(dir, f)), contentType: /\.png$/i.test(f) ? 'image/png' : 'image/jpeg',
  }));
}

async function wipeDemoData() {
  const old = await User.find({ email: { $in: USERS.map((u) => u[2]) } }).select('_id');
  if (!old.length) return;
  const ids = old.map((u) => u._id);
  const products = await Product.find({ seller: { $in: ids } }).select('_id');
  await deleteProductData(products.map((p) => p._id));
  const convos = await Conversation.find({ $or: [{ buyer: { $in: ids } }, { seller: { $in: ids } }] }).select('_id');
  await Promise.all([
    Message.deleteMany({ conversation: { $in: convos.map((c) => c._id) } }),
    Conversation.deleteMany({ _id: { $in: convos.map((c) => c._id) } }),
    Saved.deleteMany({ user: { $in: ids } }),
    Swap.deleteMany({ $or: [{ owner: { $in: ids } }, { requester: { $in: ids } }] }),
    Transaction.deleteMany({ $or: [{ buyer: { $in: ids } }, { seller: { $in: ids } }] }),
    Report.deleteMany({ $or: [{ reporter: { $in: ids } }, { targetUser: { $in: ids } }] }),
    Image.deleteMany({ owner: { $in: ids } }),
    User.deleteMany({ _id: { $in: ids } }),
  ]);
}

async function main() {
  const dry = process.argv.includes('--dry');
  if (!dry) {
    if (!process.env.MONGO_URI) throw new Error('MONGO_URI is missing. Run this from the server folder that has your .env file.');
    await mongoose.connect(process.env.MONGO_URI);
    await wipeDemoData();
  }

  const photos = photoFiles();
  const hashUser = bcrypt.hashSync(USER_PASSWORD, 10), hashAdmin = bcrypt.hashSync(ADMIN_PASSWORD, 10);
  const users = {};
  const userDocs = USERS.map(([name, username, email, city, role, joinedDaysAgo], i) => {
    const d = new User({ name, username, email, city, role, password: role === 'admin' ? hashAdmin : hashUser,
      phone: '', lastActiveAt: ago(i < 7 ? i % 5 : 45), createdAt: ago(joinedDaysAgo), updatedAt: ago(1) });
    users[username] = d;
    return d;
  });

  const imageDocs = [], productDocs = [], bySeller = {};
  LISTINGS.forEach(([seller, title, category, condition, price, area, description, openToSwap, days, status], i) => {
    const count = 1 + (i % 3 === 0 ? 1 : 0);
    const ids = [];
    for (let k = 0; k < count; k++) {
      const photo = photos.length ? photos[(i + k) % photos.length] : { data: card(title, category, i + k), contentType: 'image/svg+xml' };
      const img = new Image({ owner: users[seller]._id, data: photo.data, contentType: photo.contentType, createdAt: ago(days) });
      imageDocs.push(img);
      ids.push(img._id);
    }
    const p = new Product({ seller: users[seller]._id, title, category, condition, price, city: USERS.find((u) => u[1] === seller)[3], area,
      description, openToSwap, status, images: ids, views: 12 + ((i * 37) % 140), createdAt: ago(days), updatedAt: ago(Math.max(0, days - 1)) });
    productDocs.push(p);
    (bySeller[seller] ||= []).push(p);
  });
  const prod = (title) => productDocs.find((p) => p.title.startsWith(title));

  const swapDocs = [], txDocs = [], saved = [], convoDocs = [], msgDocs = [], reports = [];
  const mkSwap = (want, offer, requester, status, message, days) => {
    const wanted = prod(want), offered = prod(offer);
    const s = new Swap({ product: wanted._id, owner: wanted.seller, requester: users[requester]._id, offeredProduct: offered._id, message, status, createdAt: ago(days), updatedAt: ago(Math.max(0, days - 1)) });
    swapDocs.push(s);
    return s;
  };
  mkSwap('Wooden tabletop easel', 'Faber-Castell Albrecht', 'riya_sen', 'rejected', 'Would you swap the easel for my watercolour pencils?', 20);
  mkSwap('Fabriano sketchbook', 'Compressed charcoal', 'karan_m', 'pending', 'I can offer a fresh box of charcoal sticks and erasers for your sketchbook.', 1);
  mkSwap('Fevicryl acrylic colour kit', 'Oil painting medium', 'karan_m', 'pending', 'Interested in your acrylic kit. I am offering oil painting medium in exchange.', 2);
  mkSwap('Air-dry clay', 'Pot belly watercolour', 'sameer_k', 'accepted', 'My brushes for your clay set? Happy to meet in Bandra.', 4);
  const done = mkSwap('Oil colour set by Brustro', 'Hand-made cotton', 'ananya_das', 'completed', 'Swapping paper for your oil colours, I am painting in oils this month.', 14);
  prod('Oil colour set by Brustro').status = 'sold'; prod('Hand-made cotton').status = 'sold';
  prod('Air-dry clay').status = 'reserved'; prod('Pot belly watercolour').status = 'reserved';

  const deal = (title, buyer, status, days, type = 'buy', swap) => {
    const p = prod(title);
    txDocs.push(new Transaction({ type, product: p._id, productTitle: p.title, price: p.price, buyer: users[buyer]._id, seller: p.seller, swap, status,
      completedAt: status === 'completed' ? ago(days) : undefined, createdAt: ago(days + 1), updatedAt: ago(days) }));
  };
  deal('Faber-Castell Albrecht', 'neha_k', 'completed', 22);
  deal('Pocket easel', 'divya_iyer', 'completed', 12);
  deal('Oil colour set by Brustro', 'ananya_das', 'completed', 14, 'swap', done._id);
  deal('Winsor & Newton Winton', 'sameer_k', 'requested', 1);
  deal('Camlin Artists acrylic', 'rohit_v', 'requested', 2);

  [['neha_k', 'Winsor & Newton Winton'], ['neha_k', 'Camlin Artists'], ['karan_m', 'Fabriano'], ['divya_iyer', 'Brustro Artists watercolour'],
   ['riya_sen', 'Liquitex'], ['sameer_k', 'Studio floor easel'], ['ananya_das', 'Staedtler']].forEach(([u, t], i) =>
    saved.push(new Saved({ user: users[u]._id, product: prod(t)._id, createdAt: ago(i + 1) })));

  const chat = (title, buyer, lines, days, unreadFor) => {
    const p = prod(title);
    const c = new Conversation({ product: p._id, buyer: users[buyer]._id, seller: p.seller, createdAt: ago(days), updatedAt: ago(days) });
    lines.forEach(([fromBuyer, text], i) => {
      const t = new Date(ago(days).getTime() + i * 25 * 60000);
      msgDocs.push(new Message({ conversation: c._id, sender: fromBuyer ? users[buyer]._id : p.seller, text, createdAt: t, updatedAt: t }));
      c.lastMessage = text.slice(0, 80); c.lastMessageAt = t;
    });
    if (unreadFor === 'seller') c.unreadSeller = 1; if (unreadFor === 'buyer') c.unreadBuyer = 1;
    convoDocs.push(c);
  };
  chat('Winsor & Newton Winton', 'sameer_k', [[true, 'Hi! I would like to buy "Winsor & Newton Winton oil colours, set of 10" for ₹1,450. Is it still available?'], [false, 'Hi Sameer, yes it is. I can do ₹1,350 if you pick it up in Salt Lake.'], [true, 'Does it include the white tube? I am in Hyderabad so I would need it shipped by courier.']], 1, 'seller');
  chat('Fabriano sketchbook', 'karan_m', [[true, 'Hello Neha, I sent you a swap request for the sketchbook.'], [false, 'Thanks Karan! Which pencil grades are in the charcoal box?'], [true, 'Soft, medium and hard sticks, plus kneaded erasers. Happy to send photos.']], 1, 'buyer');
  chat('Camlin Artists acrylic', 'rohit_v', [[true, 'Hi Arjun, are the red and white tubes really nearly new?'], [false, 'Yes, both barely used. I can send photos tonight.']], 2);
  chat('Studio floor easel', 'sameer_k', [[true, 'Is the easel still available, and can you deliver within Delhi?'], [false, 'Available. I can arrange a tempo for ₹400 inside Delhi.']], 6);

  reports.push(new Report({ reporter: users.rohit_v._id, product: prod('Studio floor easel')._id, targetUser: users.karan_m._id, reason: 'The price looks too high for a used easel and the photo is not of the actual item.', status: 'open', createdAt: ago(2) }));
  reports.push(new Report({ reporter: users.divya_iyer._id, product: prod('Compressed charcoal')._id, targetUser: users.karan_m._id, reason: 'Description says new but the photo shows an opened box.', status: 'resolved', adminNote: 'Seller confirmed the box is sealed and updated the photo.', createdAt: ago(10), updatedAt: ago(8) }));

  const all = [...userDocs, ...imageDocs, ...productDocs, ...swapDocs, ...txDocs, ...saved, ...convoDocs, ...msgDocs, ...reports];
  for (const d of all) await d.validate();
  console.log(`Data checked: ${userDocs.length} users, ${productDocs.length} listings, ${imageDocs.length} photos (${photos.length ? photos.length + ' from seed-images' : 'generated cards'}), ${swapDocs.length} swaps, ${txDocs.length} deals, ${convoDocs.length} chats, ${msgDocs.length} messages, ${reports.length} reports.`);
  if (dry) return;

  await User.insertMany(userDocs);
  await Image.insertMany(imageDocs);
  await Product.insertMany(productDocs);
  await Promise.all([Swap.insertMany(swapDocs), Transaction.insertMany(txDocs), Saved.insertMany(saved),
    Conversation.insertMany(convoDocs), Message.insertMany(msgDocs), Report.insertMany(reports)]);
  console.log(`\nDone.\n  Admin: admin@inizio.app / ${ADMIN_PASSWORD}\n  Users: riya@inizio.app (and arjun, neha, karan, divya, sameer, ananya, rohit @inizio.app) / ${USER_PASSWORD}`);
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e.message); process.exit(1); });
