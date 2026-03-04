# Frontend Deployment (Vercel)

## Local

```bash
npm install
npm run dev
```

Set API URL in `.env`:

```bash
VITE_API_BASE=http://127.0.0.1:8000
```

## Vercel

1. Create a **separate frontend Git repository** using this `frontend/` folder content only.
2. Import that frontend repository in Vercel.
3. Framework preset: **Vite**.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Add environment variable:

```bash
VITE_API_BASE=https://your-render-service.onrender.com
```

`vercel.json` is included for SPA rewrites.
