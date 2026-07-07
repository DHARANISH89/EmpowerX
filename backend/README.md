# EmpowerX Backend

> Production-ready FastAPI backend for the EmpowerX accessibility platform.

## Quick Start

### Prerequisites
- Python 3.10+
- PostgreSQL 16+ (or Docker)
- Redis 7+ (or Docker)

### 1 — Start services with Docker

```powershell
docker-compose up -d
```

### 2 — Set up Python environment

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 3 — Configure environment

```powershell
copy .env.template .env
# Edit .env with your settings (SECRET_KEY, etc.)
```

### 4 — Run database migrations

```powershell
alembic upgrade head
```

### 5 — Start the server

```powershell
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc
- **Health Check**: http://localhost:8000/health

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |
| POST | `/api/v1/auth/register` | User registration |
| POST | `/api/v1/auth/login` | User login → JWT tokens |
| POST | `/api/v1/auth/refresh` | Refresh access token |
| POST | `/api/v1/auth/logout` | Blacklist token |
| GET | `/api/v1/auth/me` | Current user profile |
| POST | `/api/v1/translation/` | Sign language → text |
| POST | `/api/v1/speech/` | Speech → text |
| POST | `/api/v1/discover/` | Object detection |
| WS | `/ws/translation` | Real-time translation stream |

## Project Structure

```
backend/
├── app/
│   ├── api/v1/          # Route handlers
│   ├── models/          # SQLAlchemy ORM models
│   ├── schemas/         # Pydantic request/response schemas
│   ├── services/        # Business logic & ML inference
│   ├── core/            # Config, security, dependencies
│   └── db/              # Database & Redis connections
├── alembic/             # Database migrations
├── docker-compose.yml   # PostgreSQL + Redis
├── requirements.txt
└── .env.template
```
