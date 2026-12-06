/* ═══ Övningsområdet ═══
   Ett påhittat men genomtänkt bostadsområde i svensk förortsstil. Byggs i
   meter och räknas om till koordinater, så det fungerar var som helst.
   Till skillnad från riktig OSM-data kan vi placera situationerna själva:
   en cirkulationsplats, väjningsplikt, stopplikt, oskyltade korsningar där
   högerregeln gäller, och övergångsställen vid skolan. */
function ovningsomrade(){
  const el = [];
  const k = Math.cos(valtOmrade.lat * Math.PI/180);
  const P = (x, z) => ({ lat: valtOmrade.lat - z/111320,
                         lon: valtOmrade.lng + x/(111320*k) });
  const vag = (namn, typ, fart, punkter, extra={}) =>
    el.push({ type:"way", tags:Object.assign({ highway:typ, name:namn,
      maxspeed:String(fart) }, extra), geometry:punkter.map(p => P(p[0], p[1])) });
  const skylt = (typ, x, z) =>
    el.push({ type:"node", tags:{ highway:typ }, ...P(x, z) });

  // Huvudgatan, nord–syd, 50 km/h
  vag("Söderleden", "secondary", 50, [[0,-430],[0,-120],[0,0],[0,160],[0,420]]);

  // Cirkulationsplats i söder — tolv punkter ger en mjuk cirkel
  const r = 19, cz = 470, ring = [];
  for(let i = 0; i <= 12; i++){
    const a = i/12 * Math.PI * 2;
    ring.push([Math.sin(a)*r, cz + Math.cos(a)*r]);
  }
  vag("Söderleden", "tertiary", 30, ring, { junction:"roundabout", oneway:"yes" });
  vag("Söderleden", "secondary", 50, [[0,420],[0,cz-r]]);
  vag("Farstavägen", "secondary", 50, [[r,cz],[260,cz]]);
  vag("Ekängsvägen", "secondary", 50, [[0,cz+r],[0,cz+200]]);

  // Bostadsgator väster om huvudgatan, 30 km/h
  [-200, 0, 200].forEach((z, i) => {
    vag("Björkstigen " + (i+1), "residential", 30, [[0,z],[-130,z],[-290,z]]);
  });
  vag("Lönnvägen", "residential", 30, [[-130,-260],[-130,-200],[-130,0],[-130,200],[-130,260]]);
  vag("Aspstigen", "residential", 30, [[-290,-240],[-290,0],[-290,240]]);

  // Väjningsplikt där bostadsgatorna möter huvudgatan
  [-200, 0, 200].forEach(z => skylt("give_way", -13, z - 7));
  // Stopplikt i den skymda korsningen
  skylt("stop", -277, -8);
  // Korsningarna mellan Lönnvägen och Björkstigen lämnas oskyltade — där
  // gäller högerregeln, vilket är precis vad som ska övas.

  // Skolan: övergångsställen och en 30-sträcka
  vag("Skolgatan", "residential", 30, [[0,-120],[180,-120],[320,-120]]);
  skylt("crossing", 60, -120);
  skylt("crossing", 140, -120);
  skylt("traffic_signals", 8, -112);

  // Byggnader längs gatorna
  const hus = (x, z, b, d, van) => el.push({ type:"way",
    tags:{ building:"yes", "building:levels":String(van) },
    geometry:[P(x,z), P(x+b,z), P(x+b,z+d), P(x,z+d), P(x,z)] });
  for(let i = 0; i < 6; i++){
    hus(-110, -250 + i*90, 44, 48, 3 + i % 3);
    hus(-270, -230 + i*90, 40, 44, 2 + i % 3);
    hus(28, -330 + i*110, 58, 60, 4 + i % 4);
  }
  hus(190, -210, 120, 70, 2);          // skolan
  hus(60, 300, 90, 80, 6);
  hus(-90, 330, 70, 70, 5);

  return el;
}


/* ═══ Bygg världen ═══ */
function byggVarld(element){
  const vagar = [], byggnader = [], noder = [];
  element.forEach(e => {
    if(e.type === "node" && e.tags) noder.push(e);
    else if(e.type === "way" && e.geometry){
      if(e.tags && e.tags.highway && VAGTYP[e.tags.highway]) vagar.push(e);
      else if(e.tags && e.tags.building) byggnader.push(e);
    }
  });
  logg(`${vagar.length} vägar, ${byggnader.length} byggnader, ${noder.length} skyltpunkter`);

  byggMark();
  byggVagar(vagar);
  byggByggnader(byggnader);
  byggSkyltar(noder);
  return vagar.length;
}

