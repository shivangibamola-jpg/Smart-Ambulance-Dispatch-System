# Rural Emergency Ambulance Dispatch System (READS)

A production-oriented emergency response and ambulance dispatch platform designed to reduce ambulance arrival times across Indian rural, semi-urban, and urban regions through multi-provider geospatial intelligence, automated vehicle capability triage, real-time GPS navigation, geofencing, and predictive analytics.

---

## Key Architecture & Features

### 1. Multi-Provider Map, Geocoding & Routing Engine
- **OpenStreetMap + OSRM (Default, Zero API Key Required)**: Real global road network data, Nominatim forward/reverse geocoding, and OSRM route geometry with alternative routes.
- **Mapbox Platform (Optional)**: High-DPI custom styles (`Streets`, `Satellite`, `Navigation Day/Night`, `Dark`), Mapbox Geocoding v5, and live traffic-aware `driving-traffic` directions.
- **Google Maps Platform (Optional)**: Interactive Google Maps JS renderer, global Geocoding API, and live traffic-adjusted Directions (`duration_in_traffic`).
- **Standardized Provider Interface & Automatic Fallback**: Admin UI (`/settings`) switches the active backend & frontend provider live and automatically falls back if a provider key is missing or unreachable.

### 2. Intelligent Ambulance Allocation Engine
- Evaluates available fleet units using driving travel time, clinical severity (Critical / High / Medium / Low), vehicle life-support capabilities (ALS / BLS / PTS, Ventilator, Defibrillator, Cardiac Monitor, Oxygen), and operational readiness.
- Prevents double assignment via strict status locking and produces transparent scoring breakdowns.

### 3. Real-Time GPS Navigation, Geofencing & Public Tracking
- **Smartphone GPS & Demo Mode**: Mobile-friendly Driver Responder UI (`/driver`) streaming live `navigator.geolocation` coordinates or road-interpolated demo steps.
- **Voice Turn-by-Turn Guidance**: Web Speech API audio prompts and synthesizer chimes on upcoming turns.
- **100m Geofencing Auto-Arrival**: Automatically updates status to `ARRIVED_SCENE` / `ARRIVED_HOSPITAL` and broadcasts real-time WebSocket alerts.
- **SMS / WhatsApp Public Tracking Link**: One-click shareable `/track/:token` page for callers without requiring login.

### 4. Hospital Triage & AI Demand Forecasting
- Recommends receiving hospitals by ETA, ER availability, ICU capacity, trauma center, cardiac care, and burn unit facilities.
- Scikit-Learn `RandomForestRegressor` pipeline forecasting 24-hour emergency call demand.

---

## Local Development (macOS / Linux)

### Prerequisites
- Python 3.10+ (Tested on Python 3.14)
- Node.js 18+ and npm

### 1. Backend Setup & Seeding

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Copy and optionally customize environment variables
cp .env.example .env

# Seed database (Indian dispatch team, hospitals, ambulances, emergencies)
PYTHONPATH=. python app/database/seed_data.py

# Start FastAPI server
PYTHONPATH=. uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Interactive OpenAPI docs: `http://localhost:8000/docs`

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 3000
```

Open `http://localhost:3000`

---

## Docker Production Deployment

Build and launch PostgreSQL/PostGIS, FastAPI backend, and Nginx-served React frontend:

```bash
# Optional: pass MAP_PROVIDER, MAPBOX_ACCESS_TOKEN, GOOGLE_MAPS_API_KEY in .env
docker compose up --build -d
```

- Application UI: `http://localhost:3000`
- Backend API & Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/health`

---

## Demo User Credentials

| Role | Name | Email | Password |
|---|---|---|---|
| **Administrator** | Rajesh Sharma | `admin@reads.org` | `admin123` |
| **Dispatcher** | Priya Nair | `dispatcher@reads.org` | `dispatch123` |
| **Ambulance Driver** | Vikram Singh | `driver1@reads.org` | `driver123` |
| **Hospital Operator** | Dr. Kavita Rao | `hospital@reads.org` | `hosp123` |

---

## Automated Testing

Run the full backend test suite (core dispatch, hospital triage, GPS telemetry, geofencing, public tracking, and multi-provider maps):

```bash
PYTHONPATH=backend backend/venv/bin/pytest backend/tests/ -v
```
