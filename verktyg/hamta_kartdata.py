"""Hämtar vägdata från OpenStreetMap för varje område i js/tillstand.js
och sparar den som data/<område>.json.

Körs av GitHub Actions (.github/workflows/kartdata.yml), eftersom
Overpass inte går att nå från alla miljöer. Appen läser filerna från
samma webbadress som sidan, och faller tillbaka på Overpass om en fil
saknas. Det gör starten snabb och belastar inte de frivilligt drivna
Overpass-servrarna varje gång någon kör.

Körs lokalt med:  python3 verktyg/hamta_kartdata.py [områdesnamn ...]
"""
import json, math, os, re, sys, time, urllib.parse, urllib.request

ROT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SERVRAR = [
    "https://overpass.private.coffee/api/interpreter",
    "https://ovp.dresel.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
]
VAGTYPER = ("motorway|trunk|primary|secondary|tertiary|unclassified|residential|"
            "living_street|service|pedestrian|motorway_link|trunk_link|"
            "primary_link|secondary_link|tertiary_link")
# Taggar som appen använder. Allt annat skalas bort för att hålla filerna små.
BEHALL = {"highway","name","maxspeed","oneway","junction","lanes","building",
          "building:levels","height","natural","leisure","landuse","crossing",
          "traffic_sign","direction","priority_road","bus","service","surface"}


def las_omraden():
    js = open(os.path.join(ROT, "js", "tillstand.js"), encoding="utf-8").read()
    ut = []
    for m in re.finditer(r'\{\s*namn:"([^"]+)",\s*lat:([\d.]+),\s*lng:([\d.]+),\s*halv:(\d+)', js):
        ut.append({"namn": m[1], "lat": float(m[2]), "lng": float(m[3]), "halv": int(m[4])})
    return ut


def filnamn(namn):
    s = namn.lower()
    for a, b in (("å","a"),("ä","a"),("ö","o"),(" ","-"),("+","")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9-]", "", re.sub(r"-+", "-", s)) + ".json"


def fraga(o):
    dlat = o["halv"] / 111320
    dlng = o["halv"] / (111320 * math.cos(math.radians(o["lat"])))
    bb = f'{o["lat"]-dlat:.5f},{o["lng"]-dlng:.5f},{o["lat"]+dlat:.5f},{o["lng"]+dlng:.5f}'
    return f"""[out:json][timeout:180];
(
  way["highway"~"^({VAGTYPER})$"]({bb});
  node["highway"~"^(give_way|stop|traffic_signals|crossing|street_lamp)$"]({bb});
  node["traffic_sign"]({bb});
  node["natural"="tree"]({bb});
  way["building"]({bb});
  way["leisure"~"^(park|playground|pitch)$"]({bb});
  way["landuse"~"^(grass|forest|meadow|recreation_ground|residential)$"]({bb});
  way["natural"~"^(wood|scrub|water)$"]({bb});
);
out geom;"""


def hamta(q):
    data = urllib.parse.urlencode({"data": q}).encode()
    for url in SERVRAR:
        for forsok in range(2):
            try:
                req = urllib.request.Request(url, data=data, headers={
                    "User-Agent": "korkort-soderort/1.0 (github.com/lindqvistandre/Drivingschool)"})
                with urllib.request.urlopen(req, timeout=240) as r:
                    d = json.loads(r.read())
                if d.get("elements"):
                    print(f"  {url}: {len(d['elements'])} element")
                    return d["elements"]
            except Exception as e:
                print(f"  {url}: {e}")
                time.sleep(10)
    return None


def skala(el):
    ut = []
    for e in el:
        t = {k: v for k, v in (e.get("tags") or {}).items() if k in BEHALL}
        if e["type"] == "node":
            ut.append({"type":"node","lat":round(e["lat"],7),"lon":round(e["lon"],7),"tags":t})
        elif e["type"] == "way" and e.get("geometry"):
            g = [{"lat":round(p["lat"],7),"lon":round(p["lon"],7)} for p in e["geometry"] if p]
            ut.append({"type":"way","tags":t,"geometry":g})
    return ut


def main():
    valda = set(sys.argv[1:])
    os.makedirs(os.path.join(ROT, "data"), exist_ok=True)
    index = {}
    for o in las_omraden():
        if valda and o["namn"] not in valda:
            continue
        print(o["namn"])
        el = hamta(fraga(o))
        if not el:
            print("  MISSLYCKADES — behåller ev. tidigare fil")
            continue
        el = skala(el)
        fn = filnamn(o["namn"])
        with open(os.path.join(ROT, "data", fn), "w", encoding="utf-8") as f:
            json.dump({"omrade": o["namn"], "hamtad": time.strftime("%Y-%m-%d"),
                       "kalla": "© OpenStreetMap-bidragsgivare, ODbL",
                       "elements": el}, f, ensure_ascii=False, separators=(",",":"))
        index[o["namn"]] = fn
        time.sleep(5)   # var snäll mot servrarna
    # Uppdatera indexet utan att tappa områden som inte hämtades nu
    ip = os.path.join(ROT, "data", "index.json")
    gammalt = json.load(open(ip, encoding="utf-8")) if os.path.exists(ip) else {}
    gammalt.update(index)
    json.dump(gammalt, open(ip, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("index:", gammalt)


if __name__ == "__main__":
    main()
