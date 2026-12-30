/* ═══ Körning på räls ═══
   Bilen följer alltid sitt eget körfält. Det går inte att köra av vägen,
   in i mötande körfält eller mot färdriktningen på en enkelriktad gata.
   Det föraren gör är det som betyder något i verkligheten: väljer fart,
   väljer väg i korsningarna och läser vägmärkena. */

/* rals = { fran, kant, s, len }:
   fran = noden vi kom från, kant = kanten vi kör på (kant.till = nästa nod),
   s = meter från fran längs kanten. */
let rals = null;
let svangval = 0;          // −1 vänster, 0 rakt fram, 1 höger — gäller nästa korsning
let vantarVal = false;      // stå still vid en korsning där rakt fram inte finns
let skyltRutnat = new Map();
let senasteFramfor = [], senasteKorsning = null;
let tidSvangfart = 0;

const SVANG_GRANS = 35 * Math.PI/180;   // mindre än så räknas som rakt fram

function kantRiktning(fran, kant){
  const dx = kant.till.x - fran.x, dz = kant.till.z - fran.z, l = Math.hypot(dx, dz) || 1;
  return { ux:dx/l, uz:dz/l, len:l };
}

/* Svängvinkel från riktning in till riktning ut. Positiv = höger,
   samma tecken som svangvinkel() i navigeringen. */
function svang(inUx, inUz, utUx, utUz){
  return Math.atan2(inUx*utUz - inUz*utUx, inUx*utUx + inUz*utUz);
}

function klass(v){ return v > SVANG_GRANS ? 1 : v < -SVANG_GRANS ? -1 : 0; }

/* Alla vägar ut ur en nod, utom den vi kom ifrån. tillaten=false är
   förbjudna (enkelriktat åt andra hållet) — de visas men går inte att välja. */
function utfarter(nod, franNod, inUx, inUz){
  return nod.ut.filter(k => k.till !== franNod).map(k => {
    const r = kantRiktning(nod, k);
    const v = svang(inUx, inUz, r.ux, r.uz);
    return { kant:k, vinkel:v, klass:klass(v), tillaten:k.tillaten };
  });
}

/* En korsning är en nod där det finns mer än en tillåten väg framåt.
   Noder med bara en väg är kurvor och följs automatiskt. */
function valjUtfart(alla, val){
  const ok = alla.filter(a => a.tillaten);
  if(ok.length <= 1) return ok[0] || null;
  const mal = val * Math.PI/2;
  const passande = ok.filter(a => a.klass === val);
  if(passande.length)
    return passande.reduce((b, a) => Math.abs(a.vinkel - mal) < Math.abs(b.vinkel - mal) ? a : b);
  if(val !== 0){
    const rakt = ok.filter(a => a.klass === 0);
    if(rakt.length) return rakt.reduce((b, a) => Math.abs(a.vinkel) < Math.abs(b.vinkel) ? a : b);
  }
  return null;              // föraren måste välja
}

function arKorsning(alla){ return alla.filter(a => a.tillaten).length > 1; }

/* Återvändsgata: vänd och kör tillbaka, om det är tillåtet */
function vandning(nod, franNod){
  const k = nod.ut.find(k => k.till === franNod && k.tillaten);
  return k ? { kant:k, vinkel:Math.PI, klass:0, tillaten:true, vand:true } : null;
}

function startRals(seg){
  if(!grafNoder || !grafNoder.size) return false;
  const a = grafNoder.get(nodnyckel(seg.ax, seg.az));
  const b = grafNoder.get(nodnyckel(seg.bx, seg.bz));
  if(!a || !b) return false;
  let fran = a, kant = a.ut.find(k => k.till === b && k.tillaten);
  if(!kant){ fran = b; kant = b.ut.find(k => k.till === a && k.tillaten); }
  if(!kant) return false;
  const r = kantRiktning(fran, kant);
  rals = { fran, kant, s:r.len/2, len:r.len };
  svangval = 0; vantarVal = false;
  placeraPaRals(true);
  return true;
}

/* Bilens position: på kanten, förskjuten till mitten av höger körfält */
function ralsPunkt(fran, kant, s){
  const r = kantRiktning(fran, kant);
  const sido = kant.seg.enkel ? 0 : kant.seg.halvbredd/2;
  const h = hogerOm(r.ux, r.uz);
  return { x:fran.x + r.ux*s + h.x*sido, z:fran.z + r.uz*s + h.z*sido,
           kurs:Math.atan2(r.ux, r.uz) };
}

function placeraPaRals(direkt){
  const p = ralsPunkt(rals.fran, rals.kant, rals.s);
  korning.x = p.x; korning.z = p.z;
  if(direkt) korning.kurs = p.kurs;
  else {
    let d = p.kurs - korning.kurs;
    d = ((d + Math.PI*3) % (Math.PI*2)) - Math.PI;
    korning.kurs += d * Math.min(1, 0.18 + Math.abs(korning.fart)*0.02);
  }
  korning.malKurs = p.kurs;
}