function byggMark(){
  const g = new THREE.PlaneGeometry(6000, 6000);
  const m = new THREE.MeshLambertMaterial({ color:0x4a5a3e });
  const mark = new THREE.Mesh(g, m);
  mark.rotation.x = -Math.PI/2;
  mark.position.y = -0.06;
  scen.add(mark);
}

/* Lägger en fyrhörning mellan två punkter, med given halvbredd och höjd. */
function band(ut, a, b, hb, y){
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  if(len < 0.05) return;
  const nx = -dz/len*hb, nz = dx/len*hb;
  ut.push(a.x+nx,y,a.z+nz,  a.x-nx,y,a.z-nz,  b.x-nx,y,b.z-nz);
  ut.push(a.x+nx,y,a.z+nz,  b.x-nx,y,b.z-nz,  b.x+nx,y,b.z+nz);
}

/* Rund platta i en skarv. Utan dessa blir det ett hål i asfalten i varje
   kurva och korsning — det var det som fick världen att se trasig ut. */
function platta(ut, p, r, y, kanter = 9){
  for(let i = 0; i < kanter; i++){
    const a1 = i/kanter * Math.PI*2, a2 = (i+1)/kanter * Math.PI*2;
    ut.push(p.x, y, p.z);
    ut.push(p.x + Math.cos(a1)*r, y, p.z + Math.sin(a1)*r);
    ut.push(p.x + Math.cos(a2)*r, y, p.z + Math.sin(a2)*r);
  }
}

/* En korsning är en punkt som delas av minst två olika gator — oavsett
   om den ligger i gatans ände eller mitt på den. En T-korsning är en
   sidogata vars ände möter mitten av en huvudgata; att bara räkna
   ändpunkter missade alltså de flesta korsningar. */
function korsningspunkter(vagar){
  const gator = new Map();         // nodnyckel -> mängd av gatu-index
  const pos = new Map();
  vagar.forEach((v, i) => v.geometry.forEach(q => {
    const p = tillMeter(q.lat, q.lon);
    const n = nodnyckel(p.x, p.z);
    if(!gator.has(n)){ gator.set(n, new Set()); pos.set(n, p); }
    gator.get(n).add(i);
  }));
  const ut = [];
  gator.forEach((s, n) => { if(s.size >= 2) ut.push(pos.get(n)); });
  return ut;
}
function naraKorsning(punkter, x, z, r){
  for(const p of punkter) if(Math.abs(p.x-x) < r && Math.abs(p.z-z) < r
     && Math.hypot(p.x-x, p.z-z) < r) return true;
  return false;
}

function byggVagar(vagar){
  const asfalt = [], kant = [], streck = [], trottoar = [];
  korsningar = [];
  const kp = korsningspunkter(vagar);

  vagar.forEach(v => {
    const typ = VAGTYP[v.tags.highway];
    const enkel = arEnkelriktad(v.tags);
    // oneway=-1 betyder att trafiken går mot ritriktningen: vänd geometrin
    // så att segmentets riktning alltid är den tillåtna färdriktningen.
    const geo = v.tags.oneway === "-1" ? v.geometry.slice().reverse() : v.geometry;
    const korfalt = parseInt(v.tags.lanes, 10);
    // Enkelriktade gator är smalare; flerfiliga bredare
    let bredd = typ.b;
    if(enkel && !korfalt) bredd = Math.max(4, typ.b * 0.62);
    if(korfalt >= 2) bredd = Math.max(bredd, korfalt * 3.3);
    const hb = bredd / 2;
    const grans = tolkaFart(v.tags, typ.f);
    const namn = v.tags.name || "";
    const p = geo.map(q => tillMeter(q.lat, q.lon));
    const stor = typ.b >= 8;
    const rondell = v.tags.junction === "roundabout" || v.tags.junction === "circular";

    // Trottoar först, så asfalten lägger sig ovanpå kanten
    if(typ.b >= 5){
      for(let i = 0; i < p.length-1; i++) band(trottoar, p[i], p[i+1], hb+1.7, -0.02);
      p.forEach(q => platta(trottoar, q, hb+1.7, -0.02));
    }

    for(let i = 0; i < p.length-1; i++){
      const a = p[i], b = p[i+1];
      const dx = b.x-a.x, dz = b.z-a.z, len = Math.hypot(dx, dz);
      if(len < 0.3) continue;

      band(asfalt, a, b, hb, 0);

      // Ingen målning genom själva korsningen
      const mittX = (a.x+b.x)/2, mittZ = (a.z+b.z)/2;
      const iKorsning = naraKorsning(kp, mittX, mittZ, hb + 6);

      // Kantlinjer i vitt en bit innanför kanten
      if(typ.b >= 6 && !iKorsning){
        const ex = -dz/len*(hb-0.35), ez = dx/len*(hb-0.35);
        band(kant, {x:a.x+ex, z:a.z+ez}, {x:b.x+ex, z:b.z+ez}, 0.07, 0.015);
        band(kant, {x:a.x-ex, z:a.z-ez}, {x:b.x-ex, z:b.z-ez}, 0.07, 0.015);
      }

      // Streckad mittlinje på större dubbelriktade vägar: 3 m streck, 3 m lucka.
      // Enkelriktade gator och rondeller har ingen mittlinje.
      if(stor && !enkel && !iKorsning){
        const steg = 6, antal = Math.floor(len/steg);
        for(let k = 0; k < antal; k++){
          const t1 = k*steg/len, t2 = (k*steg+3)/len;
          band(streck,
            {x:a.x+dx*t1, z:a.z+dz*t1},
            {x:a.x+dx*t2, z:a.z+dz*t2}, 0.09, 0.02);
        }
      }

      const seg = { ax:a.x, az:a.z, bx:b.x, bz:b.z, halvbredd:hb, grans, namn,
                    typ:v.tags.highway, stor, enkel, rondell,
                    huvudled: v.tags.priority_road === "designated" };
      vagsegment.push(seg);
      registreraIRutnat(seg);
    }

    // Fyll varje skarv
    p.forEach(q => platta(asfalt, q, hb, 0.001));
    // Spara ändpunkterna — används för att hitta korsningar
    korsningar.push({ p:p[0], hb, stor, grans, namn, riktning:p[1] },
                    { p:p[p.length-1], hb, stor, grans, namn, riktning:p[p.length-2] });
  });

  lagg(trottoar, 0x6e6a63, 0);
  lagg(asfalt,   0x33373c, 0);
  lagg(kant,     0xcfcdc2, 0);
  lagg(streck,   0xcfcdc2, 0);
}

