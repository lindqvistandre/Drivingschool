/* ═══════════════════════════════════════════════════════════
   NAVIGERING — lär dig gatorna
   ───────────────────────────────────────────────────────────
   Projektets mål är att man till slut ska kunna gatorna utantill.
   Tre lägen:

     fri      — kör var du vill, minikartan visar var du är
     hitta    — appen väljer en gata, och ger vägbeskrivning med
                gatunamn: "Sväng höger in på Pepparvägen om 120 m"
     minne    — samma mål, men utan vägbeskrivning och utan karta.
                Du måste veta vägen själv.

   Vägen räknas fram med Dijkstra över vägnätets graf och följer
   enkelriktade gator. Den räknas om när du kör fel.
   ═══════════════════════════════════════════════════════════ */

let navLage = "fri";                 // fri | hitta | minne
let navMal = null;                   // { namn, noder:Set, segment:[] }
let navRutt = [];                    // lista av noder från bilen till målet
let navInstruktioner = [];
let navSenastRaknad = 0;
let navStart = 0, navAvklarade = 0, navResultat = [];
let navKomponent = null;             // noderna i vägnätets största sammanhängande del

/* ── Grafhjälp ───────────────────────────────────────────── */
function storstaKomponent(){
  const sedd = new Set();
  let bast = new Set();
  for(const n of grafLista){
    if(sedd.has(n)) continue;
    const del = new Set([n]); sedd.add(n);
    const kö = [n];
    while(kö.length){
      const a = kö.pop();
      for(const u of a.ut) if(!sedd.has(u.till)){ sedd.add(u.till); del.add(u.till); kö.push(u.till); }
    }
    if(del.size > bast.size) bast = del;
  }
  return bast;
}

