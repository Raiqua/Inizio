# Inizio: art supply marketplace (buy, sell, swap, chat, admin)
React + Tailwind client, Node + Express + Mongoose server, MongoDB Atlas. Photos are stored in the database. The look follows the original Inizio site (Georgia font, sage green, scrolling picture strip, green footer).

## Run locally
1. server: copy `.env.example` to `.env`, set MONGO_URI (database name `inizio`) and JWT_SECRET. Then `npm install`, `node seed.js --dry`, `node seed.js`, `npm start`.
2. client (another terminal): `npm install`, `npm run dev`, open http://localhost:5173

## Demo logins (from seed.js)
- Admin: admin@inizio.app / Admin@12345
- Users: riya@inizio.app (also arjun, neha, karan, divya, sameer, ananya, rohit @inizio.app) / Inizio@123

## Deploy
- Render (root `server`, start `npm start`): MONGO_URI, JWT_SECRET, CLIENT_URL = Vercel address (no trailing slash).
- Vercel (root `client`): VITE_API_URL = https://YOUR-RENDER-ADDRESS/api, then redeploy.
- Atlas Network Access must allow 0.0.0.0/0.