function lagg(pos, farg, y){
  if(!pos.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  // DoubleSide är nödvändigt: trianglarnas lindning gör annars att hela
  // vägnätet blir osynligt uppifrån. Det var orsaken till den tomma gräsmattan.
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({
    color:farg, side:THREE.DoubleSide }));
  mesh.position.y = y;
  scen.add(mesh);
}

/* Enkelriktat i OSM: oneway=yes/1/-1, och rondeller är enkelriktade
   även utan taggen. oneway=no och reversible räknas som dubbelriktat. */
function arEnkelriktad(tags){
  if(tags.oneway === "yes" || tags.oneway === "1" || tags.oneway === "-1" ||
     tags.oneway === "true") return true;
  if(tags.oneway === "no") return false;
  return tags.junction === "roundabout" || tags.junction === "circular" ||
         tags.highway === "motorway";
}

/* Svenska OSM-värden som inte är siffror */
const FARTKODER = { "se:urban":50, "se:rural":70, "se:motorway":110,
  "se:living_street":7, "walk":7, "se:walk":7 };

function tolkaFart(tags, standard){
  const kod = String(tags.maxspeed || "").toLowerCase().trim();
  if(FARTKODER[kod]) return FARTKODER[kod];
  if(!tags.maxspeed) return standard;
  const n = parseInt(String(tags.maxspeed).replace(/[^0-9]/g, ""), 10);
  return (n >= 5 && n <= 130) ? n : standard;
}

function byggByggnader(byggnader){
  const grupp = new THREE.Group();
  const farger = [0x5a5048, 0x6b5d52, 0x4f4a46, 0x6a6258, 0x574f49];
  byggnader.slice(0, 1800).forEach((b, i) => {
    const p = b.geometry.map(q => tillMeter(q.lat, q.lon));
    if(p.length < 4) return;
    const form = new THREE.Shape();
    form.moveTo(p[0].x, p[0].z);
    for(let j = 1; j < p.length; j++) form.lineTo(p[j].x, p[j].z);
    let h = 9;
    if(b.tags.height) h = parseFloat(b.tags.height) || 9;
    else if(b.tags["building:levels"]) h = (parseFloat(b.tags["building:levels"]) || 3) * 3.1;
    registreraHus(p);
    let geo;
    try{ geo = new THREE.ExtrudeGeometry(form, { depth:h, bevelEnabled:false }); }
    catch(e){ return; }
    geo.rotateX(Math.PI/2);
    const mesh = new THREE.Mesh(geo,
      new THREE.MeshLambertMaterial({ color:farger[i % farger.length] }));
    mesh.position.y = h;
    grupp.add(mesh);
  });
  scen.add(grupp);
}

