# Step 8: Deployment Guide (Cloud MySQL + Render + Vercel)

Follow these exact steps to take **Maati Ka Sweets & Snacks** live on the internet for your placement portfolio and real store orders.

---

## 1. Push Code to GitHub
```bash
git add .
git commit -m "Complete Maati Ka Sweets & Snacks full-stack platform"
git branch -M main
git remote add origin https://github.com/<your-username>/maati-ka-sweets.git
git push -u origin main
```

---

## 2. Cloud MySQL Database Setup (Aiven / Railway / TiDB Cloud)
1. Create a free Cloud MySQL 8 database instance (e.g., **Aiven MySQL** or **Railway MySQL** or **TiDB Serverless**).
2. Note your credentials:
   - `DB_HOST`
   - `DB_PORT` (usually `3306` or Aiven custom port)
   - `DB_USER`
   - `DB_PASSWORD`
   - `DB_NAME` (e.g. `maati_sweets`)
   - Set `DB_SSL=true` if your cloud host requires SSL.
3. Run the schema & initial seed remotely from your laptop inside `backend/`:
   ```bash
   # Temporarily point backend/.env to your cloud DB credentials, or pass inline:
   npm run db:init -- --reset
   ```

---

## 3. Deploy Express Backend on Render
1. Go to [Render](https://render.com) -> **New +** -> **Web Service** -> connect your GitHub repo.
2. Configure:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Add Environment Variables:
   - `PORT=5000`
   - `NODE_ENV=production`
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL=true`
   - `JWT_SECRET=<strong-random-string>`
   - `CORS_ORIGINS=https://<customer-app>.vercel.app,https://<admin-app>.vercel.app`
   - Optional (Step 6 Razorpay Live/Test): `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
4. Deploy and note your live API URL, e.g. `https://maati-ka-api.onrender.com`.
5. Verify `https://maati-ka-api.onrender.com/api/health` returns `{ "ok": true, "database": "connected" }`.

---

## 4. Deploy Customer Storefront on Vercel
1. Go to [Vercel](https://vercel.com) -> **Add New Project** -> select your GitHub repo.
2. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable:
   - `VITE_API_URL=https://maati-ka-api.onrender.com`
4. Deploy!

---

## 5. Deploy Admin Dashboard on Vercel (Separate Project)
1. Import the same GitHub repo as a second Vercel project.
2. Configure:
   - **Root Directory:** `admin`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable:
   - `VITE_API_URL=https://maati-ka-api.onrender.com`
4. Deploy and add both Vercel URLs to Render's `CORS_ORIGINS`.
