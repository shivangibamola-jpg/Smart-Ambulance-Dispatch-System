from datetime import datetime, timedelta
import secrets
from app.database.session import SessionLocal, Base, engine
from app.core.security import get_password_hash
from app.models.all_models import (
    User, UserRole, Hospital, Ambulance, AmbulanceDriver,
    EmergencyRequest, DispatchAssignment, EmergencyHistory,
    EmergencySeverity, EmergencyStatus, AmbulanceStatus, AmbulanceType,
    MapSettings
)


def seed_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        print("Seeding Users...")
        # 1. Admin
        admin_user = User(
            email="admin@reads.org",
            hashed_password=get_password_hash("admin123"),
            full_name="Rajesh Sharma (Chief Dispatch Officer)",
            role=UserRole.ADMIN,
            phone_number="+91-11-2345-0199"
        )
        # 2. Dispatcher
        dispatcher_user = User(
            email="dispatcher@reads.org",
            hashed_password=get_password_hash("dispatch123"),
            full_name="Priya Nair (Senior Dispatcher)",
            role=UserRole.DISPATCHER,
            phone_number="+91-11-2345-0144"
        )
        # 3. Drivers
        driver_users = [
            User(
                email="driver1@reads.org",
                hashed_password=get_password_hash("driver123"),
                full_name="Vikram Singh (ALS Lead)",
                role=UserRole.DRIVER,
                phone_number="+91-98110-10101"
            ),
            User(
                email="driver2@reads.org",
                hashed_password=get_password_hash("driver123"),
                full_name="Sunita Deshmukh (BLS Specialist)",
                role=UserRole.DRIVER,
                phone_number="+91-98110-10102"
            ),
            User(
                email="driver3@reads.org",
                hashed_password=get_password_hash("driver123"),
                full_name="Arjun Verma (ALS Paramedic)",
                role=UserRole.DRIVER,
                phone_number="+91-98110-10103"
            ),
            User(
                email="driver4@reads.org",
                hashed_password=get_password_hash("driver123"),
                full_name="Manoj Yadav (BLS Operator)",
                role=UserRole.DRIVER,
                phone_number="+91-98110-10104"
            )
        ]

        # 4. Hospital Operator
        hosp_operator = User(
            email="hospital@reads.org",
            hashed_password=get_password_hash("hosp123"),
            full_name="Dr. Kavita Rao (Triage Director)",
            role=UserRole.HOSPITAL_OPERATOR,
            phone_number="+91-98110-10190"
        )

        # 5. App User (Uber/Ola Rider / Patient)
        app_user = User(
            email="user@reads.org",
            hashed_password=get_password_hash("user123"),
            full_name="Amitabh Kulkarni",
            role=UserRole.USER,
            phone_number="+91-98110-55501"
        )

        db.add_all([admin_user, dispatcher_user, *driver_users, hosp_operator, app_user])
        db.commit()

        # Seed default MapSettings
        default_map_cfg = MapSettings(
            default_provider="osm_osrm",
            fallback_provider="osm_osrm",
            routing_engine="auto",
            mapbox_style="streets-v12",
            enable_traffic=True,
            enable_alternatives=True,
            osrm_url="https://router.project-osrm.org",
        )
        db.add(default_map_cfg)
        db.commit()

        print("Seeding Hospitals...")
        hospitals_data = [
            Hospital(
                name="Deen Dayal Rural Trauma & Emergency Centre",
                latitude=28.5355,
                longitude=77.3910,
                address="Noida-Greater Noida Expressway, Sector 128, UP",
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
                name="Shri Ram District Civil Hospital",
                latitude=28.6280,
                longitude=77.3649,
                address="NH-24 Bypass Junction, Ghaziabad East, UP",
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
                name="Gramin Swasthya Community Health Centre (CHC)",
                latitude=28.4595,
                longitude=77.0266,
                address="Sohna Rural Trunk Road, Gurugram South, HR",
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
                name="Lok Nayak Specialty Trauma & Burn Institute",
                latitude=28.7041,
                longitude=77.1025,
                address="Outer Ring Road Bypass, Rohini Sector 14, Delhi",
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

        print("Seeding Ambulance Fleet...")
        ambulances_data = [
            Ambulance(
                vehicle_number="READS-ALS-01",
                model="Force Traveller 4x4 ALS",
                ambulance_type=AmbulanceType.ALS,
                status=AmbulanceStatus.AVAILABLE,
                current_latitude=28.5420,
                current_longitude=77.3850,
                base_station="Sector 128 Emergency Base",
                has_ventilator=True,
                has_defibrillator=True,
                has_oxygen=True,
                has_cardiac_monitor=True,
                fuel_level=94.0,
                is_simulated=True
            ),
            Ambulance(
                vehicle_number="READS-BLS-02",
                model="Tata Winger Medic BLS",
                ambulance_type=AmbulanceType.BLS,
                status=AmbulanceStatus.AVAILABLE,
                current_latitude=28.6190,
                current_longitude=77.3710,
                base_station="NH-24 Indirapuram Sub-station",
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
                base_station="Sohna Tehsil Rural Depot",
                has_ventilator=True,
                has_defibrillator=True,
                has_oxygen=True,
                has_cardiac_monitor=True,
                fuel_level=76.0,
                is_simulated=True
            ),
            Ambulance(
                vehicle_number="READS-BLS-04",
                model="Mahindra Supro Ambulance",
                ambulance_type=AmbulanceType.BLS,
                status=AmbulanceStatus.MAINTENANCE,
                current_latitude=28.6850,
                current_longitude=77.1210,
                base_station="Rohini Maintenance Yard",
                has_ventilator=False,
                has_defibrillator=True,
                has_oxygen=True,
                has_cardiac_monitor=False,
                fuel_level=42.0,
                is_simulated=True
            ),
            Ambulance(
                vehicle_number="READS-PTS-05",
                model="Maruti Suzuki Eeco Patient Transport",
                ambulance_type=AmbulanceType.PTS,
                status=AmbulanceStatus.AVAILABLE,
                current_latitude=28.5800,
                current_longitude=77.3100,
                base_station="Mayur Vihar Outpost",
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
                license_number=f"UP16-2024-{1000 + idx}",
                shift_status="ON_DUTY",
                rating=4.9
            )
            db.add(driver_profile)
        db.commit()

        print("Seeding Active & Historical Emergency Requests...")
        # Active Emergency
        emg1 = EmergencyRequest(
            emergency_code="EMG-20261121-CRIT01",
            tracking_token=secrets.token_urlsafe(32),
            patient_name="Suresh Verma",
            contact_number="+91-98711-22334",
            emergency_type="Cardiac Arrest",
            severity=EmergencySeverity.CRITICAL,
            status=EmergencyStatus.DISPATCHED,
            patient_latitude=28.5550,
            patient_longitude=77.3780,
            patient_address="Gram Sabha Marg, Near Hindon Canal Bridge",
            landmark="Purana Lal Pani Ki Tanki",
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
            tracking_token=secrets.token_urlsafe(32),
            patient_name="Pooja Sharma",
            contact_number="+91-98100-77655",
            emergency_type="Road Traffic Accident",
            severity=EmergencySeverity.HIGH,
            status=EmergencyStatus.PENDING,
            patient_latitude=28.6010,
            patient_longitude=77.3520,
            patient_address="NH-24 Highway Km 22, Dasna Toll Outskirts",
            landmark="Near IndianOil Petrol Pump",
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
                tracking_token=secrets.token_urlsafe(32),
                patient_name="Ramesh Kumar",
                contact_number="+91-98700-11223",
                emergency_type="Respiratory Distress",
                severity=EmergencySeverity.MEDIUM,
                status=EmergencyStatus.RESOLVED,
                patient_latitude=28.4800,
                patient_longitude=77.0600,
                patient_address="Dak Ghar Gali, Badshahpur Village",
                destination_hospital_id=hospitals_data[2].id,
                created_at=datetime.utcnow() - timedelta(hours=3),
                dispatched_at=datetime.utcnow() - timedelta(hours=2, minutes=58),
                resolved_at=datetime.utcnow() - timedelta(hours=2, minutes=15)
            ),
            EmergencyRequest(
                emergency_code="EMG-20261121-LOW04",
                tracking_token=secrets.token_urlsafe(32),
                patient_name="Anjali Devi",
                contact_number="+91-98755-44332",
                emergency_type="General Medical Transfer",
                severity=EmergencySeverity.LOW,
                status=EmergencyStatus.RESOLVED,
                patient_latitude=28.5200,
                patient_longitude=77.3400,
                patient_address="Prathmik Swasthya Kendra Ward 4, Dadri",
                destination_hospital_id=hospitals_data[0].id,
                created_at=datetime.utcnow() - timedelta(hours=6),
                dispatched_at=datetime.utcnow() - timedelta(hours=5, minutes=55),
                resolved_at=datetime.utcnow() - timedelta(hours=4, minutes=45)
            )
        ]
        db.add_all(hist_records)
        db.commit()

        print("Database seeding successfully completed!")

    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