/* ═══ Skyltar ═══ */
function skyltTextur(typ){
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.clearRect(0,0,128,128);
  if(typ === "give_way"){
    g.fillStyle = "#c8102e"; g.beginPath();
    g.moveTo(6,16); g.lineTo(122,16); g.lineTo(64,120); g.closePath(); g.fill();
    g.fillStyle = "#ffd94a"; g.beginPath();
    g.moveTo(26,30); g.lineTo(102,30); g.lineTo(64,98); g.closePath(); g.fill();
  } else if(typ === "stop"){
    g.fillStyle = "#c8102e"; g.beginPath();
    for(let i = 0; i < 8; i++){
      const a = Math.PI/8 + i*Math.PI/4;
      const x = 64 + 58*Math.cos(a), y = 64 + 58*Math.sin(a);
      i ? g.lineTo(x,y) : g.moveTo(x,y);
    }
    g.closePath(); g.fill();
    g.fillStyle = "#fff"; g.font = "bold 36px sans-serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("STOPP", 64, 66);
  } else if(typ === "crossing"){
    g.fillStyle = "#0b5aa2"; g.fillRect(14,14,100,100);
    g.fillStyle = "#fff";
    for(let i = 0; i < 4; i++) g.fillRect(34 + i*16, 40, 9, 52);
  } else {
    g.fillStyle = "#2a2a2a"; g.fillRect(44,8,40,112);
    [["#c8102e",30],["#ffc300",62],["#2f8f5b",94]].forEach(([f,y]) => {
      g.fillStyle = f; g.beginPath(); g.arc(64,y,13,0,7); g.fill();
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

/* Hastighetsskylt: vit rund skiva med röd ring */
function fartTextur(tal){
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#c8102e"; g.beginPath(); g.arc(64,64,62,0,7); g.fill();
  g.fillStyle = "#fff";    g.beginPath(); g.arc(64,64,46,0,7); g.fill();
  g.fillStyle = "#111"; g.font = "bold 54px sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(String(tal), 64, 68);
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
}

/* Flera gator möts i samma korsning, och varje gata ville sätta sin egen
   skylt. Utan den här kontrollen klumpade de ihop sig i högar. */
function forNaraAnnanSkylt(x, z, minsta){
  for(const s of skyltlista)
    if(Math.hypot(s.x - x, s.z - z) < minsta) return true;
  return false;
}

function stallSkylt(textur, x, z, storlek, skyltTyp){
  if(skyltTyp !== "traffic_signals" && forNaraAnnanSkylt(x, z, 9)) return false;
  const grupp = new THREE.Group();
  const stolpe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 2.2, 6),
    new THREE.MeshLambertMaterial({ color:0x9aa0a6 }));
  stolpe.position.y = 1.1;
  grupp.add(stolpe);
  const skiva = new THREE.Mesh(
    new THREE.PlaneGeometry(storlek, storlek),
    new THREE.MeshBasicMaterial({ map:textur, transparent:true,
      side:THREE.DoubleSide, depthWrite:false }));
  skiva.position.y = 2.3 + storlek/2;
  grupp.add(skiva);
  grupp.position.set(x, 0, z);
  scen.add(grupp);
  skyltlista.push({ x, z, mesh:skiva, typ:skyltTyp });
  return true;
}

function byggSkyltar(noder){
  const tex = {};
  ["give_way","stop","crossing","traffic_signals"].forEach(t => tex[t] = skyltTextur(t));
  const fartTex = {};

  // 1. Skyltar som faktiskt finns i OSM
  noder.slice(0, 700).forEach(n => {
    if(!tex[n.tags.highway]) return;
    const p = tillMeter(n.lat, n.lon);
    if(n.tags.highway === "traffic_signals"){ byggSignal(p.x, p.z); return; }
    stallSkylt(tex[n.tags.highway], p.x, p.z, 1.5, n.tags.highway);
  });

  // 2. Härledda väjningspliktsmärken.
  //    Svenska bostadsgator har sällan väjningsplikt kartlagd i OSM, men
  //    regeln gäller ändå: den som kommer från en mindre gata ut på en
  //    större har väjningsplikt. Vi letar upp varje sådan mynning i
  //    vägnätet och sätter dit märket själva.
  let satta = 0;
  korsningar.forEach(k => {
    if(k.stor || satta > 120) return;            // bara mindre gator
    const n = narmasteStoraVag(k.p.x, k.p.z);
    if(!n || n.avstand > n.hb + 9) return;
    // Backa 7 m in på den lilla gatan och ställ märket 2,5 m åt sidan
    const dx = k.p.x - k.riktning.x, dz = k.p.z - k.riktning.z;
    const l = Math.hypot(dx, dz) || 1;
    const bx = k.p.x - dx/l*8, bz = k.p.z - dz/l*8;
    if(stallSkylt(tex.give_way, bx - dz/l*(k.hb+1.4), bz + dx/l*(k.hb+1.4), 1.5, "give_way"))
      satta++;
  });

  // 3. Hastighetsskyltar där gränsen ändras
  let fartSatta = 0;
  korsningar.forEach(k => {
    if(fartSatta > 60) return;
    const n = narmasteStoraVag(k.p.x, k.p.z);
    if(!n || n.avstand > n.hb + 9 || n.grans === k.grans) return;
    if(!fartTex[k.grans]) fartTex[k.grans] = fartTextur(k.grans);
    const dx = k.p.x - k.riktning.x, dz = k.p.z - k.riktning.z;
    const l = Math.hypot(dx, dz) || 1;
    if(stallSkylt(fartTex[k.grans],
      k.p.x - dx/l*17 - dz/l*(k.hb+1.4),
      k.p.z - dz/l*17 + dx/l*(k.hb+1.4), 1.3, "fart"))
      fartSatta++;
  });

  logg(`${satta} väjningsplikter och ${fartSatta} hastighetsskyltar härledda ur vägnätet`);
}

/* B3: en riktig signalstolpe med tre lampor */
function byggSignal(x, z){
  const g = new THREE.Group();
  const stolpe = new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.07,3.2,6),
    new THREE.MeshLambertMaterial({ color:0x6f757b }));
  stolpe.position.y = 1.6; g.add(stolpe);
  const lada = new THREE.Mesh(new THREE.BoxGeometry(0.5,1.35,0.3),
    new THREE.MeshLambertMaterial({ color:0x24282c }));
  lada.position.y = 3.6; g.add(lada);
  [[0.42,0xc8102e],[0,0x3a3f44],[-0.42,0x3a3f44]].forEach(([dy,f]) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.16,8,6),
      new THREE.MeshBasicMaterial({ color:f }));
    l.position.set(0, 3.6+dy, 0.17); g.add(l);
  });
  // Den översta lampan används som tillståndsvisare
  const lampa = g.children[2];
  g.position.set(x, 0, z);
  scen.add(g);
  signaler.push({ x, z, lage:"rott", tid:4 + Math.random()*10, lampa });
}

