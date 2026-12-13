import urllib.request
import ssl
import xml.etree.ElementTree as ET

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

url = "https://incois.gov.in/geoserver/wms?service=WMS&version=1.1.1&request=GetCapabilities"
req = urllib.request.Request(url, headers={"User-Agent": "AAZHI-Marine-Research/1.0"})

try:
    with urllib.request.urlopen(req, timeout=15, context=ctx) as resp:
        xml_data = resp.read()
        root = ET.fromstring(xml_data)
        layers = []
        for elem in root.iter("Layer"):
            name = elem.find("Name")
            title = elem.find("Title")
            if name is not None and title is not None and name.text:
                layers.append((name.text, title.text))
        print(f"Total layers in INCOIS GeoServer: {len(layers)}")
        print("\nFirst 20 layers:")
        for n, t in layers[:20]:
            print(f"  {n}: {t}")
        # Search for PFZ, SST, or ocean
        print("\nLayers matching 'pfz', 'sst', 'wave', 'chlorophyll':")
        matched = [l for l in layers if any(k in l[0].lower() or (l[1] and k in l[1].lower()) for k in ['pfz', 'sst', 'wave', 'chlorophyll', 'osf', 'fish'])]
        for n, t in matched[:15]:
            print(f"  MATCH: {n} -> {t}")
except Exception as e:
    print(f"Error: {e}")
