/* ═══ Bedömning ═══
   Vägnätet vet vilken gata som är störst, var skyltarna står och var de
   andra bilarna är. Alltså kan appen avgöra om du faktiskt körde rätt,
   inte bara fråga om du vet regeln. */
const REGLER = {
  fortkorning:  { text:"För fort", regel:"Trafikförordningen 3 kap. 17 §" },
  felSida:      { text:"Fel sida av vägen", regel:"Trafikförordningen 3 kap. 7 §" },
  vajning:      { text:"Väjningsplikt — du körde ut framför en bil",
                  regel:"Trafikförordningen 3 kap. 21 §" },
  overgang:     { text:"För fort vid övergångsställe",
                  regel:"Trafikförordningen 3 kap. 15 § p. 3" },
  utanfor:      { text:"Utanför vägbanan", regel:"" },
  krockHus:     { text:"Du körde in i ett hus", regel:"" },
  krockBil:     { text:"Du körde in i en annan bil", regel:"" },
  rottLjus:     { text:"Du körde mot rött", regel:"Vägmärkesförordningen 3 kap." },
  tecken:       { text:"Du svängde utan att blinka",
                  regel:"Trafikförordningen 3 kap. 65 §" },
  motEnkel:     { text:"Du körde mot färdriktningen på en enkelriktad gata",
                  regel:"Trafikförordningen 2 kap. 2 § (anvisning genom vägmärke)" },
  rondell:      { text:"Fel håll i cirkulationsplatsen — kör motsols",
                  regel:"Trafikförordningen 3 kap. 13 §" },
  stopplikt:    { text:"Du stannade inte helt vid stopplikt",
                  regel:"Trafikförordningen 3 kap. 19 §" },
  svangfart:    { text:"För hög fart i svängen — sänk farten före korsningen", regel:"" }
};

function anmark(typ){
  const nu = performance.now();
  if(nu - (senasteAnmarkning[typ] || -9999) < 6000) return;   // inte spamma
  senasteAnmarkning[typ] = nu;
  anmarkningar.push({ typ, tid:nu });
  const r = REGLER[typ];
  $("anm").textContent = r.text + (r.regel ? " · " + r.regel : "");
  $("anm").dataset.pa = "true";
  clearTimeout(anmTimer);
  anmTimer = setTimeout(() => { $("anm").dataset.pa = "false"; }, 4500);
  $("anmrakning").textContent = anmarkningar.length;
}

/* Koordinatsystemet: x pekar österut, z söderut (tillMeter vänder
   latituden). Sett ovanifrån med norr uppåt är "höger om riktningen d"
   därför (−d.z, d.x). Tidigare stod tecknet omvänt, så den som körde på
   höger sida fick anmärkningen "fel sida". Proven bygger nu på verklig
   geografi via tillMeter i stället för på påhittade koordinater. */
function hogerOm(ux, uz){ return { x:-uz, z:ux }; }

/* Signerat sidoläge: positivt = höger om mittlinjen sett i färdriktningen */
function sidolage(seg){
  const dx = seg.bx - seg.ax, dz = seg.bz - seg.az;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx/len, uz = dz/len;
  const r = hogerOm(ux, uz);
  const sida = (korning.x - seg.ax)*r.x + (korning.z - seg.az)*r.z;
  const medstroms = (Math.sin(korning.kurs)*ux + Math.cos(korning.kurs)*uz) > 0;
  return medstroms ? sida : -sida;
}

/* A1: kollision. Rutnät över husens fotavtryck plus avstånd till trafiken. */
/* Husen sparas med sin riktiga form, inte bara en omslutande rektangel.
   Med rektanglar täckte L-formade och snedställda hus vägbanan, och bilen
   krockade mitt på gatan — det syntes först när proven kördes på riktig
   kartdata från Enskede och Årsta. */