/* Vad händer vid nästa nod? Returnerar utfarten, eller null om bilen
   måste stanna och vänta på ett val. */
function nastaVid(nod, franNod, inUx, inUz, val){
  const alla = utfarter(nod, franNod, inUx, inUz);
  if(!alla.some(a => a.tillaten)) return vandning(nod, franNod);
  return valjUtfart(alla, val);
}

/* Meter kvar till en nod där bilen måste stanna (val saknas), eller Infinity */
function avstandTillStopp(maxM){
  let fran = rals.fran, kant = rals.kant, kvar = rals.len - rals.s, val = svangval;
  let tot = kvar;
  for(let i = 0; i < 40 && tot - kvar < maxM; i++){
    const r = kantRiktning(fran, kant);
    const nod = kant.till;
    const alla = utfarter(nod, fran, r.ux, r.uz);
    const korsn = arKorsning(alla);
    const u = nastaVid(nod, fran, r.ux, r.uz, val);
    if(!u) return tot;
    if(korsn) val = 0;
    const r2 = kantRiktning(nod, u.kant);
    fran = nod; kant = u.kant; kvar = r2.len; tot += kvar;
  }
  return Infinity;
}

function uppdateraRals(dt, gas, broms){
  if(!rals) return;
  const maxFart = 28;                       // m/s ≈ 100 km/h
  if(gas) korning.fart += (korning.fart < 8 ? 2.6 : 1.8) * dt;
  else if(broms) korning.fart -= 7.5 * dt;
  else korning.fart -= Math.min(korning.fart, 0.5 * dt);

  // Måste föraren välja håll längre fram? Då bromsar bilen själv in
  // till korsningen i stället för att köra rakt in i ett hus.
  const stopp = avstandTillStopp(80) - 4;
  vantarVal = stopp < 6;
  if(stopp < Infinity){
    const tillaten = Math.sqrt(Math.max(0, 2 * 5.5 * Math.max(0, stopp)));
    if(korning.fart > tillaten) korning.fart = Math.max(tillaten, korning.fart - 9 * dt);
  }
  korning.fart = Math.max(0, Math.min(maxFart, korning.fart));
  if(korning.fart < 0.05 && !gas) korning.fart = 0;

  let steg = korning.fart * dt;
  if(stopp < Infinity) steg = Math.min(steg, Math.max(0, stopp));
  for(let i = 0; i < 20 && steg > 0; i++){
    const rest = rals.len - rals.s;
    if(steg < rest){ rals.s += steg; break; }
    steg -= rest;
    const r = kantRiktning(rals.fran, rals.kant);
    const nod = rals.kant.till;
    const alla = utfarter(nod, rals.fran, r.ux, r.uz);
    const korsn = arKorsning(alla);
    const u = nastaVid(nod, rals.fran, r.ux, r.uz, svangval);
    if(!u){ rals.s = rals.len; korning.fart = 0; break; }
    if(korsn){
      // För hög fart i en riktig sväng
      if(Math.abs(u.vinkel) > 0.9 && korning.fart > 7.5) anmark("svangfart");
      svangval = 0; blinkers = 0;
    }
    if(u.vand) korning.fart = Math.min(korning.fart, 2);
    const r2 = kantRiktning(nod, u.kant);
    rals = { fran:nod, kant:u.kant, s:0, len:r2.len };
  }
  placeraPaRals(false);
  korstrackaM += korning.fart * dt;
}

/* Välj håll i nästa korsning. Samma knapp igen ångrar valet. */
function valjSvang(v){
  svangval = svangval === v ? 0 : v;
  blinkers = svangval;
}

/* ═══ Vägen framför bilen ═══
   Följer det valda hållet i nästa korsning och rakt fram därefter. */
function framtidaVag(maxM){
  const bitar = [];
  let fran = rals.fran, kant = rals.kant, start = -rals.s, val = svangval;
  for(let i = 0; i < 60 && start < maxM; i++){
    const r = kantRiktning(fran, kant);
    bitar.push({ fran, kant, ax:fran.x, az:fran.z, ux:r.ux, uz:r.uz, len:r.len, start,
                 hb:kant.seg.halvbredd });
    start += r.len;
    const nod = kant.till;
    const alla = utfarter(nod, fran, r.ux, r.uz);
    const korsn = arKorsning(alla);
    const u = nastaVid(nod, fran, r.ux, r.uz, val);
    if(!u || u.vand) break;
    if(korsn) val = 0;
    fran = nod; kant = u.kant;
  }
  return bitar;
}

