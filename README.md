# AI Maternity Studio

Transform your everyday photos into beautiful, professional maternity portraits while preserving your unique identity.

## Features

- Upload photos via drag-and-drop or file picker
- Choose from 5 beautiful maternity studio styles
- AI-powered transformation with face identity preservation
- Download original and transformed photos
- Gallery view of all uploaded photos

## Tech Stack

**Backend:**
- FastAPI (Python)
- Pillow for image processing
- Replicate API for AI transformations (optional)

**Frontend:**
- React with TypeScript
- Tailwind CSS
- shadcn/ui components
- Lucide icons

## Getting Started

### Backend

```bash
cd maternity-backend
poetry install
poetry run fastapi dev app/main.py
```

The backend will run at http://localhost:8000

### Frontend

```bash
cd maternity-frontend
npm install
npm run dev
```

The frontend will run at http://localhost:5173

## Environment Variables

### Backend
- `REPLICATE_API_TOKEN` - (Optional) Replicate API key for real AI transformations. Without this, the app uses mock transformations.

### Frontend
- `VITE_API_URL` - Backend API URL (default: http://localhost:8000)

## Deployment

The app is deployed at:
- Frontend: https://maternity-photo-app-8b8lx09d.devinapps.com
- Backend: https://app-iyouxfvk.fly.dev

## License

MIT

---
*Last verified: February 2026*
