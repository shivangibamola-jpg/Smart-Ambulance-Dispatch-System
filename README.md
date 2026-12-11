# Smart Ambulance

🚑 🏥 🚨 🚑

**A Smarter Approach to Emergency Medical Transportation**

*Every second matters. Every connection counts.*

![Status](https://img.shields.io/badge/Status-In%20Development-e63946?style=flat-square)
![Domain](https://img.shields.io/badge/Domain-Healthcare-f08080?style=flat-square)

---

## 🚑 About the Project

Smart Ambulance is a real-time emergency response platform that helps users locate nearby ambulances, track their live locations, and access navigation through interactive maps.

The project focuses on making emergency medical transportation more accessible, particularly in rural and underserved areas, by connecting patients, ambulance drivers, dispatch teams, and hospitals through one platform.

It combines GPS tracking, mapping services, intelligent ambulance allocation, and predictive analytics to improve emergency coordination.

## 🏥 Key Features

- 🚑 **Live Ambulance Tracking:** Monitor ambulance locations and movement through interactive maps with live GPS updates.
- 📍 **Location-Based Discovery:** Find nearby ambulances using geographical coordinates.
- 🚨 **Smart Ambulance Allocation:** Identify suitable ambulances based on emergency severity, distance, availability, and medical equipment.
- 🗺️ **Interactive Maps & Navigation:** Support OpenStreetMap, Mapbox, and Google Maps for location search and route planning.
- 🏥 **Hospital Coordination:** Recommend hospitals based on arrival time, emergency room availability, ICU capacity, and medical facilities.
- 📊 **Predictive Insights:** Use machine learning to forecast emergency call demand and improve resource planning.

## 🩺 Key Architecture & Technical Features

### 1. Mapping, Geocoding & Routing

The application supports three mapping providers:

**OpenStreetMap + OSRM (Default)**
- Global road network data.
- Nominatim for forward and reverse geocoding.
- OSRM for route planning and alternative routes.
- No paid API key required.

**Mapbox (Optional)**
- Custom map styles: Streets, Satellite, Navigation Day/Night, and Dark.
- Mapbox Geocoding v5.
- Traffic-aware driving directions.

**Google Maps (Optional)**
- Interactive Google Maps interface.
- Global geocoding.
- Traffic-adjusted directions using `duration_in_traffic`.

The active provider can be changed from the `/settings` page. Automatic fallback handling is also included if a provider is unavailable or its API key is missing.

### 2. Ambulance Allocation

The system evaluates available ambulances using:

- Driving distance and estimated travel time.
- Emergency severity: Critical, High, Medium, and Low.
- Medical equipment such as ventilators, defibrillators, cardiac monitors, and oxygen.
- Vehicle capabilities: ALS, BLS, and PTS.
- Ambulance availability and operational readiness.

It also prevents double assignments and provides transparent allocation scores.

### 3. GPS Navigation & Public Tracking

**Driver Interface (`/driver`)**

- Mobile-friendly driver dashboard.
- Live GPS tracking using `navigator.geolocation`.
- Demo mode with simulated road-based movement.
- Voice-based turn-by-turn navigation using the Web Speech API.

**Automatic Arrival Detection**

A 100-metre geofence detects when an ambulance reaches its destination and automatically updates its status to `ARRIVED_SCENE` or `ARRIVED_HOSPITAL`.

Real-time updates are communicated through WebSockets.

**Public Tracking (`/track/:token`)**

Callers can receive a shareable tracking link through SMS or WhatsApp and follow ambulance movement without logging in.

### 4. Hospital Triage & Demand Forecasting

The system recommends hospitals by considering:

- Estimated arrival time.
- Emergency room availability.
- ICU capacity.
- Trauma centre facilities.
- Cardiac care and burn treatment facilities.

A machine learning pipeline using Scikit-learn's `RandomForestRegressor` also forecasts emergency call demand over the next 24 hours.

## 🛠️ Technology Stack

| Area | Technologies |
|---|---|
| Backend | Python, FastAPI |
| Frontend | React, JavaScript |
| Database | PostgreSQL, PostGIS |
| Maps | OpenStreetMap, OSRM, Mapbox, Google Maps |
| Geocoding | Nominatim, Mapbox, Google Maps |
| Real-Time Updates | WebSockets |
| Navigation | GPS, Web Speech API |
| Machine Learning | Scikit-learn, RandomForestRegressor |
| Deployment | Docker, Docker Compose, Nginx |

## 💻 Running the Project Locally

### Prerequisites

- Python 3.10 or later (tested with Python 3.14).
- Node.js 18 or later.
- npm.

### 1. Backend Setup

```bash
cd backend

python3 -m venv venv
source venv/bin/activate

pip install -r requirements.txt

cp .env.example .env

# Seed the database
PYTHONPATH=. python app/database/seed_data.py

# Start the backend server
PYTHONPATH=. uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Backend API documentation: `http://localhost:8000/docs`

### 2. Frontend Setup

Open another terminal:

```bash
cd frontend

npm install

npm run dev -- --host 127.0.0.1 --port 3000
```

Open the application at `http://localhost:3000`.

## 🐳 Docker Deployment

The application supports Docker deployment with PostgreSQL/PostGIS, FastAPI, and an Nginx-served React frontend.

```bash
docker compose up --build -d
```

Optional mapping configuration can be added to your `.env` file:

```env
MAP_PROVIDER=
MAPBOX_ACCESS_TOKEN=
GOOGLE_MAPS_API_KEY=
```

Once running, access the services:

| Service | URL |
|---|---|
| Application | `http://localhost:3000` |
| Backend API | `http://localhost:8000/docs` |
| Health Check | `http://localhost:8000/health` |

## 📁 Project Structure

```text
Smart-Ambulance-Dispatch-System/
│
├── .vscode/
│   ├── extensions.json
│   ├── launch.json
│   └── settings.json
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── endpoints/
│   │   │       ├── ambulances.py
│   │   │       ├── analytics.py
│   │   │       ├── auth.py
│   │   │       ├── dispatch.py
│   │   │       ├── driver.py
│   │   │       ├── emergencies.py
│   │   │       ├── hospitals.py
│   │   │       ├── rider.py
│   │   │       ├── routes.py
│   │   │       └── settings.py
│   │   │
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   └── security.py
│   │   │
│   │   ├── database/
│   │   │   ├── seed_data.py
│   │   │   └── session.py
│   │   │
│   │   ├── dispatch/
│   │   │   └── engine.py
│   │   │
│   │   ├── ml/
│   │   │   └── emergency_model.py
│   │   │
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   └── all_models.py
│   │   │
│   │   ├── schemas/
│   │   │   └── all_schemas.py
│   │   │
│   │   ├── services/
│   │   │   ├── map_providers/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── base.py
│   │   │   │   ├── google_maps.py
│   │   │   │   ├── manager.py
│   │   │   │   ├── mapbox.py
│   │   │   │   └── osm_osrm.py
│   │   │   │
│   │   │   ├── geofence.py
│   │   │   ├── gps_simulator.py
│   │   │   ├── hospital_engine.py
│   │   │   ├── routing.py
│   │   │   └── websocket_manager.py
│   │   │
│   │   └── main.py
│   │
│   ├── tests/
│   │   ├── test_enhancements.py
│   │   └── test_multi_provider_maps.py
│   │
│   ├── .env.example
│   ├── Dockerfile
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── DispatchModal.tsx
│   │   │   ├── DispatcherTrackingDrawer.tsx
│   │   │   └── ShareTrackingModal.tsx
│   │   │
│   │   ├── context/
│   │   │   └── AuthContext.tsx
│   │   │
│   │   ├── layouts/
│   │   │   └── AppLayout.tsx
│   │   │
│   │   ├── maps/
│   │   │   ├── GoogleMapRenderer.tsx
│   │   │   └── LiveMap.tsx
│   │   │
│   │   ├── pages/
│   │   │   ├── AnalyticsPage.tsx
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── DriverPage.tsx
│   │   │   ├── EmergenciesPage.tsx
│   │   │   ├── FleetPage.tsx
│   │   │   ├── HospitalsPage.tsx
│   │   │   ├── LoginPage.tsx
│   │   │   ├── NewEmergencyPage.tsx
│   │   │   ├── PublicTrackingPage.tsx
│   │   │   ├── SettingsPage.tsx
│   │   │   ├── TrackingPage.tsx
│   │   │   └── UserRiderPage.tsx
│   │   │
│   │   ├── services/
│   │   │   ├── api.ts
│   │   │   └── ws.ts
│   │   │
│   │   ├── types/
│   │   │   └── index.ts
│   │   │
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   │
│   ├── Dockerfile
│   ├── index.html
│   ├── nginx.conf
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── .gitignore
├── docker-compose.yml
└── README.md
```





## 🔐 Demo Login Credentials

| Role | Name | Email | Password |
|---|---|---|---|
| User | Amitabh Kulkarni | `user@reads.org` | `user123` |
| Driver | Vikram Singh | `driver1@reads.org` | `driver123` |

These accounts are intended for local testing only.

## 🧪 Automated Testing

The backend test suite covers ambulance allocation, hospital triage, GPS telemetry, geofencing, public tracking, and mapping providers.

Run the tests using:

```bash
PYTHONPATH=backend backend/venv/bin/pytest backend/tests/ -v
```

## 🌷 Future Scope

- AI-based emergency prioritization.
- Improved ambulance demand prediction.
- Expanded hospital network integration.
- More efficient route optimization.
- Wider deployment across rural and urban regions.

## 📌 Project Status

Currently under development.

## About the Author

**Shivangi Bamola**

B.Tech | Artificial Intelligence & Data Science

🚑 🏥 

*Every second matters. Every connection counts.*
