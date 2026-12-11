from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
from app.main import app
from app.services.map_providers import (
    GoogleMapsProvider,
    MapboxProvider,
    OSMOSRMProvider,
    decode_polyline,
    map_provider_manager,
)

client = TestClient(app)


def _get_token(email: str, password: str) -> str:
    res = client.post("/api/auth/token", data={"username": email, "password": password})
    assert res.status_code == 200
    return res.json()["access_token"]


def test_polyline_decoder():
    # Standard encoded polyline sample ("_p~iF~ps|U_ulLnnqC_mqNvxq`@")
    pts = decode_polyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")
    assert len(pts) == 3
    assert abs(pts[0][0] - 38.5) < 0.01
    assert abs(pts[0][1] - (-120.2)) < 0.01


def test_mapbox_provider_standardized_route_and_geocode():
    provider = MapboxProvider(access_token="pk.test_token_12345")
    assert provider.is_configured() is True

    mock_route_json = {
        "code": "Ok",
        "routes": [
            {
                "distance": 5400.0,
                "duration": 660.0,
                "geometry": {"coordinates": [[77.21, 28.56], [77.22, 28.58]]},
                "legs": [{
                    "summary": "Ring Road",
                    "steps": [{
                        "distance": 1200.0,
                        "duration": 140.0,
                        "maneuver": {"type": "turn", "modifier": "right", "instruction": "Turn right onto Ring Road"},
                        "name": "Ring Road"
                    }]
                }]
            },
            {
                "distance": 6100.0,
                "duration": 780.0,
                "geometry": {"coordinates": [[77.21, 28.56], [77.23, 28.59]]},
                "legs": [{"summary": "Bypass Corridor"}]
            }
        ]
    }
    mock_geo_json = {
        "features": [{
            "center": [78.0322, 30.3165],
            "place_name": "Dehradun, Uttarakhand, India",
            "context": [
                {"id": "place.1", "text": "Dehradun"},
                {"id": "region.2", "text": "Uttarakhand"},
                {"id": "country.3", "text": "India"}
            ]
        }]
    }

    with patch("app.services.map_providers.mapbox.requests.get") as mock_get:
        mock_resp_route = MagicMock()
        mock_resp_route.json.return_value = mock_route_json
        mock_resp_route.raise_for_status.return_value = None

        mock_resp_geo = MagicMock()
        mock_resp_geo.json.return_value = mock_geo_json
        mock_resp_geo.raise_for_status.return_value = None

        mock_get.return_value = mock_resp_route
        route = provider.calculate_route(28.56, 77.21, 28.58, 77.22, alternatives=True, enable_traffic=True)
        assert route["distance_km"] == 5.4
        assert route["duration_mins"] == 11.0
        assert route["traffic_adjusted"] is True
        assert "Mapbox" in route["provider_name"]
        assert len(route["alternative_routes"]) == 1
        assert route["instructions"][0]["instruction"] == "Turn right onto Ring Road"
        assert "data_freshness" in route

        mock_get.return_value = mock_resp_geo
        geo = provider.geocode("Dehradun")
        assert len(geo) == 1
        assert geo[0]["latitude"] == 30.3165
        assert geo[0]["state"] == "Uttarakhand"
        assert geo[0]["provider_name"] == "Mapbox Geocoding API"


def test_google_provider_standardized_route_and_geocode():
    provider = GoogleMapsProvider(api_key="AIzaTestKey99999")
    assert provider.is_configured() is True

    mock_dir_json = {
        "status": "OK",
        "routes": [{
            "summary": "NH-44",
            "overview_polyline": {"points": "_p~iF~ps|U_ulLnnqC"},
            "legs": [{
                "distance": {"value": 8500},
                "duration": {"value": 900},
                "duration_in_traffic": {"value": 1080},
                "steps": [{
                    "html_instructions": "Head <b>north</b> on <b>NH-44</b>",
                    "distance": {"value": 8500},
                    "duration": {"value": 900},
                    "maneuver": "straight"
                }]
            }]
        }]
    }
    mock_geo_json = {
        "status": "OK",
        "results": [{
            "formatted_address": "Shimla, Himachal Pradesh, India",
            "geometry": {"location": {"lat": 31.1048, "lng": 77.1734}},
            "address_components": [
                {"long_name": "Shimla", "types": ["locality"]},
                {"long_name": "Himachal Pradesh", "types": ["administrative_area_level_1"]},
                {"long_name": "India", "types": ["country"]}
            ]
        }]
    }

    with patch("app.services.map_providers.google_maps.requests.get") as mock_get:
        mock_resp_dir = MagicMock()
        mock_resp_dir.json.return_value = mock_dir_json
        mock_resp_dir.raise_for_status.return_value = None
        mock_get.return_value = mock_resp_dir

        route = provider.calculate_route(28.5, 77.2, 28.6, 77.3, enable_traffic=True)
        assert route["distance_km"] == 8.5
        assert route["duration_mins"] == 18.0  # Uses duration_in_traffic (1080s = 18m)
        assert route["traffic_adjusted"] is True
        assert route["instructions"][0]["instruction"] == "Head north on NH-44"
        assert route["provider_name"] == "Google Maps Directions API"

        mock_resp_geo = MagicMock()
        mock_resp_geo.json.return_value = mock_geo_json
        mock_resp_geo.raise_for_status.return_value = None
        mock_get.return_value = mock_resp_geo

        geo = provider.geocode("Shimla")
        assert len(geo) == 1
        assert geo[0]["city"] == "Shimla"
        assert geo[0]["state"] == "Himachal Pradesh"
        assert geo[0]["country"] == "India"


