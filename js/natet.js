/* ═══ Koordinater: lat/lng → lokala meter ═══ */
function tillMeter(lat, lng){
  const k = Math.cos(origo.lat * Math.PI/180);
  return { x:(lng - origo.lng) * 111320 * k, z:-(lat - origo.lat) * 111320 };
}

/* ═══ Hämta data från Overpass ═══ */
function bbox(o){
  const dLat = o.halv / 111320;
  const dLng = o.halv / (111320 * Math.cos(o.lat * Math.PI/180));
  return `${(o.lat-dLat).toFixed(5)},${(o.lng-dLng).toFixed(5)},${(o.lat+dLat).toFixed(5)},${(o.lng+dLng).toFixed(5)}`;
}

function fraga(o){
  const bb = bbox(o);
  const typer = Object.keys(VAGTYP).join("|");
  return `[out:json][timeout:90];
(
  way["highway"~"^(${typer})$"](${bb});
  node["highway"~"^(give_way|stop|traffic_signals|crossing)$"](${bb});
  way["building"](${bb});
);
out geom;`;
}

function cacheNyckel(o){ return "korkort-varld-" + o.namn; }
function lasCache(o){
  try{
    const d = JSON.parse(localStorage.getItem(cacheNyckel(o)) || "null");
    if(!d || !d.element || !d.element.length) return null;
    const dagar = (Date.now() - d.tid) / 86400000;
    if(dagar > 30) return null;
    return { element:d.element, dagar };
  }catch(e){ return null; }
}
function sparaCache(o, element){
  try{ localStorage.setItem(cacheNyckel(o),
    JSON.stringify({ tid:Date.now(), element })); return true; }
  catch(e){ return false; }        // för stort för webbläsarens lagring
}

/* Samma filnamn som verktyg/hamta_kartdata.py skapar */
function datafilnamn(namn){
  return namn.toLowerCase()
    .replace(/å/g,"a").replace(/ä/g,"a").replace(/ö/g,"o")
    .replace(/ /g,"-").replace(/\+/g,"").replace(/-+/g,"-")
    .replace(/[^-a-z\d]/g,"") + ".json";
}

/* Förhämtad kartdata i repot. Snabbast och belastar inga externa servrar.
   Saknas filen faller vi tillbaka på cache och sedan Overpass. */
/* Vägmärken från Mapillary, hämtade av verktyg/hamta_skyltar.py */
async function hamtaSkyltdata(o){
  mapillarySkyltar = [];
  try{
    const svar = await medTidsgrans("data/skyltar-" + datafilnamn(o.namn), {}, 20000);
    if(!svar.ok) return 0;
    const d = await svar.json();
    mapillarySkyltar = Array.isArray(d.skyltar) ? d.skyltar : [];
  }catch(e){ mapillarySkyltar = []; }
  return mapillarySkyltar.length;
}

async function hamtaForhamtad(o){
  await hamtaSkyltdata(o);
  try{
    const svar = await medTidsgrans("data/" + datafilnamn(o.namn), {}, 30000);
    if(!svar.ok) return null;
    const d = await svar.json();
    if(!d.elements || !d.elements.length) return null;
    logg(`Kartdata från ${d.hamtad || "repot"} · ${d.elements.length} element`);
    return d.elements;
  }catch(e){ return null; }
}

