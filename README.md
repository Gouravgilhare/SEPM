# SEPM – Human Activity Detection (Full Stack)

Monorepo with:
- `frontend/`: Vite + React dashboard (face recognition + pose detection)
- `backend/`: Node.js + Express + MongoDB (MVC APIs)

## Run with Docker Compose (recommended)

Prereqs: Docker Desktop (includes `docker compose`).

```bash
docker compose up --build
```

URLs:
- Frontend: http://localhost:5173
- Backend health: http://localhost:5000/api/health
- MongoDB (for Compass): mongodb://localhost:27017

## Run without Docker (local dev)

### Backend
Create `backend/.env` from `backend/.env.example` and set `MONGO_URI`.

```bash
cd backend
npm install
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## GitHub (centralized repo)

From the project root:

```bash
git init
git add .
git commit -m "Initial commit"

# create a repo on GitHub, then:
git remote add origin <YOUR_GITHUB_REPO_URL>
git branch -M main
git push -u origin main
```
