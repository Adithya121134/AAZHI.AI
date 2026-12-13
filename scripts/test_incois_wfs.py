import urllib.request
import ssl
import json

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

# Test WFS GetFeature on INCOIS GeoServer
wfs_url = "https://incois.gov.in/geoserver/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=PFZ_LandingCentres:LandingCenters_29Apr2024&maxFeatures=5&outputFormat=application/json"
req = urllib.request.Request(wfs_url, headers={"User-Agent": "AAZHI-Marine-Research/1.0"})

try:
    with urllib.request.urlopen(req, timeout=15, context=ctx) as resp:
        content_type = resp.headers.get("Content-Type", "")
        data = resp.read()
        print(f"WFS Status: {resp.status}, Content-Type: {content_type}, Size: {len(data)}")
        parsed = json.loads(data.decode("utf-8"))
        print(f"Features returned: {len(parsed.get('features', []))}")
        if parsed.get('features'):
            sample = parsed['features'][0]
            print(f"Sample properties: {sample.get('properties')}")
            print(f"Sample geometry: {sample.get('geometry')}")
except Exception as e:
    print(f"WFS Error: {e}")