function narmasteStoraVag(x, z){
  const i = Math.floor(x/RUTA), j = Math.floor(z/RUTA);
  let bast = null, ba = Infinity;
  for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++){
    const lista = rutnat.get((i+a) + ":" + (j+b));
    if(!lista) continue;
    for(const s of lista){
      if(!s.stor) continue;
      const d = avstandTillSegment(x, z, s);
      if(d < ba){ ba = d; bast = s; }
    }
  }
  return bast ? { avstand:ba, hb:bast.halvbredd, grans:bast.grans } : null;
}

/* ═══ Rutnät för snabb vägsökning ═══ */
function registreraIRutnat(seg){
  const minX = Math.min(seg.ax, seg.bx), maxX = Math.max(seg.ax, seg.bx);
  const minZ = Math.min(seg.az, seg.bz), maxZ = Math.max(seg.az, seg.bz);
  for(let i = Math.floor(minX/RUTA); i <= Math.floor(maxX/RUTA); i++)
    for(let j = Math.floor(minZ/RUTA); j <= Math.floor(maxZ/RUTA); j++){
      const n = i + ":" + j;
      if(!rutnat.has(n)) rutnat.set(n, []);
      rutnat.get(n).push(seg);
    }
}

/* Minsta vinkel mellan två kurser i grader, 0–180. Klarar nollgränsen. */
function riktningsskillnad(a, b){
  return Math.abs(((a - b) % 360 + 540) % 360 - 180);
}

function avstandTillSegment(x, z, s){
  const dx = s.bx - s.ax, dz = s.bz - s.az;
  const l2 = dx*dx + dz*dz;
  let t = l2 ? ((x - s.ax)*dx + (z - s.az)*dz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (s.ax + t*dx), z - (s.az + t*dz));
}

function narmasteVag(x, z){
  const i = Math.floor(x/RUTA), j = Math.floor(z/RUTA);
  let bast = null, bastAvst = Infinity;
  for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++){
    const lista = rutnat.get((i+a) + ":" + (j+b));
    if(!lista) continue;
    for(const s of lista){
      const d = avstandTillSegment(x, z, s);
      if(d < bastAvst){ bastAvst = d; bast = s; }
    }
  }
  return { seg:bast, avstand:bastAvst };
}

