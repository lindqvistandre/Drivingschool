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

function korVarld(namn, element, omrade, mly){
  grupp(namn);
  rivVarld();
  global.__element = element;
  global.__omrade = omrade;
  global.__mly = mly || [];
  let antalVagar = 0;
  try{
    antalVagar = iApp(`(() => {
      valtOmrade = __omrade;
      mapillarySkyltar = __mly;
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
  /* Släpp bromsen och tryck igen: bilen ska inte backa — på rälsen
     finns ingen back, och ingen kan backa ut i mötande körfält */
  for(let i = 0; i < 10; i++) iApp("uppdatera(1/60)");
  iApp(`tangent["s"] = true;`);
  for(let i = 0; i < 120; i++) iApp("uppdatera(1/60)");
  const back = iApp("korning.fart");
  iApp(`tangent["s"] = false; korning.fart = 0;`);

  const efter = efterBroms;
  const strack = Math.hypot(efter.x - start.x, efter.z - start.z);
  ok(strack > 8, "bilen rör sig framåt", strack.toFixed(1) + " m");
  ok(Math.abs(stilla) < 0.05, "bromsen stannar bilen och håller den stilla",
     (stilla*3.6).toFixed(1) + " km/h");
  ok(back === 0, "bromsen backar aldrig bilen", (back*3.6).toFixed(1) + " km/h");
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

  /* Rälsen: kör i tre minuter med slumpade val i korsningarna.
     Bilen ska aldrig lämna vägbanan, aldrig ligga i vänster körfält på
     en dubbelriktad gata och aldrig köra mot enkelriktat. */
  iApp(`aterstall(); anmarkningar = []; senasteAnmarkning = {}; seddaSkyltar = new Set();`);
  const r = iApp(`(() => {
    let utanfor = 0, vanster = 0, motEnkel = 0, rutor = 0, korsningar = 0, valda = 0,
        svangt = 0, framforFel = 0, maxFram = 0, stod = 0, meter = 0, narmast = 0;
    let slump = 7;
    const nasta = () => (slump = (slump * 16807) % 2147483647) / 2147483647;
    let forraFran = rals.fran;
    for(let i = 0; i < 180*30; i++){
      tangent["w"] = korning.fart < 9;
      if(i % 30 === 0){
        const k = nastaKorsning(60);
        if(k && !k.atervand && svangval === 0 && nasta() < 0.6){ valjSvang(nasta() < 0.5 ? -1 : 1); valda++; }
      }
      if(vantarVal && korning.fart === 0){ stod++; valjSvang(nasta() < 0.5 ? -1 : 1); }
      const x0 = korning.x, z0 = korning.z;
      uppdatera(1/30);
      meter += Math.hypot(korning.x - x0, korning.z - z0);
      if(rals.fran !== forraFran){ korsningar++; forraFran = rals.fran; }
      if(i % 10) continue;
      rutor++;
      const s = rals.kant.seg;
      if(avstandTillSegment(korning.x, korning.z, s) > s.halvbredd + 0.3) utanfor++;
      const dx = rals.kant.till.x - rals.fran.x, dz = rals.kant.till.z - rals.fran.z;
      const l = Math.hypot(dx, dz) || 1, h = hogerOm(dx/l, dz/l);
      const sida = (korning.x - rals.fran.x)*h.x + (korning.z - rals.fran.z)*h.z;
      if(!s.enkel && sida < 0.3) vanster++;
      if(!rals.kant.tillaten) motEnkel++;
      {
        try{ const f = skyltarFramfor(220); maxFram = Math.max(maxFram, f.length);
          if(f.some(q => q.avstand < 12)) narmast++; ritaFramfor(); }
        catch(e){ framforFel++; }
      }
    }
    tangent["w"] = false;
    return { utanfor, vanster, motEnkel, rutor, korsningar, valda, framforFel, maxFram,
             stod, meter:Math.round(meter), sedda:seddaSkyltar.size, narmast,
             anm:anmarkningar.map(a => a.typ) };
  })()`);
  ok(r.meter > 300, "bilen kör vidare genom vägnätet", r.meter + " m, " + r.korsningar + " noder");
  ok(r.utanfor === 0, "bilen lämnar aldrig vägbanan", r.utanfor + " av " + r.rutor);
  ok(r.vanster === 0, "bilen ligger alltid i höger körfält", r.vanster + " av " + r.rutor);
  ok(r.motEnkel === 0, "bilen kör aldrig mot enkelriktat", r.motEnkel);
  ok(r.framforFel === 0, "vägmärken framför räknas utan fel", "som mest " + r.maxFram + " i listan");
  ok(!r.anm.some(a => ["felSida","motEnkel","utanfor","krockHus"].includes(a)),
     "inga anmärkningar som inte längre går att få", r.anm.join(", ") || "inga");
  if(namn !== "Övningsområdet")
    ok(r.narmast === 0 || r.sedda > 0, "passerade vägmärken hamnar i skyltboken",
       r.sedda + " sedda, " + r.narmast + " gånger nära ett märke");

  /* Vänster i nästa korsning: bilen svänger faktiskt åt vänster */
  const sv = iApp(`(() => {
    for(let forsok = 0; forsok < 30; forsok++){
      const s = vagsegment[(forsok * 97) % vagsegment.length];
      if(!startRals(s)) continue;
      const k = nastaKorsning(300);
      if(!k || k.atervand) continue;
      const v = k.alla.find(a => a.tillaten && a.klass === -1);
      if(!v) continue;
      valjSvang(-1);
      const fore = Math.atan2(k.inUx, k.inUz);
      let n = 0;
      while(rals.fran !== k.nod && n++ < 4000){ korning.fart = 8; uppdateraRals(1/30, true, false); }
      const efter = Math.atan2(rals.kant.till.x - k.nod.x, rals.kant.till.z - k.nod.z);
      return { svang: svang(Math.sin(fore), Math.cos(fore), Math.sin(efter), Math.cos(efter)),
               val: svangval, kant: rals.kant === v.kant };
    }
    return null;
  })()`);
  if(sv){
    ok(sv.svang < -0.5 && sv.kant, "Vänster i nästa korsning svänger vänster", (sv.svang*180/Math.PI).toFixed(0) + "°");
    ok(sv.val === 0, "valet nollställs efter korsningen");
  }
  iApp(`aterstall();`);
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
    const sfil = pathMod.join(dataKat, "skyltar-" + iApp(`datafilnamn(${JSON.stringify(o.namn)})`));
    const mly = fs.existsSync(sfil) ? JSON.parse(fs.readFileSync(sfil, "utf8")).skyltar : [];
    korVarld(`${o.namn} — riktig OSM-data (${d.hamtad}, ${d.elements.length} element, ${mly.length} märken från Mapillary)`,
             d.elements, o, mly);
    if(mly.length){
      const st = iApp("statistikSkyltar");
      ok(st.mapillary > mly.length * 0.4, "Mapillarys vägmärken ställs ut i världen",
         st.mapillary + " av " + mly.length);
      ok(st.vajning === 0 && st.fart === 0, "gissade väjnings- och fartmärken ersätts av verkliga",
         "väjning " + st.vajning + ", fart " + st.fart);
    }
  }
}

console.log("\n" + "─".repeat(52));
console.log(fel === 0 ? `ALLA ${prov} INTEGRATIONSPROV GODKÄNDA`
                      : `${fel} AV ${prov} INTEGRATIONSPROV MISSLYCKADES`);
process.exit(fel ? 1 : 0);
