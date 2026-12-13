import urllib.request
import json
import ssl
import sys

# Create unverified SSL context if needed for testing government portals with custom CAs
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def probe(name, url):
    print(f"\n--- Probing {name} ---")
    print(f"URL: {url}")
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "AAZHI-Marine-Research/1.0 (Smart India Hackathon 2026; SIH26176)"}
    )
    try:
        with urllib.request.urlopen(req, timeout=10, context=ctx) as resp:
            status = resp.status
            content_type = resp.headers.get("Content-Type", "")
            raw = resp.read()
            print(f"Status: {status}")
            print(f"Content-Type: {content_type}")
            print(f"Payload Size: {len(raw)} bytes")
            if "json" in content_type:
                data = json.loads(raw.decode("utf-8"))
                print(f"JSON Keys: {list(data.keys()) if isinstance(data, dict) else len(data)}")
                if isinstance(data, dict):
                    for k, v in list(data.items())[:4]:
                        print(f"  {k}: {str(v)[:80]}")
            else:
                print(f"Text Preview: {raw.decode('utf-8', errors='ignore')[:200]}")
            return True, status, raw
    except urllib.error.HTTPError as e:
        print(f"HTTPError: {e.code} - {e.reason}")
        return False, e.code, str(e)
    except Exception as e:
        print(f"Error: {e}")
        return False, None, str(e)

if __name__ == "__main__":
    # 1. Open-Meteo Marine (Global Marine ECMWF/Copernicus/DWD marine models)
    probe(
        "Open-Meteo Marine API (Gulf of Mannar / Palk Strait)",
        "https://marine-api.open-meteo.com/v1/marine?latitude=9.28&longitude=79.12&current=wave_height,wave_direction,wave_period,wind_wave_height,ocean_current_velocity,ocean_current_direction&hourly=wave_height,wave_direction,wave_period&timezone=auto"
    )

    # 2. INCOIS Ocean Data & Information System (ODIS) / PFZ portal
    probe("INCOIS Portal", "https://incois.gov.in/portal/datainfo/pfz.jsp")
    probe("INCOIS WebGIS Capabilities", "https://incois.gov.in/geoserver/wms?service=WMS&version=1.1.1&request=GetCapabilities")

    # 3. MOSDAC / ISRO Open Data
    probe("MOSDAC Home", "https://www.mosdac.gov.in")
    probe("ISRO VEDAS Ocean", "https://vedas.sac.gov.in/ocean")

    # 4. Copernicus Marine Service (Data Access Gateway)
    probe("Copernicus Marine API Gateway", "https://europe.cloudferro.com")
    probe("Copernicus Marine Data Store", "https://data.marine.copernicus.eu")

    # 5. IMD (India Meteorological Department)
    probe("IMD Mausam Portal", "https://mausam.imd.gov.in")
