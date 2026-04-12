# Frontend Detailed Project Documentation

## 1. Project overview

The frontend application is the user-facing interface of the Smart Food Label Analyzer platform.

It is responsible for:

1. Collecting user input from food labels.
2. Sending requests to backend analysis APIs.
3. Displaying ingredient-level and product-level model output.
4. Supporting data quality workflows by allowing unknown ingredient submissions and user-verified corrections.

Tech stack:

- React (UI)
- Vite (build and development server)
- REST API communication to FastAPI backend

## 2. Frontend objectives

The frontend is designed to make model outputs understandable and actionable for users by:

1. Keeping input modes simple (text, ingredient list, image).
2. Showing structured analysis results clearly.
3. Highlighting risks, evidence, and overall health status.
4. Enabling users to contribute corrected ingredient knowledge.

## 3. User input modes and model interaction

### Mode A: Analyze full label text

1. User pastes label text.
2. Frontend sends text to backend endpoint.
3. Backend parses ingredient candidates and evaluates risk.
4. Frontend renders risk and health outputs.

### Mode B: Analyze ingredient list

1. User pastes explicit ingredient list.
2. Frontend sends list payload for direct parsing and scoring.
3. Backend returns ingredient-wise and product-wise result.
4. Frontend displays final report.

### Mode C: Analyze product image

1. User uploads image.
2. Frontend sends image to backend.
3. Backend runs OCR, parses extracted text, and performs analysis.
4. Frontend displays OCR-derived ingredient report with risk outputs.

## 4. End-to-end frontend to model flow

1. Input capture in UI.
2. Request validation in frontend.
3. API request to backend analyze endpoint.
4. Backend inference and evidence mapping.
5. Structured JSON response to frontend.
6. Result rendering:
   - Ingredient-level details
   - Product-level health status
   - Disease evidence by compound
7. Optional feedback actions:
   - Unknown ingredient submission
   - User-verified entry save

## 5. API integration surface

Frontend integrates with these backend routes:

- GET /health
- POST /analyze-text
- POST /analyze-ingredients
- POST /analyze-image
- POST /unknown-entries
- POST /dataset/user-verified-entries

Admin flows can use:

- GET /admin/unknown-entries
- POST /admin/unknown-entries/{entry_id}/review

## 6. Result data shown to users

Typical output sections displayed by frontend:

1. Extracted/identified ingredients.
2. Ingredient-level risk interpretation.
3. Product-level assessment:
   - health_status
   - possible_diseases
   - disease_evidence_by_compound
4. Explanatory health effect notes.

## 7. Unknown ingredient and user verification workflows

### Unknown ingredient submission

1. User notices unknown ingredient in results.
2. User submits unknown entries.
3. Frontend sends payload to /unknown-entries.
4. Backend queues entries for admin review.

### User-verified direct save

1. User edits detected unknown ingredient details.
2. Required fields: ingredient, risk, function.
3. Optional field: code.
4. Frontend sends structured list to /dataset/user-verified-entries.
5. Backend stores non-duplicate verified rows for future retraining.

## 8. Environment configuration

Frontend runtime configuration:

- VITE_API_BASE: backend base URL used by all API calls.

Local example:

VITE_API_BASE=http://127.0.0.1:8000

Production example:

VITE_API_BASE=https://your-render-backend-service.onrender.com

## 9. Build and run process

Local development:

1. Install packages with npm install.
2. Configure .env with VITE_API_BASE.
3. Run npm run dev.

Production build:

1. Run npm run build.
2. Deploy generated dist output.

## 10. Deployment architecture

Recommended deployment target: Vercel.

Deployment summary:

1. Keep frontend in a dedicated frontend repository.
2. Import repository in Vercel.
3. Use Vite preset.
4. Configure build command and output directory.
5. Set VITE_API_BASE to backend Render URL.
6. Use vercel.json for SPA route rewrites.

## 11. Error handling expectations

Frontend should gracefully handle:

1. Backend unavailable or timeout.
2. OCR extraction failures for low-quality images.
3. Partial analysis outputs.
4. Validation failures for unknown/user-verified entry submissions.

## 12. Security and operational notes

1. Do not expose backend admin keys in frontend code.
2. Use environment variables for base URLs and deployment settings.
3. Restrict CORS origins on backend to approved frontend domains.
4. Validate uploaded file size/type before sending to backend.

## 13. How this frontend supports model improvement

The frontend is not only a consumer of predictions. It actively improves the model lifecycle by:

1. Capturing real-world unknown ingredients.
2. Allowing user-corrected ingredient metadata.
3. Feeding curated data loops used in backend retraining jobs.

This closes the loop between model inference and dataset enrichment.
