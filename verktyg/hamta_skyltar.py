"""Hämtar vägmärken som Mapillary har hittat i gatubilder, för varje område
i js/tillstand.js, och sparar dem som data/skyltar-<område>.json.

Mapillary placerar ut ett märke när det syns i flera bilder och kan
trianguleras. Det är verkliga skyltar på verkliga platser — till skillnad
från de märken appen härleder ur vägnätet.

Kräver en Mapillary-token (client token, börjar med MLY|) i miljövariabeln
MAPILLARY_TOKEN. I GitHub läggs den som repo-secret med samma namn:
Settings → Secrets and variables → Actions → New repository secret.

Mapillary kräver att varje bbox-fråga är mindre än 0,01 kvadratgrader,
så området delas upp i rutor.

Körs lokalt med:  MAPILLARY_TOKEN=MLY|... python3 verktyg/hamta_skyltar.py
"""
import json, math, os, sys, time, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hamta_kartdata import las_omraden, filnamn, ROT  # noqa: E402

API = "https://graph.mapillary.com/map_features"
RUTA = 0.006           # grader per ruta (0,006² = 0,000036 kvadratgrader)
KATEGORIER = ("regulatory", "warning", "information")
SENAST = "2021"        # märken som inte setts sedan dess kan vara borttagna


def rutor(o):
    dlat = o["halv"] / 111320
    dlng = o["halv"] / (111320 * math.cos(math.radians(o["lat"])))
    s, n = o["lat"] - dlat, o["lat"] + dlat
    v, e = o["lng"] - dlng, o["lng"] + dlng
    lat = s
    while lat < n:
        lng = v
        while lng < e:
            yield (lng, lat, min(lng + RUTA, e), min(lat + RUTA, n))
            lng += RUTA
        lat += RUTA


def hamta_ruta(token, bb):
    q = urllib.parse.urlencode({
        "fields": "id,object_value,geometry,aligned_direction,last_seen_at",
        "bbox": ",".join(f"{x:.6f}" for x in bb),
        "limit": 2000,
    })
    req = urllib.request.Request(f"{API}?{q}", headers={
        "Authorization": f"OAuth {token}", "User-Agent": "korkort-soderort"})
    for forsok in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r).get("data", [])
        except Exception as e:                       # noqa: BLE001
            print(f"  fel ({e}), försöker igen", flush=True)
            time.sleep(3 * (forsok + 1))
    return []


def main(namn):
    token = os.environ.get("MAPILLARY_TOKEN", "").strip()
    if not token:
        print("MAPILLARY_TOKEN saknas — hoppar över vägmärken från Mapillary.")
        return 0
    os.makedirs(os.path.join(ROT, "data"), exist_ok=True)
    for o in las_omraden():
        if namn and o["namn"] not in namn:
            continue
        sett, ut = set(), []
        for bb in rutor(o):
            for f in hamta_ruta(token, bb):
                v = f.get("object_value", "")
                # Bara vägmärken — inte lyktstolpar, brunnar och vägmarkeringar —
                # och bara sådana som setts de senaste åren.
                if f["id"] in sett or v.split("--")[0] not in KATEGORIER:
                    continue
                if (f.get("last_seen_at") or "9999")[:4] < SENAST:
                    continue
                sett.add(f["id"])
                lng, lat = f["geometry"]["coordinates"]
                ut.append({"id": f["id"], "v": v, "lat": round(lat, 7), "lng": round(lng, 7),
                           "dir": f.get("aligned_direction"),
                           "sedd": (f.get("last_seen_at") or "")[:10]})
            time.sleep(0.3)
        ut.sort(key=lambda s: s["id"])
        fil = os.path.join(ROT, "data", "skyltar-" + filnamn(o["namn"]))
        with open(fil, "w", encoding="utf-8") as h:
            json.dump({"kalla": "Mapillary (CC BY-SA)", "hamtad": time.strftime("%Y-%m-%d"),
                       "skyltar": ut}, h, ensure_ascii=False, separators=(",", ":"))
        print(f"{o['namn']}: {len(ut)} vägmärken", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