function registreraHus(punkter){
  let minX=1e9, maxX=-1e9, minZ=1e9, maxZ=-1e9;
  punkter.forEach(p => { minX=Math.min(minX,p.x); maxX=Math.max(maxX,p.x);
                         minZ=Math.min(minZ,p.z); maxZ=Math.max(maxZ,p.z); });
  const ruta = { minX, maxX, minZ, maxZ, p:punkter };
  for(let i=Math.floor(minX/RUTA); i<=Math.floor(maxX/RUTA); i++)
    for(let j=Math.floor(minZ/RUTA); j<=Math.floor(maxZ/RUTA); j++){
      const n = i+":"+j;
      if(!husrutnat.has(n)) husrutnat.set(n, []);
      husrutnat.get(n).push(ruta);
    }
}

function avstandTillKant(x, z, a, b){
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx*dx + dz*dz;
  let t = l2 ? ((x - a.x)*dx + (z - a.z)*dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (a.x + t*dx), z - (a.z + t*dz));
}

/* Sant om punkten ligger i huset eller närmare än marginal till en vägg */
function traffarHus(x, z, r, marginal){
  if(x < r.minX - marginal || x > r.maxX + marginal ||
     z < r.minZ - marginal || z > r.maxZ + marginal) return false;
  const p = r.p;
  if(!p) return true;
  let inne = false;
  for(let i = 0, j = p.length - 1; i < p.length; j = i++){
    if(((p[i].z > z) !== (p[j].z > z)) &&
       x < (p[j].x - p[i].x) * (z - p[i].z) / (p[j].z - p[i].z) + p[i].x) inne = !inne;
    if(avstandTillKant(x, z, p[j], p[i]) < marginal) return true;
  }
  return inne;
}

function kollision(){
  // Hus — bilens front och bakdel provas, inte bara mittpunkten
  const fx = Math.sin(korning.kurs) * 1.9, fz = Math.cos(korning.kurs) * 1.9;
  const punkter = [[korning.x + fx, korning.z + fz], [korning.x - fx, korning.z - fz]];
  for(const [px, pz] of punkter){
    const lista = husrutnat.get(Math.floor(px/RUTA) + ":" + Math.floor(pz/RUTA));
    if(!lista) continue;
    for(const r of lista) if(traffarHus(px, pz, r, 0.5)) return "hus";
  }
  // Trafik
  for(const b of trafik){
    if(Math.hypot(b.x - korning.x, b.z - korning.z) < 3.4) return "bil";
  }
  return null;
}

/* Bilen flyttas tillbaka till platsen före rörelsen och stannar. Tidigare
   sköts den 1,6 m bakåt varje bild så länge gasen hölls in, och åkte
   därför baklänges genom kvarteret. */
function hanteraKollision(typ, foreX, foreZ){
  const fartVid = Math.abs(korning.fart)*3.6;
  korning.x = foreX; korning.z = foreZ;
  korning.fart = 0;
  if(fartVid > 6) anmark(typ === "hus" ? "krockHus" : "krockBil");
}

/* B3: trafiksignaler som faktiskt växlar */
function uppdateraSignaler(dt){
  for(const s of signaler){
    s.tid -= dt;
    if(s.tid <= 0){
      s.lage = s.lage === "gront" ? "gult" : s.lage === "gult" ? "rott" : "gront";
      s.tid  = s.lage === "gront" ? 14 : s.lage === "gult" ? 3 : 12;
      const f = s.lage === "gront" ? 0x2f8f5b : s.lage === "gult" ? 0xffc300 : 0xc8102e;
      s.lampa.material.color.setHex(f);
    }
  }
}

/* Stopplikt: när du närmar dig ett stoppmärke framför dig noteras den
   lägsta farten. Har du passerat märket utan att komma under 2 km/h
   blev det inget stopp. */
let stoppSpar = new Map();     // skylt -> lägsta fart på väg förbi
function bedomStopplikt(kmh){
  for(const s of skyltlista){
    if(s.typ !== "stop") continue;
    const dx = s.x - korning.x, dz = s.z - korning.z;
    const d = Math.hypot(dx, dz);
    const framfor = (Math.sin(korning.kurs)*dx + Math.cos(korning.kurs)*dz) / (d || 1);
    if(d < 22 && framfor > 0.3){
      stoppSpar.set(s, Math.min(stoppSpar.has(s) ? stoppSpar.get(s) : 999, kmh));
    } else if(stoppSpar.has(s) && (d >= 22 || framfor < -0.2)){
      const lagst = stoppSpar.get(s);
      stoppSpar.delete(s);
      if(d < 30 && lagst > 2) anmark("stopplikt");
    }
  }
}

