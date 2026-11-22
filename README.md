# Rural Emergency Ambulance Dispatch System (READS)

A modern, production-oriented emergency response and ambulance dispatch platform designed specifically to minimize emergency arrival times in rural and semi-urban regions through automated geospatial intelligence, vehicle capability triage, hospital capacity tracking, and predictive analytics.

---

## 🌟 Core Architecture & Key Features

### 1. Intelligent Ambulance Allocation Engine
- **Multi-Factor Scoring**: Evaluates candidate units based on:
  - Estimated travel time and driving distance (computed via OpenStreetMap / OSRM routing with geodesic fallback).
  - Emergency clinical severity (Level 1 Critical, Level 2 High, Level 3 Medium, Level 4 Low).
  - Vehicle medical capabilities (ALS vs. BLS vs. PTS; Ventilator, Defibrillator, Cardiac Monitor, Oxygen).
  - Operational readiness (Fuel level check, driver shift status).
- **Anti-Conflict Lock**: Strictly prevents assigning an already committed, busy, or maintenance vehicle to multiple active emergency calls.
- **Transparent Scoring Explanations**: Produces a full score breakdown explaining why a vehicle was selected.

### 2. Live Geospatial Tracking & Telemetry
- Interactive Leaflet-powered command-center map with distinct live status markers (Ambulances 🚑, Emergencies 🚨, Hospitals 🏥).
- Simulated GPS movement interpolation with realistic bearing, speed, and ETA recalculation.
- Real-time event notifications via WebSockets.

### 3. Hospital Capacity & Triage Recommendation
- Recommends nearest suitable healthcare facilities based on travel time, 24/7 ER availability, ICU surge capacity, catheterization labs, trauma centers, and burn units.
- Clearly designates simulated telemetry streams.

### 4. AI-Based Demand Forecasting (ML Pipeline)
- Complete Scikit-Learn `RandomForestRegressor` time-series forecasting model.
- Analyzes diurnal emergency peaks (morning rush, evening dusk) and meteorology (temperature, precipitation).
- Forecasts call load across the next 24 hours for proactive resource staging.

### 5. Multi-Role Workspaces
- **Administrator & Dispatcher**: Command center dashboard, emergency queue, intelligent allocation modal, live tracking, and analytics.
- **Ambulance Driver / Paramedic**: Mobile-ready responder UI with turn-by-turn navigation links, live GPS simulation, and milestone progression (`EN_ROUTE` -> `ARRIVED_SCENE` -> `PATIENT_ONBOARD` -> `RESOLVED`).
- **Hospital Triage**: Live bed & ICU capacity manager.

---

## 🚀 Quick Start Guide (macOS Local Run)

### Prerequisites
- Python 3.10+ (Tested on Python 3.14)
- Node.js 18+ and npm

### 1. Backend Setup & Seeding

```bash
cd backend

# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Seed realistic demo database (Users, Hospitals, Fleet, Emergencies)
PYTHONPATH=. python app/database/seed_data.py

# Start FastAPI server
PYTHONPATH=. uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The interactive OpenAPI / Swagger documentation will be available at:
👉 `http://localhost:8000/docs`

### 2. Frontend Setup

```bash
cd frontend

# Install packages
npm install

# Run Vite development server
npm run dev
```

Open your browser at:
👉 `http://localhost:3000`

---

## 🔑 Demo User Credentials

Use the built-in quick role switcher dropdown in the sidebar or log in using:

| Role | Email | Password | Responsibilities |
|---|---|---|---|
| **Administrator** | `admin@reads.org` | `admin123` | System oversight & full fleet control |
| **Dispatcher** | `dispatcher@reads.org` | `dispatch123` | Emergency intake, AI dispatch allocation |
| **Ambulance Driver** | `driver1@reads.org` | `driver123` | Paramedic responder UI, milestone tracking |
| **Hospital Operator** | `hospital@reads.org` | `hosp123` | Bed and ICU capacity updates |

---

## 🧪 Automated Testing

Run the automated pytest test suite covering allocation algorithms, duplicate assignment guards, hospital triage, and analytics:

```bash
PYTHONPATH=backend backend/venv/bin/pytest backend/tests/test_core.py
```

All 9 unit and integration tests validate the business logic, status transitions, and data integrity.
