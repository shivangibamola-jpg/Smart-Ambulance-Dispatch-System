# 🚑 Smart Ambulance Dispatch System

### 🏥 A Smarter Approach to Emergency Medical Transportation

*🚨 Every Second Matters. Every Connection Counts.*

![Backend Deployed](https://img.shields.io/badge/Backend-Deployed-brightgreen?style=for-the-badge)
![Frontend Deployed](https://img.shields.io/badge/Frontend-Deployed-brightgreen?style=for-the-badge)
![Website Development](https://img.shields.io/badge/Website-Under_Development-orange?style=for-the-badge)

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![PostGIS](https://img.shields.io/badge/PostGIS-336791?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![Scikit Learn](https://img.shields.io/badge/Scikit_Learn-F7931E?style=flat-square&logo=scikitlearn&logoColor=white)
![Vercel](https://img.shields.io/badge/Frontend-Vercel-black?style=flat-square&logo=vercel)
![Render](https://img.shields.io/badge/Backend-Render-purple?style=flat-square&logo=render)

---

## 🚨 About the Project

Smart Ambulance Dispatch System is an intelligent emergency response platform designed to make medical transportation faster, smarter, and more accessible.

It connects patients, ambulance drivers, dispatch teams, and hospitals through a unified platform featuring real-time GPS tracking, intelligent ambulance allocation, route optimization, hospital recommendations, and predictive analytics.

By combining geospatial technologies, machine learning, and real-time communication, the project aims to improve emergency coordination, particularly in rural and underserved areas.

The goal is simple: make emergency transportation more coordinated, accessible, and efficient, where every second matters. 🚑

## 🌐 Deployment & Access

The current application build has been successfully deployed online, making the existing frontend and backend services accessible through their respective deployment environments.

The website is still under active development, with additional features, integrations, UI improvements, testing, and optimization in progress.

| Service | Access |
|---|---|
| 💻 Frontend | [Launch Smart Ambulance](https://smart-ambulance-dispatch-system-alpha.vercel.app/driver) |
| ⚙️ Backend API | [Access Backend](https://smart-ambulance-dispatch-system.onrender.com/) |
| 📘 Swagger UI | [Explore API Documentation](https://smart-ambulance-dispatch-system.onrender.com/docs) |
| 📖 ReDoc | [View API Reference](https://smart-ambulance-dispatch-system.onrender.com/redoc) |

![Backend](https://img.shields.io/badge/Backend-DEPLOYED-brightgreen?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-DEPLOYED-brightgreen?style=flat-square)
![Website](https://img.shields.io/badge/Website-IN_DEVELOPMENT-orange?style=flat-square)

## ✨ Key Features

- 🚑 **Live Ambulance Tracking:** Monitor ambulance locations through interactive maps and real-time GPS updates.
- 📍 **Location-Based Discovery:** Find nearby ambulances using geographical coordinates.
- 🚨 **Intelligent Dispatch:** Allocate ambulances based on emergency severity, travel time, availability, and medical equipment.
- 🗺️ **Multi-Provider Mapping:** Support for OpenStreetMap, OSRM, Mapbox, and Google Maps.
- 🏥 **Hospital Coordination:** Recommend hospitals based on arrival time, ICU capacity, emergency room availability, and medical facilities.
- 📡 **Real-Time Communication:** WebSocket updates, GPS telemetry, and automatic arrival detection.
- 📱 **SMS & WhatsApp Tracking:** Shareable public ambulance tracking links without requiring recipients to log in.
- 🩺 **Voice Navigation:** Turn-by-turn driving instructions using the Web Speech API.
- 📊 **Predictive Analytics:** Machine learning-based emergency demand forecasting.

## 🧠 Intelligent System Capabilities

### 🚑 Ambulance Allocation

Evaluates driving travel time, emergency severity, ALS/BLS/PTS vehicle capabilities, medical equipment, and operational readiness. Prevents double assignments through availability locking.

### 🗺️ Mapping & Navigation

Supports OpenStreetMap with OSRM as the default provider, alongside optional Mapbox and Google Maps integrations. Includes geocoding, alternative routes, and traffic-aware directions where supported.

### 📍 GPS & Geofencing

Uses browser geolocation or simulated road-based movement. A 100-metre geofence detects arrival at emergency scenes and hospitals, triggering real-time status updates.

### 🏥 Hospital Recommendation

Evaluates estimated arrival time, emergency room availability, ICU capacity, trauma facilities, cardiac care, and burn treatment facilities.

### 📈 Emergency Demand Forecasting

Uses Scikit-learn's `RandomForestRegressor` to forecast emergency call demand over the next 24 hours.

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| 💻 Frontend | React, TypeScript, Tailwind CSS |
| ⚙️ Backend | Python, FastAPI |
| 🗄️ Database | PostgreSQL, PostGIS |
| 🗺️ Mapping | OpenStreetMap, OSRM, Mapbox, Google Maps |
| 📡 Communication | WebSockets |
| 🧠 Machine Learning | Scikit-learn, RandomForestRegressor |
| 🩺 Navigation | GPS, Web Speech API |
| 🐳 Containerization | Docker, Docker Compose, Nginx |
| ☁️ Deployment | Vercel, Render |

## 🐳 Docker Deployment

The project supports containerized deployment using Docker and Docker Compose.

Make sure Docker and Docker Compose are installed, then run:

```bash
docker compose up --build -d
```

This starts the configured application services:

- ⚙️ FastAPI backend
- 💻 React frontend served through Nginx
- 🗄️ PostgreSQL with PostGIS

To stop the containers:

```bash
docker compose down
```

![Docker](https://img.shields.io/badge/Docker-CONTAINERIZED-2496ED?style=flat-square&logo=docker&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker_Compose-SUPPORTED-2496ED?style=flat-square&logo=docker&logoColor=white)

## 📁 Project Structure

```text
Smart-Ambulance-Dispatch-System/
│
├── backend/
│   ├── app/
│   │   ├── api/endpoints/
│   │   ├── core/
│   │   ├── database/
│   │   ├── dispatch/
│   │   ├── ml/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   │   └── map_providers/
│   │   └── main.py
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── maps/
│   │   ├── pages/
│   │   ├── services/
│   │   └── types/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.ts
│
├── .gitignore
├── docker-compose.yml
└── README.md
```

## 🔐 Security & Privacy

- 🔑 Sensitive credentials and API keys are managed through environment variables rather than hardcoded in source code.
- 🛡️ Authentication and role-based access help protect application functionality.
- 📍 Location information is used for ambulance tracking and emergency coordination.
- ⚙️ Map provider credentials and application settings can be configured separately.
- 🚫 Demo credentials, where provided, are intended for testing and should never be used in production.

## 🧪 Testing

The backend test suite covers ambulance allocation, hospital triage, GPS telemetry, geofencing, public tracking, and mapping provider integrations.

Run the backend tests using:

```bash
PYTHONPATH=backend backend/venv/bin/pytest backend/tests/ -v
```

![Backend Testing](https://img.shields.io/badge/Testing-BACKEND_SUITE-blue?style=flat-square)
![Development](https://img.shields.io/badge/Quality-UNDER_DEVELOPMENT-orange?style=flat-square)

## 🌱 Future Scope

- 🤖 Advanced AI-based emergency prioritization.
- 📱 Automated SMS and WhatsApp emergency notifications.
- 🏥 Expanded hospital network integration.
- 🗺️ Improved traffic-aware route optimization.
- 📊 More accurate ambulance demand prediction.
- 🌍 Improved emergency coverage in rural and underserved regions.
- 📲 Enhanced mobile experience for patients and drivers.

## 🚦 Project Status

![Backend Deployed](https://img.shields.io/badge/Backend-Deployed-brightgreen?style=for-the-badge)
![Frontend Deployed](https://img.shields.io/badge/Frontend-Deployed-brightgreen?style=for-the-badge)
![Website Under Development](https://img.shields.io/badge/Website-Under_Development-orange?style=for-the-badge)

**Current Build Deployed | Website Under Active Development**

The existing application is deployed and accessible online. Development is ongoing, with further improvements to functionality, user experience, integrations, testing, and system performance.

## 👩🏻‍💻 About the Author

**Shivangi Bamola**

B.Tech | Artificial Intelligence & Data Science

Interested in Artificial Intelligence, Machine Learning, and building technology that addresses real-world challenges.

*Building technology with the hope of making every second count.* 🚑

---

🚑 **Smart Ambulance Dispatch System** 🚨


