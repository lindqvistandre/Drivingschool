/* ═══════════════════════════════════════════════════════════════
   INTEGRATIONSPROV — bygger världen och kör bilen på riktigt
   ───────────────────────────────────────────────────────────────
   tester.js provar enskilda funktioner. Det här provet kör hela
   kedjan som en användare gör: bygg världen, placera bilen, håll in
   gasen, och kontrollera att bilen rör sig längs vägen utan att
   någon regel bryts av misstag.

   Använder den riktiga three.js (samma version som sidan, r128), så
   att husbygge, skuggor och instansering körs på riktigt. Bara
   WebGL-ritningen och canvas ersätts.

   Körs mot övningsområdet, och mot varje kartfil i data/ som finns.
   Körs med:  node integration.js [sökväg till kora.html]
   ═══════════════════════════════════════════════════════════════ */
const fs = require("fs"), pathMod = require("path"), vm = require("vm");
const sokvag = process.argv[2] || pathMod.join(__dirname, "kora.html");
const miljo = require("./miljo.js");
const APP = miljo.laddaApp(sokvag);

let THREE;
try{ THREE = require(pathMod.join(__dirname, "node_modules", "three")); }
catch(e){
  console.log("three saknas — kör  npm install  först. Integrationsprovet hoppas över.");
  process.exit(0);
}

let fel = 0, prov = 0;
const grupp = t => console.log("\n── " + t);
const ok = (v, text, extra = "") => {
  prov++;
  if(v) console.log("   ok   " + text + (extra !== "" ? "  (" + extra + ")" : ""));
  else { console.log("   FEL  " + text + (extra !== "" ? "  → " + extra : "")); fel++; }
};

/* Låtsas-webbläsare, men med riktig three */
miljo.stall(global, APP.katalog);
global.THREE = THREE;
THREE.WebGLRenderer = function(){
  return { setPixelRatio(){}, setSize(){}, render(){}, dispose(){},
    shadowMap:{ enabled:false, type:0 },
    domElement: Object.assign(global.document.createElement("canvas"), { remove(){} }) };
};

/* Ladda appens filer en och en, som separata <script>-taggar */
for(const f of APP.filer) vm.runInThisContext(f.kod, { filename:f.namn });

/* Hjälpfunktion som körs inne i appens globala miljö */
const iApp = kod => vm.runInThisContext(kod);

function rivVarld(){
  iApp(`
    vagsegment = []; rutnat = new Map(); husrutnat = new Map();
    korsningar = []; skyltlista = []; signaler = []; startSegment = null;
    trafik = []; grafNoder = new Map(); grafLista = []; fragepunkter = [];
    aktivFraga = null; anmarkningar = []; senasteAnmarkning = {};
    tangent = {}; TEXTURER = null; skuggsol = null; kurshistorik = []; blinkers = 0;
    korning = { x:0, z:0, kurs:0, fart:0, ratt:0 };
  `);
}

