import urllib.request
import json
import ssl

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

# Mandapam / Rameswaram, Palk Bay / Gulf of Mannar
url = (
    "https://marine-api.open-meteo.com/v1/marine"
    "?latitude=9.28&longitude=79.12"
    "&current=wave_height,wave_direction,wave_period,wind_wave_height,wind_wave_direction,wind_wave_period,swell_wave_height,ocean_current_velocity,ocean_current_direction"
    "&hourly=wave_height,wave_direction,wave_period,wind_wave_height,ocean_current_velocity,ocean_current_direction"
    "&timezone=UTC"
)

req = urllib.request.Request(url, headers={"User-Agent": "AAZHI-Marine-Research/1.0"})

with urllib.request.urlopen(req, timeout=15, context=ctx) as resp:
    data = json.loads(resp.read().decode("utf-8"))
    print("--- Open-Meteo Marine Actual Response ---")
    print(f"Latitude: {data['latitude']}, Longitude: {data['longitude']}")
    print(f"Timezone: {data['timezone']}")
    print(f"Current Units: {data['current_units']}")
    print(f"Current Observations: {data['current']}")
    print(f"Hourly Time Steps: {len(data['hourly']['time'])} intervals")
    print(f"First 3 Hourly Steps: {data['hourly']['time'][:3]}")
    print(f"First 3 Wave Heights: {data['hourly']['wave_height'][:3]}")
