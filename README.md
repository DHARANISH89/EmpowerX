# EmpowerX ASL Recognition

EmpowerX is a full-stack accessibility project for American Sign Language recognition and related assistive features. It includes a FastAPI backend, a React frontend, model inference utilities, and an optional blockchain subscription module.

The main workflow is:

1. The frontend captures webcam frames.
2. Frames are sent to the backend through HTTP or WebSocket endpoints.
3. The backend extracts hand landmarks and runs the recognition model.
4. The predicted label and confidence score are returned to the frontend.

## Features

- Real-time sign language translation through a WebSocket stream
- REST API endpoints for authentication, translation, speech, and object discovery
- React + Vite frontend for the user interface
- MediaPipe-style hand landmark preprocessing
- Model loading support for TFLite, ONNX, and PyTorch checkpoints
- PostgreSQL and Redis support for backend services
- Optional smart contract module for subscription handling

## Project Structure

```text
asl_recognition2/
|-- backend/          FastAPI application, API routes, services, database code
|-- frontend/         React + Vite web application
|-- inference/        Landmark extraction, sequence buffer, and model loaders
|-- models/           Runtime model files and labels
|-- blockchain/       Smart contract, deployment scripts, and tests
|-- utils/            Shared utility code
|-- requirements.txt  Root Python dependencies
`-- README.md         Project documentation
```

## Requirements

- Python 3.10 or newer
- Node.js 18 or newer
- npm
- PostgreSQL and Redis, or Docker for running them locally

For model inference, install the runtime that matches your model format:

- PyTorch for `.pth` files
- TensorFlow or `tflite-runtime` for `.tflite` files
- ONNX Runtime for `.onnx` files

## Backend Setup

From the project root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

If you want to install only the backend dependencies, use:

```powershell
cd backend
pip install -r requirements.txt
```

Create the backend environment file:

```powershell
cd backend
copy .env.template .env
```

Review `.env` and update values such as `SECRET_KEY`, `DATABASE_URL`, `REDIS_URL`, and CORS origins if needed.

Start PostgreSQL and Redis with Docker:

```powershell
cd backend
docker-compose up -d
```

Run database migrations:

```powershell
cd backend
alembic upgrade head
```

Start the backend:

```powershell
cd backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Useful backend URLs:

- API docs: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- Health check: `http://localhost:8000/health`

## Frontend Setup

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

## Model Files

Place runtime model files in the `models/` directory.

Common filenames supported by the project:

```text
models/sign_model.tflite
models/model.tflite
models/model.onnx
models/model.pth
models/best_model.pth
models/labels.json
```

The backend configuration defaults to:

```text
TFLITE_MODEL_PATH=../models/sign_model.tflite
TFLITE_LABELS_PATH=../models/labels.json
```

If your model uses a different name, either rename the file or update the backend `.env` file.

Expected sign recognition model input:

| Property | Value |
| --- | --- |
| Input shape | `(batch, 30, 63)` |
| Input type | `float32` |
| Sequence length | 30 frames |
| Landmark vector | 21 hand points x 3 coordinates |
| Output shape | `(batch, number_of_classes)` |

## API Overview

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health check |
| `POST` | `/api/v1/auth/register` | Create a user account |
| `POST` | `/api/v1/auth/login` | Log in and receive tokens |
| `POST` | `/api/v1/auth/refresh` | Refresh an access token |
| `POST` | `/api/v1/auth/logout` | Log out |
| `GET` | `/api/v1/auth/me` | Get the current user profile |
| `POST` | `/api/v1/translation/` | Translate sign input |
| `POST` | `/api/v1/speech/` | Transcribe speech input |
| `POST` | `/api/v1/discover/` | Detect objects |
| `WS` | `/api/v1/ws/translation` | Real-time translation stream |

## Running Tests

Backend tests:

```powershell
cd backend
pytest
```

Frontend lint:

```powershell
cd frontend
npm run lint
```

Frontend build:

```powershell
cd frontend
npm run build
```

Blockchain tests:

```powershell
cd blockchain
npm install
npm test
```

## Troubleshooting

If the backend cannot connect to PostgreSQL or Redis, confirm Docker services are running:

```powershell
cd backend
docker-compose ps
```

If the frontend cannot reach the backend, check that:

- The backend is running on `http://localhost:8000`
- The frontend is running on `http://localhost:5173`
- `CORS_ORIGINS` in `backend/.env` includes the frontend URL

If model inference fails, check that:

- The model file exists in `models/`
- `models/labels.json` exists
- The configured model path in `backend/.env` matches the actual file
- The required runtime package is installed for your model format

## Development Notes

- Keep generated files such as `node_modules/`, build output, caches, and large model checkpoints out of Git unless they are intentionally required.
- Use `models/` for files loaded by the running backend.
- Use `inference/` for shared preprocessing and model-loading code.
- Use `backend/app/services/` for backend business logic.