function bedom(dt, nara){
  if(!nara || !nara.seg) return;
  const kmh = Math.abs(korning.fart) * 3.6;
  const seg = nara.seg;

  // Fortkörning, men bara om det hållit i sig
  if(kmh > seg.grans + 6) tidFortkorning += dt; else tidFortkorning = 0;
  if(tidFortkorning > 1.8){ anmark("fortkorning"); tidFortkorning = 0; }

  // Mot färdriktningen på enkelriktad gata eller i rondell
  if(seg.enkel && kmh > 4 && !utanforVag){
    const dx = seg.bx - seg.ax, dz = seg.bz - seg.az, l = Math.hypot(dx, dz) || 1;
    const lika = (Math.sin(korning.kurs)*dx + Math.cos(korning.kurs)*dz) / l;
    if(lika < -0.35) tidMotEnkel += dt; else tidMotEnkel = 0;
    if(tidMotEnkel > 1.0){ anmark(seg.rondell ? "rondell" : "motEnkel"); tidMotEnkel = 0; }
  } else tidMotEnkel = 0;

  // Fel sida — bara på dubbelriktade gator, och när man faktiskt rör sig
  if(kmh > 12 && !utanforVag && !seg.enkel && seg.halvbredd >= 2.6){
    if(sidolage(seg) < -0.9) tidFelSida += dt; else tidFelSida = 0;
    if(tidFelSida > 1.5){ anmark("felSida"); tidFelSida = 0; }
  } else tidFelSida = 0;

  // Väjningsplikt: just nu kom du från en mindre gata ut på en större
  if(seg.stor && forraSegStor === false && kmh > 4){
    for(const b of trafik){
      const d = Math.hypot(b.x - korning.x, b.z - korning.z);
      if(d > 42) continue;
      // Kommer bilen mot dig, och hinner den fram?
      const mot = Math.hypot(b.x + Math.sin(b.kurs)*b.fart*2 - korning.x,
                             b.z + Math.cos(b.kurs)*b.fart*2 - korning.z);
      if(mot < d){ anmark("vajning"); break; }
    }
  }
  forraSegStor = seg.stor;

  // Övergångsställe: håll låg fart
  for(const s of skyltlista){
    if(s.typ !== "crossing") continue;
    if(Math.hypot(s.x - korning.x, s.z - korning.z) < 16 && kmh > 32){
      anmark("overgang"); break;
    }
  }

  if(utanforVag && kmh > 10) anmark("utanfor");

  bedomStopplikt(kmh);

  // A4: svängde du utan att blinka? Mät hur mycket kursen ändrats
  // den senaste sekunden och jämför med vad blinkersen sa.
  kurshistorik.push({ k:korning.kurs, t:performance.now() });
  while(kurshistorik.length && performance.now() - kurshistorik[0].t > 1400)
    kurshistorik.shift();
  if(kurshistorik.length > 8 && kmh > 8){
    const d = riktningsskillnad(kurshistorik[0].k*180/Math.PI,
                                korning.kurs*180/Math.PI);
    if(d > 55){
      // Ökande kurs = sväng åt vänster (vänstertangenten ökar kursen)
      const svangdeVanster =
        ((korning.kurs - kurshistorik[0].k + Math.PI*3) % (Math.PI*2)) - Math.PI > 0;
      const ratt = svangdeVanster ? -1 : 1;
      if(blinkers !== ratt && !blinkersVidSvang) anmark("tecken");
      kurshistorik.length = 0;
      blinkers = 0;
    }
  }
  blinkersVidSvang = blinkers !== 0;

  // Rött ljus
  for(const s of signaler){
    if(s.lage !== "rott") continue;
    const fram = Math.hypot(s.x - (korning.x + Math.sin(korning.kurs)*5),
                            s.z - (korning.z + Math.cos(korning.kurs)*5));
    if(fram < 7 && kmh > 12){ anmark("rottLjus"); break; }
  }
}

