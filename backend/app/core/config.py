import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Rural Emergency Ambulance Dispatch System (READS)"
    VERSION: str = "1.1.0"
    API_V1_STR: str = "/api"
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./reads.db")
    
    # JWT & Auth
    SECRET_KEY: str = os.getenv("SECRET_KEY", "super-secret-emergency-dispatch-key-reads-2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day
    
    # Routing & Mapping Providers
    MAP_PROVIDER: str = os.getenv("MAP_PROVIDER", "osm") # "osm" | "google" | "mapbox"
    OSRM_URL: str = os.getenv("OSRM_URL", "https://router.project-osrm.org")
    GOOGLE_MAPS_API_KEY: str = os.getenv("GOOGLE_MAPS_API_KEY", "")
    MAPBOX_ACCESS_TOKEN: str = os.getenv("MAPBOX_ACCESS_TOKEN", "")
    
    # Public tracking link base URL (set to your deployed frontend URL in production)
    FRONTEND_BASE_URL: str = os.getenv("FRONTEND_BASE_URL", "http://localhost:3000")
    
    class Config:
        case_sensitive = True

settings = Settings()
