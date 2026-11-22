from datetime import datetime, timedelta
import random
from app.database.session import SessionLocal, Base, engine
from app.core.security import get_password_hash
from app.models.all_models import (
    User, UserRole, Hospital, Ambulance, AmbulanceDriver,
    EmergencyRequest, DispatchAssignment, EmergencyHistory,
    EmergencySeverity, EmergencyStatus, AmbulanceStatus, AmbulanceType
)

def seed_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        print("🌱 Seeding Users...")
        # 1. Admin
        admin_user = User(
            email="admin@reads.org",
            hashed_password=get_password_hash("admin123"),
            full_name="Chief Dispatch Officer Marcus Vance",
            role=UserRole.ADMIN,
            phone_number="+1-800-555-0199"
        )
        # 2. Dispatcher
        dispatcher_user = User(
            email="dispatcher@reads.org",
            hashed_password=get_password_hash("dispatch123"),
            full_name="Sarah Jenkins (Dispatcher)",
            role=UserRole.DISPATCHER,
            phone_number="+1-800-555-0144"
        )
        # 3. Drivers
        driver_users = [
            User(
                email="driver1@reads.org",
                hashed_password=get_password_hash("driver123"),
                full_name="David Miller (ALS Lead)",
                role=UserRole.DRIVER,
                phone_number="+1-555-0101"
            ),
            User(
                email="driver2@reads.org",
                hashed_password=get_password_hash("driver123"),
                full_name="Elena Rostova (BLS Specialist)",
                role=UserRole.DRIVER,
                phone_number="+1-555-0102"
            ),
            User(
                email="driver3@reads.org",
                hashed_password=get_password_hash("driver123"),
                full_name="Robert Chen (ALS Paramedic)",
                role=UserRole.DRIVER,
                phone_number="+1-555-0103"
            ),
            User(
                email="driver4@reads.org",
                hashed_password=get_password_hash("driver123"),
                full_name="Tanya Scott (BLS Operator)",
                role=UserRole.DRIVER,
                phone_number="+1-555-0104"
            )
        ]

        # 4. Hospital Operator
        hosp_operator = User(
            email="hospital@reads.org",
            hashed_password=get_password_hash("hosp123"),
            full_name="Dr. Karen Bell (Triage Director)",
            role=UserRole.HOSPITAL_OPERATOR,
            phone_number="+1-555-0190"
        )

        db.add_all([admin_user, dispatcher_user, *driver_users, hosp_operator])
        db.commit()

        print("🏥 Seeding Hospitals...")
        # Rural & Semi-urban regional hospitals
        # Center reference point: Lat 28.6139, Lon 77.2090 or rural corridor e.g., 34.05 / -117.8 or 37.77 / -122.4
        # We use a realistic cohesive rural coordinate grid (around 28.5 to 28.8, 77.1 to 77.5 for crisp visual maps)
        hospitals_data = [
            Hospital(
                name="Apex Rural General & Trauma Center",
                latitude=28.5355,
                longitude=77.3910,
                address="Sector 128 Expressway Corridor, Rural Hub A",
                contact_number="+91-120-2445566",
                total_beds=180,
                available_beds=24,
                total_icu_beds=35,
                available_icu_beds=6,
                has_emergency_dept=True,
                has_trauma_center=True,
                has_cardiac_care=True,
                has_burn_unit=False,
                is_simulated=True
            ),
            Hospital(
                name="St. Jude Memorial Community Hospital",
                latitude=28.6280,
                longitude=77.3649,
                address="Highway 24 Junction, Eastern District",
                contact_number="+91-120-2558899",
                total_beds=90,
                available_beds=12,
                total_icu_beds=15,
                available_icu_beds=3,
                has_emergency_dept=True,
                has_trauma_center=False,
                has_cardiac_care=True,
                has_burn_unit=False,
                is_simulated=True
            ),
            Hospital(
                name="Green Valley Sub-District Health Center",
                latitude=28.4595,
                longitude=77.0266,
                address="Old Rural Trunk Rd, South Sector",
                contact_number="+91-124-2334411",
                total_beds=60,
                available_beds=8,
                total_icu_beds=8,
                available_icu_beds=1,
                has_emergency_dept=True,
                has_trauma_center=False,
                has_cardiac_care=False,
                has_burn_unit=False,
                is_simulated=True
            ),
            Hospital(
                name="North Ridge Specialty Trauma & Burn Institute",
                latitude=28.7041,
                longitude=77.1025,
                address="North Ring By-pass, Northern Foothills",
                contact_number="+91-11-2776600",
                total_beds=250,
                available_beds=35,
                total_icu_beds=50,
                available_icu_beds=12,
                has_emergency_dept=True,
                has_trauma_center=True,
                has_cardiac_care=True,
                has_burn_unit=True,
                is_simulated=True
            )
        ]
        db.add_all(hospitals_data)
        db.commit()

        print("🚑 Seeding Ambulance Fleet...")
        ambulances_data = [
            Ambulance(
                vehicle_number="READS-ALS-01",
                model="Mercedes-Benz Sprinter 4x4",
                ambulance_type=AmbulanceType.ALS,
                status=AmbulanceStatus.AVAILABLE,
                current_latitude=28.5420,
                current_longitude=77.3850,
                base_station="Apex Station Alpha",
                has_ventilator=True,
                has_defibrillator=True,
                has_oxygen=True,
                has_cardiac_monitor=True,
                fuel_level=94.0,
                is_simulated=True
            ),
            Ambulance(
                vehicle_number="READS-BLS-02",
                model="Ford Transit 350 HD",
                ambulance_type=AmbulanceType.BLS,
                status=AmbulanceStatus.AVAILABLE,
                current_latitude=28.6190,
                current_longitude=77.3710,
                base_station="East Sector Sub-station",
                has_ventilator=False,
                has_defibrillator=True,
                has_oxygen=True,
                has_cardiac_monitor=False,
                fuel_level=88.5,
                is_simulated=True
            ),
            Ambulance(
                vehicle_number="READS-ALS-03",
                model="Force Traveller Rural Responder",
                ambulance_type=AmbulanceType.ALS,
                status=AmbulanceStatus.AVAILABLE,
                current_latitude=28.4720,
                current_longitude=77.0450,
                base_station="South Rural Depot",
                has_ventilator=True,
                has_defibrillator=True,
                has_oxygen=True,
                has_cardiac_monitor=True,
                fuel_level=76.0,
                is_simulated=True
            ),
            Ambulance(
                vehicle_number="READS-BLS-04",
                model="Tata Winger Medic",
                ambulance_type=AmbulanceType.BLS,
                status=AmbulanceStatus.MAINTENANCE,
                current_latitude=28.6850,
                current_longitude=77.1210,
                base_station="Central Maintenance Yard",
                has_ventilator=False,
                has_defibrillator=True,
                has_oxygen=True,
                has_cardiac_monitor=False,
                fuel_level=42.0,
                is_simulated=True
            ),
            Ambulance(
                vehicle_number="READS-PTS-05",
                model="Toyota HiAce Patient Transport",
                ambulance_type=AmbulanceType.PTS,
                status=AmbulanceStatus.AVAILABLE,
                current_latitude=28.5800,
                current_longitude=77.3100,
                base_station="Crossroads Outpost",
                has_ventilator=False,
                has_defibrillator=False,
                has_oxygen=True,
                has_cardiac_monitor=False,
                fuel_level=91.0,
                is_simulated=True
            )
        ]
        db.add_all(ambulances_data)
        db.commit()

        # Link drivers
        for idx, u in enumerate(driver_users):
            driver_profile = AmbulanceDriver(
                user_id=u.id,
                ambulance_id=ambulances_data[idx].id if idx < len(ambulances_data) else None,
                license_number=f"DL-RUR-2024-{1000 + idx}",
                shift_status="ON_DUTY",
                rating=4.9
            )
            db.add(driver_profile)
        db.commit()

        print("🚨 Seeding Active & Historical Emergency Requests...")
        # Active Emergency
        emg1 = EmergencyRequest(
            emergency_code="EMG-20261121-CRIT01",
            patient_name="Harold Finch",
            contact_number="+91-98711-22334",
            emergency_type="Cardiac Arrest",
            severity=EmergencySeverity.CRITICAL,
            status=EmergencyStatus.DISPATCHED,
            patient_latitude=28.5550,
            patient_longitude=77.3780,
            patient_address="Farmhouse 14, Near Village Canal Road",
            landmark="Old Red Brick Water Tower",
            number_of_patients=1,
            medical_notes="Severe chest pain, collapse, history of angina. Immediate resuscitation equipment needed.",
            destination_hospital_id=hospitals_data[0].id,
            created_at=datetime.utcnow() - timedelta(minutes=14),
            dispatched_at=datetime.utcnow() - timedelta(minutes=12)
        )
        db.add(emg1)
        db.commit()

        # Mark READS-ALS-01 as DISPATCHED to emg1
        amb1 = ambulances_data[0]
        amb1.status = AmbulanceStatus.DISPATCHED
        assign1 = DispatchAssignment(
            emergency_id=emg1.id,
            ambulance_id=amb1.id,
            dispatched_by_user_id=dispatcher_user.id,
            assigned_at=datetime.utcnow() - timedelta(minutes=12),
            accepted_at=datetime.utcnow() - timedelta(minutes=11),
            estimated_distance_km=3.2,
            estimated_duration_mins=6.5,
            dispatch_explanation="Assigned READS-ALS-01: Advanced Life Support with ventilator and cardiac monitor matched Critical cardiac arrest case.",
            scoring_breakdown={
                "time_score": 38.2,
                "equipment_score": 35.0,
                "readiness_score": 20.0
            }
        )
        db.add(assign1)

        # Another Pending Emergency
        emg2 = EmergencyRequest(
            emergency_code="EMG-20261121-HIGH02",
            patient_name="Pooja Sharma",
            contact_number="+91-98100-77655",
            emergency_type="Road Traffic Accident",
            severity=EmergencySeverity.HIGH,
            status=EmergencyStatus.PENDING,
            patient_latitude=28.6010,
            patient_longitude=77.3520,
            patient_address="Rural Highway Mile 22, Toll Plaza Outskirts",
            landmark="Near Blue Gas Station",
            number_of_patients=2,
            medical_notes="Two-wheeler collision with tractor, multiple fractures and bleeding.",
            destination_hospital_id=hospitals_data[1].id,
            created_at=datetime.utcnow() - timedelta(minutes=4)
        )
        db.add(emg2)

        # Historical Resolved Emergencies
        hist_records = [
            EmergencyRequest(
                emergency_code="EMG-20261121-MED03",
                patient_name="Ramesh Kumar",
                contact_number="+91-98700-11223",
                emergency_type="Respiratory Distress",
                severity=EmergencySeverity.MEDIUM,
                status=EmergencyStatus.RESOLVED,
                patient_latitude=28.4800,
                patient_longitude=77.0600,
                patient_address="Village Post Office Lane",
                destination_hospital_id=hospitals_data[2].id,
                created_at=datetime.utcnow() - timedelta(hours=3),
                dispatched_at=datetime.utcnow() - timedelta(hours=2, minutes=58),
                resolved_at=datetime.utcnow() - timedelta(hours=2, minutes=15)
            ),
            EmergencyRequest(
                emergency_code="EMG-20261121-LOW04",
                patient_name="Anjali Devi",
                contact_number="+91-98755-44332",
                emergency_type="General Medical Transfer",
                severity=EmergencySeverity.LOW,
                status=EmergencyStatus.RESOLVED,
                patient_latitude=28.5200,
                patient_longitude=77.3400,
                patient_address="Primary Health Center Quarter 4",
                destination_hospital_id=hospitals_data[0].id,
                created_at=datetime.utcnow() - timedelta(hours=6),
                dispatched_at=datetime.utcnow() - timedelta(hours=5, minutes=55),
                resolved_at=datetime.utcnow() - timedelta(hours=4, minutes=45)
            )
        ]
        db.add_all(hist_records)
        db.commit()

        print("✅ Database seeding successfully completed!")

    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