def test_map_settings_rbac_and_persistence():
    # 1. Unauthenticated update rejected
    res_unauth = client.put("/api/settings/maps", json={"default_provider": "mapbox"})
    assert res_unauth.status_code == 401

    # 2. Dispatcher role rejected (Admin only)
    disp_token = _get_token("dispatcher@reads.org", "dispatch123")
    res_disp = client.put(
        "/api/settings/maps",
        json={"default_provider": "mapbox"},
        headers={"Authorization": f"Bearer {disp_token}"}
    )
    assert res_disp.status_code == 403

    # 3. Admin role allowed; API keys masked and not echoed in plaintext
    admin_token = _get_token("admin@reads.org", "admin123")
    res_admin = client.put(
        "/api/settings/maps",
        json={
            "default_provider": "mapbox",
            "fallback_provider": "osm_osrm",
            "routing_engine": "osrm",
            "mapbox_style": "navigation-day-v1",
            "mapbox_access_token": "pk.secret_sample_token_1234",
            "enable_traffic": True,
            "enable_alternatives": True,
        },
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert res_admin.status_code == 200
    body = res_admin.json()
    assert body["default_provider"] == "mapbox"
    assert body["routing_engine"] == "osrm"
    assert body["has_mapbox_token"] is True
    assert "pk.secret_sample_token_1234" not in str(body)
    assert body["mapbox_token_masked"].endswith("1234")

    # Verify /api/config/maps reflects runtime DB selection
    cfg_res = client.get("/api/config/maps")
    assert cfg_res.status_code == 200
    assert cfg_res.json()["map_provider"] == "mapbox"
    assert cfg_res.json()["routing_engine"] == "osrm"

    # Restore default osm_osrm cleanly so demo state remains clean
    restore = client.put(
        "/api/settings/maps",
        json={
            "default_provider": "osm_osrm",
            "fallback_provider": "osm_osrm",
            "routing_engine": "auto",
            "clear_mapbox_token": True,
            "clear_google_key": True,
        },
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert restore.status_code == 200


def test_automatic_fallback_when_primary_provider_unconfigured():
    # Request route explicitly overriding to google when no key is set -> falls back cleanly
    with patch("app.services.map_providers.osm_osrm.requests.get") as mock_osrm:
        mock_resp = MagicMock()
        mock_resp.json.return_value = {
            "code": "Ok",
            "routes": [{
                "distance": 3200.0,
                "duration": 300.0,
                "geometry": {"coordinates": [[77.20, 28.55], [77.22, 28.57]]},
                "legs": [{"steps": []}]
            }]
        }
        mock_resp.raise_for_status.return_value = None
        mock_osrm.return_value = mock_resp

        res = client.get("/api/routes/calculate?start_lat=28.55&start_lon=77.20&end_lat=28.57&end_lon=77.22&provider=google")
        assert res.status_code == 200
        data = res.json()
        assert data["fallback_used"] is True
        assert "credentials not configured" in data["fallback_reason"]
        assert data["distance_km"] == 3.2
        assert data["provider_id"] == "osm_osrm"


def test_geocode_and_reverse_geocode_endpoints():
    with patch("app.services.map_providers.osm_osrm.requests.get") as mock_nom:
        mock_search = MagicMock()
        mock_search.json.return_value = [{
            "lat": "9.9312",
            "lon": "76.2673",
            "display_name": "Kochi, Ernakulam, Kerala, India",
            "address": {"city": "Kochi", "state": "Kerala", "country": "India"}
        }]
        mock_search.raise_for_status.return_value = None
        mock_nom.return_value = mock_search

        res = client.get("/api/routes/geocode?q=Kochi")
        assert res.status_code == 200
        data = res.json()
        assert data["provider_id"] == "osm_osrm"
        assert len(data["results"]) == 1
        assert data["results"][0]["city"] == "Kochi"
        assert data["results"][0]["state"] == "Kerala"

        mock_rev = MagicMock()
        mock_rev.json.return_value = {
            "lat": "9.9312",
            "lon": "76.2673",
            "display_name": "MG Road, Kochi, Kerala, India",
            "address": {"city": "Kochi", "state": "Kerala", "country": "India"}
        }
        mock_rev.raise_for_status.return_value = None
        mock_nom.return_value = mock_rev

        rev_res = client.get("/api/routes/reverse-geocode?lat=9.9312&lon=76.2673")
        assert rev_res.status_code == 200
        assert "MG Road, Kochi" in rev_res.json()["address"]
