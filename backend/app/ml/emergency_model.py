import random
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from typing import Dict, Any, List
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split

class EmergencyMLPipeline:
    """
    ML Pipeline for Emergency Demand Forecasting and Trend Analysis.
    Clearly marks synthetic training sets while demonstrating the complete pipeline:
    Data Generation -> Feature Engineering -> Training -> Prediction -> Evaluation.
    """

    def __init__(self):
        self.model = RandomForestRegressor(n_estimators=50, random_state=42)
        self.is_trained = False
        self.feature_columns = ["hour", "day_of_week", "month", "is_weekend", "avg_temp", "rain_prob"]

    def generate_synthetic_dataset(self, days: int = 90) -> pd.DataFrame:
        """
        Generates realistic synthetic historical emergency demand data for rural & semi-urban clusters.
        """
        records = []
        base_date = datetime.now() - timedelta(days=days)
        
        for d in range(days):
            current_day = base_date + timedelta(days=d)
            day_of_week = current_day.weekday()
            is_weekend = 1 if day_of_week in [5, 6] else 0
            month = current_day.month

            # Simulated weather impact common in rural emergency responses
            avg_temp = round(random.uniform(15.0, 38.0), 1)
            rain_prob = round(random.uniform(0.0, 1.0), 2)

            for hour in range(24):
                # Rural emergencies peak during morning commutes (7-9 AM) and evening / dusk hours (5-9 PM)
                time_weight = 1.0
                if 7 <= hour <= 9:
                    time_weight = 1.6
                elif 17 <= hour <= 21:
                    time_weight = 2.0
                elif 0 <= hour <= 5:
                    time_weight = 0.4

                # Weekend nightlife/travel adjustments
                if is_weekend and (hour >= 20 or hour <= 2):
                    time_weight *= 1.4

                # Rain factor
                weather_factor = 1.0 + (rain_prob * 0.3)

                base_count = int(np.random.poisson(lam=2.5 * time_weight * weather_factor))

                records.append({
                    "timestamp": current_day.replace(hour=hour, minute=0, second=0),
                    "hour": hour,
                    "day_of_week": day_of_week,
                    "month": month,
                    "is_weekend": is_weekend,
                    "avg_temp": avg_temp,
                    "rain_prob": rain_prob,
                    "demand_count": max(0, base_count)
                })

        return pd.DataFrame(records)

    def train_pipeline(self) -> Dict[str, Any]:
        """Trains the emergency demand forecasting model."""
        df = self.generate_synthetic_dataset()
        X = df[self.feature_columns]
        y = df["demand_count"]

        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
        self.model.fit(X_train, y_train)
        score = self.model.score(X_test, y_test)
        self.is_trained = True

        return {
            "r2_score": round(float(score), 3),
            "training_samples": len(df),
            "status": "Trained successfully on synthetic baseline data",
            "feature_importance": {
                col: round(float(imp), 3)
                for col, imp in zip(self.feature_columns, self.model.feature_importances_)
            }
        }

    def predict_next_24_hours(self) -> List[Dict[str, Any]]:
        """Forecasts predicted emergency call load for the next 24 hours."""
        if not self.is_trained:
            self.train_pipeline()

        now = datetime.now()
        predictions = []

        for h in range(24):
            target_time = now + timedelta(hours=h)
            hour = target_time.hour
            dow = target_time.weekday()
            is_wknd = 1 if dow in [5, 6] else 0

            # Mock reasonable weather forecast
            avg_temp = 28.0
            rain_prob = 0.2

            input_data = pd.DataFrame([{
                "hour": hour,
                "day_of_week": dow,
                "month": target_time.month,
                "is_weekend": is_wknd,
                "avg_temp": avg_temp,
                "rain_prob": rain_prob
            }])[self.feature_columns]

            pred_val = float(self.model.predict(input_data)[0])

            predictions.append({
                "time_label": target_time.strftime("%H:00"),
                "date": target_time.strftime("%Y-%m-%d"),
                "predicted_emergencies": round(max(0.5, pred_val), 1),
                "is_simulated_forecast": True
            })

        return predictions

ml_engine = EmergencyMLPipeline()