function korVarld(namn, element, omrade){
  grupp(namn);
  rivVarld();
  global.__element = element;
  global.__omrade = omrade;
  let antalVagar = 0;
  try{
    antalVagar = iApp(`(() => {
      valtOmrade = __omrade;
      origo = { lat:valtOmrade.lat, lng:valtOmrade.lng };
      initScen();
      const n = byggVarld(__element);
      byggGraf();
      bil = byggBil();
      aterstall();
      placeraFragor();
      return n;
    })()`);
  }catch(e){
    ok(false, "världen byggs utan fel", (e && e.message) + " | " + String(e && e.stack).split("\n").slice(1,4).join(" | "));
    return;
  }
  const st = iApp("statistik");
  ok(antalVagar > 0, "vägar byggs", antalVagar);
  ok(st.hus >= 0, "hus slås ihop utan fel", st.hus);
  ok(st.trad > 0, "träd ställs ut", st.trad);
  ok(st.lyktor > 0, "lyktstolpar ställs ut", st.lyktor);
  ok(iApp("skyltlista.length") > 0, "skyltar ställs ut", iApp("skyltlista.length"));
  /* Fasta skyltar: står till höger om vägen och vänder framsidan mot trafiken */
  {
    const r = iApp(`(() => {
      let fasta = 0, fel = 0, matta = 0, hoger = 0;
      const rutnatRunt = (x, z) => {
        const i = Math.floor(x/RUTA), j = Math.floor(z/RUTA), ut = [];
        for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++){
          const l = rutnat.get((i+a) + ":" + (j+b)); if(l) ut.push(...l);
        }
        return ut;
      };
      for(const s of skyltlista){
        if(s.vinkel === undefined) continue;
        fasta++;
        // framsidan (lokal +z efter rotation) ska peka mot mötande trafik: -(sin v, cos v)
        const ry = s.mesh.parent.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry);
        const tx = -Math.sin(s.vinkel), tz = -Math.cos(s.vinkel);
        if(fx*tx + fz*tz < 0.9) fel++;
        // Höger sida: mät mot närmaste segment som går i ungefär samma riktning
        const ux = Math.sin(s.vinkel), uz = Math.cos(s.vinkel);
        let bast = null, ba = Infinity;
        for(const g of rutnatRunt(s.x, s.z)){
          const dx = g.bx-g.ax, dz = g.bz-g.az, L = Math.hypot(dx,dz) || 1;
          if(Math.abs((dx*ux + dz*uz)/L) < 0.7) continue;
          const d = avstandTillSegment(s.x, s.z, g);
          if(d < ba){ ba = d; bast = g; }
        }
        if(bast && ba < 15){
          matta++;
          const dx = bast.bx-bast.ax, dz = bast.bz-bast.az, L2 = dx*dx+dz*dz || 1;
          let t = ((s.x-bast.ax)*dx + (s.z-bast.az)*dz)/L2; t = Math.max(0, Math.min(1, t));
          const px = bast.ax + t*dx, pz = bast.az + t*dz, h = hogerOm(ux, uz);
          if((s.x-px)*h.x + (s.z-pz)*h.z > 0) hoger++;
        }
      }
      return { fasta, fel, matta, hoger, typer: Object.keys(statistikSkyltar).join(",") };
    })()`);
    ok(r.fel === 0, "fasta skyltar vänds mot trafiken", r.fasta + " fasta, " + r.fel + " fel");
    ok(r.matta === 0 || r.hoger / r.matta >= 0.8, "fasta skyltar står till höger",
       r.hoger + "/" + r.matta);
    if(namn !== "Övningsområdet")
      ok(r.fasta > 0, "riktade skyltar finns", r.typer);
  }
  ok(iApp("grafLista.length") > 0, "vägnätet blir en graf", iApp("grafLista.length") + " noder");

  /* Startläget ska vara på vägen, i höger körfält */
  const start = iApp(`({ x:korning.x, z:korning.z, kurs:korning.kurs,
      seg:startSegment, side:startSegment ? sidolage(startSegment) : null,
      vag:narmasteVag(korning.x, korning.z) })`);
  ok(start.seg && !start.seg.rondell, "startar på ett vanligt gatusegment",
     start.seg ? (start.seg.namn || start.seg.typ) : "inget");
  ok(start.vag.seg && start.vag.avstand <= start.vag.seg.halvbredd,
     "startar på vägbanan", start.vag.avstand.toFixed(2) + " m från mitten");
  ok(start.seg.enkel || start.side > 0.5, "startar i höger körfält",
     start.side !== null ? start.side.toFixed(2) + " m" : "–");

  const antalFragor = iApp("fragepunkter.length");
  const naraStart = iApp(`fragepunkter.filter(p => Math.hypot(p.x-korning.x, p.z-korning.z) < 80).length`);
  ok(naraStart === 0, "ingen fråga ligger direkt vid startplatsen", antalFragor + " frågor totalt");
  /* Frågorna stoppar bilen när de öppnas. Körproven nedan ska mäta körningen,
     så frågorna tas bort här — annars blir provet beroende av slumpen. */
  iApp("fragepunkter = []; aktivFraga = null;");

  /* Kör rakt fram med gasen i tre sekunder, 60 bilder per sekund */
  iApp(`tangent["w"] = true;`);
  for(let i = 0; i < 180; i++) iApp("uppdatera(1/60)");
  iApp(`tangent["w"] = false; tangent["s"] = true;`);
  for(let i = 0; i < 150; i++) iApp("uppdatera(1/60)");
  iApp(`tangent["s"] = false;`);
  const stilla = iApp("korning.fart");
  const efterBroms = iApp(`({ x:korning.x, z:korning.z, fart:korning.fart,
      ut:utanforVag, anm:anmarkningar.map(a => a.typ) })`);
  /* Släpp bromsen och tryck igen: nu ska bilen backa, men sakta */
  for(let i = 0; i < 10; i++) iApp("uppdatera(1/60)");
  iApp(`tangent["s"] = true;`);
  for(let i = 0; i < 240; i++) iApp("uppdatera(1/60)");
  const back = iApp("korning.fart");
  iApp(`tangent["s"] = false; korning.fart = 0;`);

  const efter = efterBroms;
  const strack = Math.hypot(efter.x - start.x, efter.z - start.z);
  ok(strack > 8, "bilen rör sig framåt", strack.toFixed(1) + " m");
  ok(Math.abs(stilla) < 0.05, "bromsen stannar bilen och håller den stilla",
     (stilla*3.6).toFixed(1) + " km/h");
  ok(back < -0.5 && back >= -2.81, "nytt tryck på bromsen backar, högst 10 km/h",
     (back*3.6).toFixed(1) + " km/h");
  const riktning = Math.atan2(efter.x - start.x, efter.z - start.z);
  const avvik = Math.abs(((riktning - start.kurs) * 180/Math.PI + 540) % 360 - 180);
  ok(avvik < 15, "bilen rör sig åt det håll den pekar", avvik.toFixed(1) + "°");
  const felaktiga = efter.anm.filter(a => ["felSida","motEnkel","rondell","utanfor",
                                           "krockHus","tecken"].includes(a));
  ok(felaktiga.length === 0, "rak körning i höger körfält ger ingen anmärkning",
     felaktiga.join(", ") || "inga");

  /* Hitta dit: mål, rutt, vägbeskrivning, och framme vid målet */
  iApp(`aterstall(); fragepunkter = []; sattNavLage("hitta");`);
  const nav = iApp(`({ mal: navMal && navMal.namn, rutt: navRutt.length,
      ins: navInstruktioner.map(i => i.text),
      tillaten: navRutt.every((n, i) => i === 0 || (kantMellan(navRutt[i-1], n) || {}).tillaten !== false),
      langd: vaglangd(navRutt) })`);
  ok(!!nav.mal, "Hitta dit väljer en gata som mål", nav.mal || "inget");
  ok(nav.rutt > 1, "en väg dit räknas fram", Math.round(nav.langd) + " m");
  ok(nav.tillaten, "vägen kör aldrig mot färdriktningen på enkelriktat");
  ok(nav.ins.length >= 1 && nav.ins[nav.ins.length-1].startsWith("Du är framme"),
     "vägbeskrivningen slutar vid målet", nav.ins.slice(0,2).join(" / "));
  /* Följ rutten nod för nod, som en förare som gör rätt */
  const fore = iApp("navAvklarade");
  iApp(`(() => {
    const vag = navRutt.slice();
    for(let i = 1; i < vag.length; i++){
      const a = vag[i-1], b = vag[i];
      korning.x = b.x; korning.z = b.z;
      korning.kurs = Math.atan2(b.x - a.x, b.z - a.z); korning.fart = 0;
      uppdateraNavigering();
      if(navAvklarade > ${"${fore}"}) break;
    }
  })()`.replace("${fore}", String(fore)));
  ok(iApp("navAvklarade") > fore, "när man följer vägen räknas målet som klart");
  ok(iApp("!!navMal"), "ett nytt mål väljs direkt efteråt", iApp("navMal && navMal.namn"));
  iApp(`sattNavLage("fri");`);

  /* Kör mot färdriktningen på fel sida: ska ge anmärkning */
  iApp(`anmarkningar = []; senasteAnmarkning = {};`);
  const testSeg = iApp(`vagsegment.find(s => !s.enkel && s.halvbredd >= 2.6 &&
      Math.hypot(s.bx-s.ax, s.bz-s.az) > 60) || null`);
  if(testSeg){
    global.__seg = testSeg;
    iApp(`
      { const s = __seg, dx = s.bx-s.ax, dz = s.bz-s.az, l = Math.hypot(dx,dz);
        const ux = dx/l, uz = dz/l, r = hogerOm(ux, uz);
        // Vänster körfält, i segmentets riktning
        korning.x = s.ax + ux*10 - r.x*s.halvbredd/2;
        korning.z = s.az + uz*10 - r.z*s.halvbredd/2;
        korning.kurs = Math.atan2(ux, uz); korning.fart = 8; korning.ratt = 0; }
    `);
    for(let i = 0; i < 150; i++) iApp("korning.fart = 8; uppdatera(1/60)");
    ok(iApp(`anmarkningar.some(a => a.typ === "felSida")`),
       "körning i vänster körfält ger anmärkningen Fel sida");
  }
}

/* 1. Övningsområdet — finns alltid */
korVarld("Övningsområdet", iApp("valtOmrade = OMRADEN[0]; ovningsomrade()"), iApp("OMRADEN[0]"));

/* 2. Varje hämtad kartfil i data/ */
const dataKat = pathMod.join(APP.katalog, "data");
const omraden = iApp("OMRADEN");
if(fs.existsSync(dataKat)){
  for(const o of omraden){
    const fil = pathMod.join(dataKat, iApp(`datafilnamn(${JSON.stringify(o.namn)})`));
    if(!fs.existsSync(fil)) continue;
    const d = JSON.parse(fs.readFileSync(fil, "utf8"));
    korVarld(`${o.namn} — riktig OSM-data (${d.hamtad}, ${d.elements.length} element)`,
             d.elements, o);
  }
}

console.log("\n" + "─".repeat(52));
console.log(fel === 0 ? `ALLA ${prov} INTEGRATIONSPROV GODKÄNDA`
                      : `${fel} AV ${prov} INTEGRATIONSPROV MISSLYCKADES`);
process.exit(fel ? 1 : 0);