async function hamtaOSM(o){
  framdrift(0.1);
  logg("Läser kartdata…");
  const forhamtad = await hamtaForhamtad(o);
  if(forhamtad) return forhamtad;

  const cache = lasCache(o);
  if(cache){
    logg(`Använder sparad värld (${Math.round(cache.dagar)} dagar gammal, ${cache.element.length} element)`);
    return cache.element;
  }
  const q = fraga(o);
  let natverksfel = 0, sistaFel = null;

  const logg_ = [];
  let forsok = 0;

  // Varje server provas med POST och sedan GET. Vissa nät och mellanservrar
  // släpper bara igenom GET.
  for(const s of SERVRAR){
    for(const metod of ["POST","GET"]){
      forsok++;
      logg(`Hämtar från ${s.namn} (${metod})… försök ${forsok} av ${SERVRAR.length*2}`);
      try{
        const url = metod === "GET" ? s.url + "?data=" + encodeURIComponent(q) : s.url;
        const inst = metod === "POST"
          ? { method:"POST", headers:{ "Content-Type":"application/x-www-form-urlencoded" },
              body:"data=" + encodeURIComponent(q) }
          : { method:"GET" };
        const svar = await medTidsgrans(url, inst, 45000);
        if(!svar.ok){
          logg_.push(`${s.namn} ${metod}: HTTP ${svar.status}`);
          sistaFel = `${s.namn} svarade ${svar.status}`;
          continue;
        }
        const d = await svar.json();
        if(!d.elements || !d.elements.length){
          logg_.push(`${s.namn} ${metod}: tomt svar`);
          continue;
        }
        sparaCache(o, d.elements);
        return d.elements;
      }catch(f){
        if(f.name === "TypeError"){ natverksfel++; logg_.push(`${s.namn} ${metod}: blockerad`); }
        else if(f.name === "AbortError") logg_.push(`${s.namn} ${metod}: timeout`);
        else logg_.push(`${s.namn} ${metod}: ${f.name}`);
        sistaFel = `${s.namn}: ${f.message || f.name}`;
      }
    }
  }

  // Ingen gissning om orsaken — bara vad som faktiskt hände, per server.
  throw new Error(
    "Ingen av servrarna gick att nå.\n\n" + logg_.join("\n") +
    "\n\nTryck Diagnos för en fullständig rapport, eller Övningsområde " +
    "för att köra utan nätet.");
}

/* ═══ Testvärld — ett påhittat rutnät, helt utan nätet ═══
   Finns för att kunna skilja "nätet är blockerat" från "3D-motorn är trasig". */
/* ═══ Diagnos ═══
   Svarar på frågan som felmeddelandet inte kunde: är det sidan, nätet,
   eller en specifik server? Testar varje server för sig, med både POST
   och GET, plus ett kontrollanrop till en server som garanterat har CORS. */
async function medTidsgrans(url, inst, ms){
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try{ return await fetch(url, Object.assign({ signal:ac.signal }, inst)); }
  finally{ clearTimeout(t); }
}

async function diagnos(){
  $("diagnos").disabled = true;
  const rader = [];
  rader.push("Adress:    " + location.origin);
  rader.push("Protokoll: " + location.protocol);
  rader.push("I ram:     " + (window.top !== window.self ? "JA — sandlåda möjlig" : "nej"));
  rader.push("Uppkoppling: " + (navigator.onLine ? "online" : "OFFLINE"));
  rader.push("");
  logg(rader.join("\n"));

  // Kontroll: en server som säkert svarar med CORS
  try{
    const r = await medTidsgrans("https://api.github.com/zen", {}, 12000);
    rader.push("Kontrollanrop (github): " + (r.ok ? "OK" : "HTTP " + r.status));
  }catch(f){
    rader.push("Kontrollanrop (github): BLOCKERAT (" + f.name + ")");
  }
  rader.push("");
  logg(rader.join("\n"));

  // Minsta tänkbara fråga — en enda väg
  const minifraga = '[out:json][timeout:25];way["highway"="secondary"]'
    + '(59.2430,18.0900,59.2450,18.0940);out geom;';

  for(const s of SERVRAR){
    for(const metod of ["POST","GET"]){
      let utfall;
      try{
        const url = metod === "GET"
          ? s.url + "?data=" + encodeURIComponent(minifraga) : s.url;
        const inst = metod === "POST"
          ? { method:"POST", headers:{ "Content-Type":"application/x-www-form-urlencoded" },
              body:"data=" + encodeURIComponent(minifraga) }
          : { method:"GET" };
        const r = await medTidsgrans(url, inst, 25000);
        if(r.ok){
          const d = await r.json();
          utfall = "OK — " + (d.elements ? d.elements.length : 0) + " element";
        } else utfall = "HTTP " + r.status;
      }catch(f){
        utfall = f.name === "AbortError" ? "TIMEOUT efter 25 s"
               : f.name === "TypeError" ? "BLOCKERAT innan nätet" : f.name;
      }
      rader.push(metod.padEnd(5) + s.namn.padEnd(17) + utfall);
      logg(rader.join("\n"));
    }
  }

  rader.push("");
  rader.push("Skicka hela denna text till Claude.");
  logg(rader.join("\n"));
  $("diagnos").disabled = false;
}
$("diagnos").addEventListener("click", diagnos);

