# Smart Food Label Analyzer Frontend

This frontend is a Vite + React web application for the Smart Food Label Analyzer system.

It allows users to:

1. Submit food labels as plain text, ingredient list text, or product image.
2. Send inputs to backend analysis APIs.
3. View model-generated ingredient risk analysis and product-level assessment.
4. See evidence-based health-effect and possible disease mapping.
5. Submit unknown ingredients for admin review.
6. Save user-verified ingredient rows directly into the verified dataset endpoint.

## Core frontend role in the project

The frontend is the user interaction layer for the full ML pipeline:

1. Captures user input.
2. Calls backend endpoints.
3. Displays structured results from the model.
4. Supports continuous data-improvement flows (unknown review and user-verified save).

## Quick local setup

From the `frontend/` folder:

```bash
npm install
npm run dev
```

Create `.env` and configure:

```bash
VITE_API_BASE=http://127.0.0.1:8000
```

## Expected backend connection

The frontend expects the backend service to be running and reachable at `VITE_API_BASE`.

Typical backend endpoints used by frontend flows:

- `POST /analyze-text`
- `POST /analyze-ingredients`
- `POST /analyze-image`
- `POST /unknown-entries`
- `POST /dataset/user-verified-entries`
- `GET /health`

## Analysis flow seen by users

1. User provides label input (text/list/image).
2. Frontend sends request to analysis endpoint.
3. Backend extracts ingredients (OCR and parser when needed).
4. Backend runs model and rule checks.
5. Frontend receives:
	- Ingredient-level risk details
	- Product-level health status
	- Disease evidence mapping by compound
6. Frontend renders a clear report for users.

## Deployment on Vercel

1. Create a separate frontend repository with only the `frontend/` content.
2. Import repository in Vercel.
3. Use framework preset: `Vite`.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Add environment variable:

```bash
VITE_API_BASE=https://your-render-backend-service.onrender.com
```

SPA rewrite behavior is handled by `vercel.json`.

## Documentation

For complete project-level frontend documentation, architecture, and detailed step-by-step model interaction from UI to backend, see `description.md` in this folder.