function indexeraSkyltar(){
  skyltRutnat = new Map();
  skyltlista.forEach(s => {
    if(!s.kod) return;
    const n = Math.floor(s.x/RUTA) + ":" + Math.floor(s.z/RUTA);
    if(!skyltRutnat.has(n)) skyltRutnat.set(n, []);
    skyltRutnat.get(n).push(s);
  });
}

function skyltarNara(x, z, r){
  const ut = [];
  const i0 = Math.floor((x - r)/RUTA), i1 = Math.floor((x + r)/RUTA);
  const j0 = Math.floor((z - r)/RUTA), j1 = Math.floor((z + r)/RUTA);
  for(let i = i0; i <= i1; i++) for(let j = j0; j <= j1; j++){
    const l = skyltRutnat.get(i + ":" + j);
    if(l) ut.push(...l);
  }
  return ut;
}

/* Vägmärken som gäller dig, i ordning, med avstånd längs vägen */
function skyltarFramfor(maxM){
  if(!rals) return [];
  const bitar = framtidaVag(maxM);
  const bast = new Map();
  for(const b of bitar){
    const mx = b.ax + b.ux*b.len/2, mz = b.az + b.uz*b.len/2;
    for(const s of skyltarNara(mx, mz, b.len/2 + 20)){
      if(!s.alla){
        if(s.vinkel === undefined) continue;
        if(Math.sin(s.vinkel)*b.ux + Math.cos(s.vinkel)*b.uz < 0.7) continue;
      }
      const t = (s.x - b.ax)*b.ux + (s.z - b.az)*b.uz;
      if(t < -3 || t > b.len + 3) continue;
      const sid = Math.abs((s.x - b.ax)*-b.uz + (s.z - b.az)*b.ux);
      if(sid > b.hb + (s.alla ? 14 : 7)) continue;
      const d = b.start + t;
      if(d < -2 || d > maxM) continue;
      const tidigare = bast.get(s.id);
      if(!tidigare || d < tidigare.avstand) bast.set(s.id, { skylt:s, avstand:d });
    }
  }
  return [...bast.values()].sort((a, b) => a.avstand - b.avstand);
}

/* Nästa riktiga korsning längs vägen: avstånd och vägarna ut */
function nastaKorsning(maxM){
  if(!rals) return null;
  let fran = rals.fran, kant = rals.kant, avst = rals.len - rals.s, val = svangval;
  for(let i = 0; i < 60 && avst < maxM; i++){
    const r = kantRiktning(fran, kant);
    const nod = kant.till;
    const alla = utfarter(nod, fran, r.ux, r.uz);
    if(alla.length > 1 || !alla.some(a => a.tillaten))
      return { avstand:avst, nod, alla, in:kant, inUx:r.ux, inUz:r.uz,
               val:valjUtfart(alla, val), atervand:!alla.some(a => a.tillaten) };
    const u = alla[0];
    fran = nod; kant = u.kant; avst += kantRiktning(nod, u.kant).len;
  }
  return null;
}

/* Vad ska föraren tänka på i korsningen? Bygger på skyltarna som står
   före den, och på vägnätet. */
function korsningsrad(k, framfor){
  const fore = framfor.filter(f => f.avstand <= k.avstand + 6).map(f => f.skylt.kod);
  const signal = framfor.some(f => f.skylt.kod === "SIGNAL" && Math.abs(f.avstand - k.avstand) < 30);
  const rondell = k.alla.some(a => a.kant.seg.rondell) || fore.includes("D3");
  let foretrade;
  if(fore.includes("B2")) foretrade = "Stopplikt: stanna helt och väj för trafik på korsande väg.";
  else if(rondell) foretrade = "Cirkulationsplats: släpp fram trafik som redan kör runt. Blinka höger före utfarten.";
  else if(fore.includes("B1")) foretrade = "Väjningsplikt: släpp fram trafik på korsande väg.";
  else if(signal) foretrade = "Trafiksignal: följ ljuset. Vid vänstersväng — släpp fram mötande.";
  else if(k.in.seg.huvudled || fore.includes("B4")) foretrade = "Du kör på huvudled — korsande trafik ska väja för dig.";
  else foretrade = "Inget väjningsmärke: högerregeln gäller — väj för fordon från höger.";

  const vagar = k.alla.slice().sort((a, b) => a.vinkel - b.vinkel).map(a => {
    const namn = a.kant.seg.namn || "namnlös väg";
    const pil = a.klass < 0 ? "←" : a.klass > 0 ? "→" : "↑";
    if(!a.tillaten) return { pil, namn, text:"Enkelriktat — förbjudet att köra in", forbjuden:true, klass:a.klass };
    let text = a.klass < 0 ? "Släpp fram mötande och gående du korsar"
             : a.klass > 0 ? "Håll till höger, se upp för cyklister och gående" : "Fortsätt rakt fram";
    // Övergångsställe strax efter svängen?
    const r = kantRiktning(k.nod, a.kant);
    const over = skyltarNara(k.nod.x + r.ux*15, k.nod.z + r.uz*15, 18)
      .some(s => (s.kod === "B3" || s.kod === "A13") &&
        Math.hypot(s.x - (k.nod.x + r.ux*15), s.z - (k.nod.z + r.uz*15)) < 18);
    if(over && a.klass !== 0) text = "Övergångsställe efter svängen — släpp fram gående";
    return { pil, namn, text, klass:a.klass, vald: k.val && k.val.kant === a.kant };
  });
  return { foretrade, vagar };
}

