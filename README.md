# Smart Ambulance

Smart Ambulance is a real time emergency response platform that helps users locate nearby ambulances, track their live locations, and access navigation through interactive maps. Using geolocation and mapping technologies, it aims to improve ambulance accessibility, coordination, and emergency response efficiency.

&#x20;  🚑  🏥  🚨  🚑&#x20;

---

## 🚑 About the Project

Smart Ambulance is a technology-driven emergency response platform designed to improve ambulance accessibility, real-time tracking, and emergency coordination, particularly in rural and underserved areas.

By combining geolocation, intelligent mapping, and data-driven technologies, the platform aims to connect patients, ambulance services, and healthcare facilities through a centralized emergency response system.

## 🏥 Key Features

- 🚑 **Live Ambulance Tracking** — Monitor ambulance locations through interactive maps.
- 📍 **Location-Based Discovery** — Identify nearby ambulances using geographical coordinates.
- 🚨 **Smart Allocation** — Support ambulance selection based on proximity and availability.
- 🗺️ **Route Navigation** — Navigation support through Google Maps and Apple Maps.
- 🏥 **Hospital Coordination** — Support connectivity between ambulances and healthcare facilities.
- 📊 **Predictive Insights** — Explore data-driven approaches to emergency resource planning.

## 🩺 Technology Stack

- Artificial Intelligence & Machine Learning
- GPS and Geolocation Services
- Mapping and Navigation APIs
- Frontend Development
- Backend and Database Technologies

## 🏥  Project Vision

To make emergency medical transportation more accessible, connected, and efficient by leveraging technology to bridge the gap between emergencies and timely medical assistance.

## 🚑 Future Scope

- AI-based emergency prioritization.
- Predictive ambulance demand analysis.
- Hospital network integration.
- Intelligent route optimization.
- Scalable emergency response infrastructure.

## 📌 Project Status

Currently under development.

## About the Author

**Shivangi Bamola**

B.Tech | Artificial Intelligence & Data Science

🚑  Every second matters. Every connection counts. 🚑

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

## ## Demo Login Credentials

| Role | Name | Email | Password |
|---|---|---|---|
| User | Amitabh Kulkarni | `user@reads.org` | `user123` |
| Driver | Vikram Singh | `driver1@reads.org` | `driver123` |

---

## Automated Testing

Run the full backend test suite (core dispatch, hospital triage, GPS telemetry, geofencing, public tracking, and multi-provider maps):

```bash
PYTHONPATH=backend backend/venv/bin/pytest backend/tests/ -v
```
