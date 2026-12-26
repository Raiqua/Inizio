import { Router } from 'express';
import Image from '../models/Image.js';
import { validId } from '../utils/helpers.js';

const router = Router();

router.get('/:id', async (req, res) => {
  if (!validId(req.params.id)) return res.status(404).end();
  const img = await Image.findById(req.params.id);
  if (!img) return res.status(404).end();
  res.set({
    'Content-Type': img.contentType || 'image/jpeg',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    'Cache-Control': 'public, max-age=31536000, immutable',
    // the website and the API are on different addresses, so allow showing the photo there
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
  res.send(img.data);
});

export default router;