/* Liten binär heap för Dijkstra */
function nyHeap(){
  const a = [];
  return {
    get storlek(){ return a.length; },
    lagg(nod, prio){
      a.push({ nod, prio });
      let i = a.length - 1;
      while(i > 0){ const f = (i - 1) >> 1; if(a[f].prio <= a[i].prio) break; [a[f], a[i]] = [a[i], a[f]]; i = f; }
    },
    ta(){
      const topp = a[0], sista = a.pop();
      if(a.length){
        a[0] = sista; let i = 0;
        for(;;){
          const v = 2*i + 1, h = v + 1; let m = i;
          if(v < a.length && a[v].prio < a[m].prio) m = v;
          if(h < a.length && a[h].prio < a[m].prio) m = h;
          if(m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
        }
      }
      return topp;
    }
  };
}

/* Kortaste tillåtna väg från startnod till någon av målnoderna.
   Respekterar enkelriktat. Returnerar listan av noder, eller null. */
function kortasteVag(start, mal){
  if(!start || !mal || !mal.size) return null;
  const avst = new Map([[start, 0]]), fran = new Map();
  const heap = nyHeap(); heap.lagg(start, 0);
  while(heap.storlek){
    const { nod, prio } = heap.ta();
    if(prio > (avst.get(nod) ?? Infinity)) continue;
    if(mal.has(nod)){
      const vag = [nod];
      let k = nod;
      while(fran.has(k)){ k = fran.get(k); vag.push(k); }
      return vag.reverse();
    }
    for(const u of nod.ut){
      if(u.tillaten === false) continue;
      const len = Math.hypot(u.seg.bx - u.seg.ax, u.seg.bz - u.seg.az);
      const ny = prio + len;
      if(ny < (avst.get(u.till) ?? Infinity)){
        avst.set(u.till, ny); fran.set(u.till, nod); heap.lagg(u.till, ny);
      }
    }
  }
  return null;
}

function vaglangd(vag){
  let l = 0;
  for(let i = 1; i < vag.length; i++) l += Math.hypot(vag[i].x - vag[i-1].x, vag[i].z - vag[i-1].z);
  return l;
}

/* Kant mellan två intilliggande noder i rutten */
function kantMellan(a, b){
  for(const u of a.ut) if(u.till === b) return u;
  return null;
}

/* Noden som bilen kör mot just nu: segmentets ände i färdriktningen */
function nodFramfor(){
  const n = narmasteVag(korning.x, korning.z);
  if(!n.seg) return null;
  const s = n.seg;
  const framat = Math.sin(korning.kurs)*(s.bx - s.ax) + Math.cos(korning.kurs)*(s.bz - s.az);
  const x = framat >= 0 || s.enkel ? s.bx : s.ax;
  const z = framat >= 0 || s.enkel ? s.bz : s.az;
  return grafNoder.get(nodnyckel(x, z)) || null;
}

/* ── Mål ─────────────────────────────────────────────────── */
function gatorIKomponent(){
  if(!navKomponent) navKomponent = storstaKomponent();
  const gator = new Map();
  for(const n of navKomponent)
    for(const u of n.ut){
      const namn = u.seg.namn;
      if(!namn || u.seg.typ === "service" || u.seg.typ === "pedestrian") continue;
      if(!gator.has(namn)) gator.set(namn, new Set());
      gator.get(namn).add(n);
    }
  return gator;
}

/* Väljer en gata att köra till: inte den man står på, och lagom långt bort */
function valjMal(minst, mest){
  const gator = gatorIKomponent();
  const har = narmasteVag(korning.x, korning.z);
  const nuvarande = har.seg ? har.seg.namn : "";
  const start = nodFramfor();
  const kandidater = [...gator.keys()].filter(n => n !== nuvarande);
  // Blanda och pröva tills en gata ligger inom avståndet
  for(let i = kandidater.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [kandidater[i], kandidater[j]] = [kandidater[j], kandidater[i]];
  }
  for(const namn of kandidater.slice(0, 60)){
    const noder = gator.get(namn);
    const vag = kortasteVag(start, noder);
    if(!vag) continue;
    const l = vaglangd(vag);
    if(l >= minst && l <= mest) return { namn, noder, langd:l };
  }
  // Inget inom intervallet: ta närmaste möjliga
  for(const namn of kandidater){
    const vag = kortasteVag(start, gator.get(namn));
    if(vag && vaglangd(vag) > 80) return { namn, noder:gator.get(namn), langd:vaglangd(vag) };
  }
  return null;
}

function nyttMal(){
  navMal = valjMal(350, 1400);
  navRutt = []; navInstruktioner = [];
  navStart = performance.now();
  navSenastRaknad = 0;
  if(navMal){
    raknaRutt();
    visaNavStatus();
  }
  return navMal;
}

/* ── Vägbeskrivning ──────────────────────────────────────── */
/* Sväng mellan två riktningar: positivt = höger. Använder samma
   definition av höger som resten av appen (hogerOm). */
function svangvinkel(inX, inZ, utX, utZ){
  const l1 = Math.hypot(inX, inZ) || 1, l2 = Math.hypot(utX, utZ) || 1;
  const ux = inX/l1, uz = inZ/l1, vx = utX/l2, vz = utZ/l2;
  const r = hogerOm(ux, uz);
  const sin = vx*r.x + vz*r.z, cos = vx*ux + vz*uz;
  return Math.atan2(sin, cos) * 180/Math.PI;
}

function svangtext(vinkel){
  if(vinkel > 135 || vinkel < -135) return "Vänd";
  if(vinkel > 30)  return "Sväng höger";
  if(vinkel > 12)  return "Håll höger";
  if(vinkel < -30) return "Sväng vänster";
  if(vinkel < -12) return "Håll vänster";
  return "Fortsätt rakt fram";
}

/* Delar rutten i delsträckor per gatunamn och beskriver varje byte */
function byggInstruktioner(vag){
  const ut = [];
  if(!vag || vag.length < 2) return ut;
  let i = 1, nuvarandeNamn = null, iRondell = false, avfarter = 0;
  while(i < vag.length){
    const k = kantMellan(vag[i-1], vag[i]);
    const namn = k ? k.seg.namn : "";
    const rondell = k ? k.seg.rondell : false;
    if(nuvarandeNamn === null) nuvarandeNamn = namn;
    if(rondell && !iRondell){
      iRondell = true; avfarter = 0;
      ut.push({ nod:vag[i-1], text:"Kör in i cirkulationsplatsen", typ:"rondell" });
    } else if(iRondell && rondell){
      // Räkna avfarter som passeras
      if(vag[i-1].ut.some(u => !u.seg.rondell && u.tillaten !== false)) avfarter++;
    } else if(iRondell && !rondell){
      iRondell = false;
      const nr = ["första","andra","tredje","fjärde","femte"][Math.min(avfarter, 4)];
      ut.push({ nod:vag[i-1], text:`Ta ${nr} avfarten` + (namn ? ` in på ${namn}` : ""), typ:"rondell" });
      nuvarandeNamn = namn;
    } else if(namn !== nuvarandeNamn && namn){
      const a = vag[i-2] || vag[i-1], b = vag[i-1], c = vag[i];
      const v = svangvinkel(b.x - a.x, b.z - a.z, c.x - b.x, c.z - b.z);
      const verb = svangtext(v);
      ut.push({ nod:b, text: verb === "Fortsätt rakt fram"
        ? `Fortsätt rakt fram in på ${namn}` : `${verb} in på ${namn}`, vinkel:v, typ:"sving" });
      nuvarandeNamn = namn;
    }
    i++;
  }
  ut.push({ nod:vag[vag.length-1], text:`Du är framme vid ${navMal ? navMal.namn : "målet"}`, typ:"mal" });
  return ut;
}

function raknaRutt(){
  if(!navMal) return;
  const start = nodFramfor();
  const vag = kortasteVag(start, navMal.noder);
  navRutt = vag || [];
  navInstruktioner = byggInstruktioner(navRutt);
  navSenastRaknad = performance.now();
}

/* Avstånd från bilen till rutten — används för att se om man kört fel */
function avstandTillRutt(){
  let bast = Infinity;
  for(let i = 1; i < navRutt.length; i++){
    const a = navRutt[i-1], b = navRutt[i];
    bast = Math.min(bast, avstandTillSegment(korning.x, korning.z,
      { ax:a.x, az:a.z, bx:b.x, bz:b.z }));
  }
  return bast;
}

/* Nästa instruktion som ligger framför bilen längs rutten */
function nastaInstruktion(){
  if(!navInstruktioner.length) return null;
  // Längs-avstånd: hitta närmaste ruttnod och gå framåt därifrån
  let narmast = 0, bastD = Infinity;
  navRutt.forEach((n, i) => {
    const d = Math.hypot(n.x - korning.x, n.z - korning.z);
    if(d < bastD){ bastD = d; narmast = i; }
  });
  const index = new Map(navRutt.map((n, i) => [n, i]));
  for(const ins of navInstruktioner){
    const i = index.get(ins.nod);
    if(i === undefined || i < narmast) continue;
    let l = Math.hypot(navRutt[narmast].x - korning.x, navRutt[narmast].z - korning.z);
    for(let k = narmast + 1; k <= i; k++)
      l += Math.hypot(navRutt[k].x - navRutt[k-1].x, navRutt[k].z - navRutt[k-1].z);
    return { ...ins, avstand:l };
  }
  return null;
}

/* Framme: på målgatan, eller vid den nod där vägen når målgatan. Vid
   själva korsningen kan närmaste segment vara tvärgatan, så enbart
   gatunamnet räcker inte — det visade provet på riktig kartdata. */
function framme(){
  if(!navMal) return false;
  const n = narmasteVag(korning.x, korning.z);
  if(n.seg && n.seg.namn === navMal.namn && n.avstand < n.seg.halvbredd + 3) return true;
  const sista = navRutt[navRutt.length - 1];
  return !!(sista && navMal.noder.has(sista) &&
            Math.hypot(sista.x - korning.x, sista.z - korning.z) < 14);
}

/* Körs varje bild från uppdatera() */
function uppdateraNavigering(){
  if(navLage === "fri" || !navMal) return;
  if(framme()){
    const sek = Math.round((performance.now() - navStart) / 1000);
    navAvklarade++;
    navResultat.push({ mal:navMal.namn, sek, lage:navLage });
    visaNavMeddelande(`Framme vid ${navMal.namn} på ${sek} s`);
    nyttMal();
    return;
  }
  const nu = performance.now();
  // Räkna om när man kört av rutten, eller var tredje sekund
  if(nu - navSenastRaknad > 3000 || (navRutt.length && avstandTillRutt() > 28)) raknaRutt();
}

/* ── Visning ─────────────────────────────────────────────── */
let navMeddelandeTimer = null;
function visaNavMeddelande(t){
  const e = $("navmeddelande");
  e.textContent = t; e.hidden = false;
  clearTimeout(navMeddelandeTimer);
  navMeddelandeTimer = setTimeout(() => { e.hidden = true; }, 3500);
}

function pil(vinkel, typ){
  if(typ === "mal") return "◎";
  if(typ === "rondell") return "↻";
  if(vinkel === undefined) return "↑";
  if(vinkel > 135 || vinkel < -135) return "↶";
  if(vinkel > 30) return "↱";
  if(vinkel > 12) return "↗";
  if(vinkel < -30) return "↰";
  if(vinkel < -12) return "↖";
  return "↑";
}

function visaNavStatus(){
  const panel = $("nav");
  if(navLage === "fri" || !navMal){ panel.hidden = true; return; }
  panel.hidden = false;
  $("nav-mal").textContent = navMal.namn;
  if(navLage === "minne"){
    $("nav-pil").textContent = "?";
    $("nav-text").textContent = "Hitta dit utan hjälp";
    $("nav-avst").textContent = "";
    return;
  }
  const n = nastaInstruktion();
  if(!n){
    $("nav-pil").textContent = "…";
    $("nav-text").textContent = navRutt.length ? "Följ vägen" : "Ingen väg hittades — tryck Nytt mål";
    $("nav-avst").textContent = "";
    return;
  }
  $("nav-pil").textContent = pil(n.vinkel, n.typ);
  $("nav-text").textContent = n.text;
  $("nav-avst").textContent = n.avstand > 1000
    ? (n.avstand/1000).toFixed(1) + " km" : Math.max(10, Math.round(n.avstand/10)*10) + " m";
}

/* ── Minikarta ───────────────────────────────────────────── */
/* Norr uppåt. Det tar längre tid att vänja sig vid än en karta som
   vrider sig, men det är så man bygger en inre karta över området. */
function ritaMinikarta(){
  const c = $("minikarta");
  const synlig = navLage !== "minne";
  c.hidden = !synlig;
  if(!synlig || !c.getContext) return;
  const g = c.getContext("2d");
  if(!g || !g.clearRect) return;
  const W = c.width, H = c.height, skala = W / 420;   // 420 m över kartan
  g.clearRect(0, 0, W, H);
  g.fillStyle = "rgba(25,28,32,0.86)"; g.fillRect(0, 0, W, H);
  const tillSkarm = (x, z) => [W/2 + (x - korning.x)*skala, H/2 + (z - korning.z)*skala];

  // Vägar inom synhåll, via rutnätet
  const ci = Math.floor(korning.x/RUTA), cj = Math.floor(korning.z/RUTA), r = 4;
  const ritade = new Set();
  g.lineCap = "round";
  for(let a = -r; a <= r; a++) for(let b = -r; b <= r; b++){
    const lista = rutnat.get((ci+a) + ":" + (cj+b));
    if(!lista) continue;
    for(const s of lista){
      if(ritade.has(s)) continue; ritade.add(s);
      const mal = navMal && s.namn === navMal.namn && navLage !== "fri";
      g.strokeStyle = mal ? "#4d9ede" : s.stor ? "#c9c6bc" : "#7d848c";
      g.lineWidth = Math.max(1.5, s.halvbredd * 2 * skala) + (mal ? 1.5 : 0);
      const [x1, y1] = tillSkarm(s.ax, s.az), [x2, y2] = tillSkarm(s.bx, s.bz);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
  }
  // Rutten
  if(navLage === "hitta" && navRutt.length > 1){
    g.strokeStyle = "#ffc300"; g.lineWidth = 3;
    g.beginPath();
    navRutt.forEach((n, i) => { const [x, y] = tillSkarm(n.x, n.z); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
  }
  // Bilen som en pil i färdriktningen
  const dx = Math.sin(korning.kurs), dz = Math.cos(korning.kurs);
  const hr = hogerOm(dx, dz);
  g.fillStyle = "#ffffff"; g.strokeStyle = "#191c20"; g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(W/2 + dx*9, H/2 + dz*9);
  g.lineTo(W/2 - dx*6 + hr.x*6, H/2 - dz*6 + hr.z*6);
  g.lineTo(W/2 - dx*6 - hr.x*6, H/2 - dz*6 - hr.z*6);
  g.closePath(); g.fill(); g.stroke();
  // N-markering
  g.fillStyle = "#ffc300"; g.font = "bold 11px sans-serif";
  g.textAlign = "center"; g.fillText("N", W/2, 12);
}

/* ── Lägesval ────────────────────────────────────────────── */
function sattNavLage(lage){
  navLage = lage;
  navKomponent = null;
  if(lage === "fri"){ navMal = null; navRutt = []; }
  else nyttMal();
  visaNavStatus();
  $("nyttmal").hidden = lage === "fri";
}