/* ═══ Panelerna ═══ */
function bildFor(s){
  const nyckel = s.kod + ":" + (s.tal || "");
  if(!bildFor.cache[nyckel]){
    let src = "";
    try{ const c = skyltCanvas(s.kod, s.tal, 1); src = c.toDataURL ? c.toDataURL() : ""; }catch(e){}
    bildFor.cache[nyckel] = src;
  }
  return bildFor.cache[nyckel];
}
bildFor.cache = {};

function ritaFramfor(){
  const lista = skyltarFramfor(220);
  senasteFramfor = lista;
  // Räkna skyltar som sedda när du passerar dem
  lista.forEach(f => {
    if(f.avstand < 12 && markeraSedd(f.skylt))
      visaNavMeddelande("Nytt märke: " + skyltNamn(f.skylt.kod, f.skylt.tal));
  });
  const visa = lista.filter(f => f.avstand > -1).slice(0, 4);
  $("framfor").innerHTML = visa.length ? visa.map(skyltRad).join("")
    : '<div class="ftom">Inga vägmärken de närmaste 200 m</div>';

  const k = nastaKorsning(110);
  senasteKorsning = k;
  const ruta = $("korsning");
  if(!k || (k.atervand && k.avstand > 60)){ ruta.hidden = true; return; }
  ruta.hidden = false;
  if(k.atervand){
    ruta.dataset.vantar = "false";
    ruta.innerHTML = "<b>Återvändsgata om " + Math.round(k.avstand) + " m</b>" +
      "<span class=\"kforetrade\">Bilen vänder i slutet.</span>";
    return;
  }
  const r = korsningsrad(k, lista);
  ruta.dataset.vantar = String(vantarVal);
  ruta.innerHTML = "<b>" + (vantarVal ? "Välj håll — vänster eller höger"
                                       : "Korsning om " + Math.round(k.avstand) + " m") + "</b>" +
    "<span class=\"kforetrade\">" + r.foretrade + "</span>" + r.vagar.map(vagRad).join("");
}

function skyltRad(f){
  const s = f.skylt, info = KATALOG[s.kod] || { tank:"" };
  const gissad = s.kalla === "harledd";
  return '<div class="fskylt' + (gissad ? " fskylt--gissad" : "") + '">' +
    '<img alt="" src="' + bildFor(s) + '"><div><b>' + skyltNamn(s.kod, s.tal) + "</b>" +
    "<span>om " + Math.max(0, Math.round(f.avstand)) + " m" + (gissad ? " · härledd" : "") + "</span>" +
    "<em>" + info.tank + "</em></div></div>";
}

function vagRad(v){
  const klasser = "kvag" + (v.forbjuden ? " kvag--nej" : "") + (v.vald ? " kvag--vald" : "");
  return '<div class="' + klasser + '"><i>' + v.pil + "</i><div><b>" + v.namn + "</b>" +
    "<span>" + v.text + "</span></div></div>";
}

/* Fortkörning och stopplikt — det som fortfarande går att göra fel */
let stoppKoll = null;
function bedomRals(dt){
  const kmh = korning.fart * 3.6;
  const seg = rals && rals.kant.seg;
  if(!seg) return;
  aktuellGrans = seg.grans; aktuellGata = seg.namn || "—";
  if(kmh > seg.grans + 6) tidFortkorning += dt; else tidFortkorning = 0;
  if(tidFortkorning > 1.8){ anmark("fortkorning"); tidFortkorning = 0; }

  // Stopplikt: farten måste ha varit noll de sista 15 metrarna före märket
  const b2 = senasteFramfor.find(f => f.skylt.kod === "B2" && f.avstand < 40);
  if(b2){
    if(!stoppKoll || stoppKoll.id !== b2.skylt.id) stoppKoll = { id:b2.skylt.id, stannade:false };
    if(b2.avstand < 15 && kmh < 0.5) stoppKoll.stannade = true;
    if(b2.avstand < 1 && !stoppKoll.stannade){ anmark("stopplikt"); stoppKoll.stannade = true; }
  }
  // Övergångsställe
  const b3 = senasteFramfor.find(f => f.skylt.kod === "B3" && f.avstand < 14 && f.avstand > -4);
  if(b3 && kmh > 32) anmark("overgang");
}
