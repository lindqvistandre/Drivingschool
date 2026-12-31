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

  const niva = grafikniva();
  byggMark();
  byggVagar(vagar);
  const hus = byggHusSammanslagna(byggnader, niva === "lag" ? 1500 : 6000);
  byggSkyltar(noder);
  indexeraSkyltar();
  const trad = byggNatur(element, niva === "lag" ? 600 : niva === "mellan" ? 2500 : 5000);
  const lyktor = byggLyktor(element, niva === "lag" ? 300 : 1500);
  statistik = { vagar:vagar.length, hus, trad, lyktor, skyltar:skyltlista.length };
  return vagar.length;
}

function byggMark(){
  const g = new THREE.PlaneGeometry(6000, 6000);
  const gras = texturer().gras.clone();
  gras.repeat.set(6000/9, 6000/9); gras.needsUpdate = true;
  const m = new THREE.MeshLambertMaterial({ map:gras, color:0xcfd8c4 });
  const mark = new THREE.Mesh(g, m);
  mark.rotation.x = -Math.PI/2;
  mark.position.y = -0.06;
  mark.receiveShadow = true;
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
  const asfalt = [], kant = [], streck = [], trottoar = [], kantsten = [];
  korsningar = [];
  const kp = korsningspunkter(vagar);
  korsningspunkter_cache = kp;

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
      // Kantsten: ljus rand där asfalten möter trottoaren
      if(typ.b >= 5){
        const ex = -dz/len*(hb+0.12), ez = dx/len*(hb+0.12);
        band(kantsten, {x:a.x+ex, z:a.z+ez}, {x:b.x+ex, z:b.z+ez}, 0.14, -0.005);
        band(kantsten, {x:a.x-ex, z:a.z-ez}, {x:b.x-ex, z:b.z-ez}, 0.14, -0.005);
      }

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
    korsningar.push(
      { p:p[0], hb, stor, grans, namn, riktning:p[1], enkel, rondell, utfart: enkel ? false : null },
      { p:p[p.length-1], hb, stor, grans, namn, riktning:p[p.length-2], enkel, rondell,
        utfart: enkel ? true : null });
  });

  texturMesh(trottoar, texturer().trottoar, 2, 0xffffff, 0);
  lagg(kantsten, 0xa9a69e, 0);
  texturMesh(asfalt, texturer().asfalt, 6, 0xffffff, 0);
  lagg(kant,     0xe6e4dc, 0);
  lagg(streck,   0xe6e4dc, 0);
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
  mesh.receiveShadow = true;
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


/* ═══ Skyltar ═══
   Bilderna ritas i js/skyltbok.js. Här blir de texturer. */
function skyltTextur(typ, tal, riktning){
  const t = new THREE.CanvasTexture(skyltCanvas(TYP_TILL_KOD[typ] || typ, tal, riktning));
  t.needsUpdate = true;
  return t;
}
function fartTextur(tal){ return skyltTextur("C31", tal); }

/* Flera gator möts i samma korsning, och varje gata ville sätta sin egen
   skylt. Utan den här kontrollen klumpade de ihop sig i högar. */
function forNaraAnnanSkylt(x, z, minsta){
  for(const s of skyltlista)
    if(Math.hypot(s.x - x, s.z - z) < minsta) return true;
  return false;
}

/* vinkel = den färdriktning (kurs) som skylten gäller för. Skylten vänds
   då mot de förare som kör åt det hållet, och har en grå baksida — som
   en riktig skylt. Utan vinkel vänds den mot kameran som förut. */
function stallSkylt(textur, x, z, storlek, skyltTyp, vinkel, info){
  info = info || {};
  const kod = info.kod || TYP_TILL_KOD[skyltTyp] || skyltTyp;
  if(info.tvinga){
    // Verkliga skyltar kan sitta tätt, flera på samma stolpe. Bara exakt
    // samma märke på samma plats räknas som dubblett.
    if(skyltlista.some(q => q.kod === kod && Math.hypot(q.x - x, q.z - z) < 3)) return false;
  } else if(skyltTyp !== "traffic_signals" && forNaraAnnanSkylt(x, z, 9)) return false;
  const grupp = new THREE.Group();
  const stolpe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 2.2, 6),
    new THREE.MeshLambertMaterial({ color:0x9aa0a6 }));
  stolpe.position.y = 1.1;
  stolpe.castShadow = true;
  grupp.add(stolpe);
  const fast = typeof vinkel === "number";
  const skiva = new THREE.Mesh(
    new THREE.PlaneGeometry(storlek, storlek),
    new THREE.MeshBasicMaterial({ map:textur, transparent:true,
      side: fast ? THREE.FrontSide : THREE.DoubleSide, depthWrite:false }));
  skiva.position.y = 2.3 + storlek/2;
  grupp.add(skiva);
  if(fast){
    // Framsidan (normal +z) vänds mot föraren: normalen = −färdriktningen
    grupp.rotation.y = Math.atan2(-Math.sin(vinkel), -Math.cos(vinkel));
    const bak = new THREE.Mesh(new THREE.PlaneGeometry(storlek*0.92, storlek*0.92),
      new THREE.MeshLambertMaterial({ color:0x8d939a }));
    bak.position.set(0, skiva.position.y, -0.02);
    bak.rotation.y = Math.PI;
    grupp.add(bak);
  }
  grupp.position.set(x, 0, z);
  scen.add(grupp);
  const kalla = info.kalla || "harledd";
  skyltlista.push({ x, z, mesh:skiva, typ:skyltTyp, vinkel: fast ? vinkel : undefined,
    kod, tal:info.tal, kalla,
    id: info.id || `${kalla}:${kod}:${Math.round(x)},${Math.round(z)}` });
  return true;
}

/* Ställer en skylt för trafik som kör från "fran" mot "mot" längs en gata:
   bak meter före punkten "mot", på höger sida utanför vägbanan. */
function stallVidInfart(textur, fran, mot, hb, bak, storlek, typ, info){
  const dx = mot.x - fran.x, dz = mot.z - fran.z, l = Math.hypot(dx, dz) || 1;
  const ux = dx/l, uz = dz/l, r = hogerOm(ux, uz);
  const b = Math.min(bak, l * 0.8);
  return stallSkylt(textur, mot.x - ux*b + r.x*(hb + 1.4), mot.z - uz*b + r.z*(hb + 1.4),
                    storlek, typ, Math.atan2(ux, uz), info);
}

/* Väjningslinje ("hajtänder"): trianglar tvärs över höger körfält, med
   spetsen mot den som ska väja. */
function vajningslinje(ut, fran, mot, hb, enkel){
  const dx = mot.x - fran.x, dz = mot.z - fran.z, l = Math.hypot(dx, dz) || 1;
  const ux = dx/l, uz = dz/l, r = hogerOm(ux, uz);
  const back = Math.min(2.5, l*0.5);
  const cx = mot.x - ux*back, cz = mot.z - uz*back;
  const fran0 = enkel ? -hb + 0.3 : 0.15, till = hb - 0.3;
  for(let t = fran0; t < till - 0.4; t += 0.9){
    const ax = cx + r.x*t,       az = cz + r.z*t;
    const bx = cx + r.x*(t+0.6), bz = cz + r.z*(t+0.6);
    const sx = cx + r.x*(t+0.3) - ux*0.9, sz = cz + r.z*(t+0.3) - uz*0.9;
    ut.push(ax, 0.025, az,  bx, 0.025, bz,  sx, 0.025, sz);
  }
}

/* Övergångsställe: breda vita band längs vägen, tvärs över hela bredden */
function overgangsmarkering(ut, x, z, seg){
  const dx = seg.bx - seg.ax, dz = seg.bz - seg.az, l = Math.hypot(dx, dz) || 1;
  const ux = dx/l, uz = dz/l, r = hogerOm(ux, uz);
  for(let t = -seg.halvbredd + 0.4; t < seg.halvbredd - 0.3; t += 1.0){
    const mx = x + r.x*(t+0.25), mz = z + r.z*(t+0.25);
    band(ut, { x:mx - ux*1.5, z:mz - uz*1.5 }, { x:mx + ux*1.5, z:mz + uz*1.5 }, 0.25, 0.025);
  }
}

/* Närmaste segment och vilken ände som leder mot en korsning */
function segmentVidNod(x, z){
  const n = narmasteVag(x, z);
  return n.seg && n.avstand < n.seg.halvbredd + 4 ? n.seg : null;
}

function byggSkyltar(noder){
  const tex = {};
  ["give_way","stop","crossing","traffic_signals","rondell","infart_forbjuden",
   "enkelriktat"].forEach(t => tex[t] = skyltTextur(t));
  const fartTex = {};
  const markering = [];
  const kp = korsningspunkter_cache || [];
  const naraKp = (x, z) => kp.length && naraKorsning(kp, x, z, 14);
  const raknare = { mapillary:0, osm:0, vajning:0, fart:0, rondell:0, enkel:0, overgang:0 };
  const OSM = { kalla:"osm" };

  // 0. Verkliga vägmärken: Mapillary (sedda i gatubild) och OSM:s
  //    traffic_sign. De står där de faktiskt står; vilket håll de gäller
  //    avgörs av vilken sida av vägen de sitter på (högertrafik).
  const verkliga = [];
  (mapillarySkyltar || []).forEach(m => {
    const k = mapillaryTillKod(m.v);
    if(k) verkliga.push(Object.assign({ lat:m.lat, lng:m.lng, id:"mly:" + m.id, kalla:"mapillary" }, k));
  });
  noder.forEach(n => {
    const k = n.tags.traffic_sign && osmTillKod(n.tags.traffic_sign);
    if(k) verkliga.push(Object.assign({ lat:n.lat, lng:n.lon, id:"osm:" + n.id, kalla:"osm",
      fram: n.tags.direction }, k));
  });
  verkliga.forEach(v => {
    const p = tillMeter(v.lat, v.lng);
    const n = narmasteVag(p.x, p.z);
    const banmarke = ["D4","D5","D6","D7"].includes(v.kod);
    if(!n.seg || n.avstand > n.seg.halvbredd + (banmarke ? 6 : 18)) return;
    const sg = n.seg, dx = sg.bx - sg.ax, dz = sg.bz - sg.az, l = Math.hypot(dx, dz) || 1;
    const ux = dx/l, uz = dz/l, r = hogerOm(ux, uz);
    const t = Math.max(0, Math.min(l, (p.x - sg.ax)*ux + (p.z - sg.az)*uz));
    const px = sg.ax + ux*t, pz = sg.az + uz*t;
    const sida = (p.x - px)*r.x + (p.z - pz)*r.z;       // > 0: höger om a→b
    let medAB = sida >= 0;
    if(sg.enkel || v.fram === "forward") medAB = true;
    else if(v.fram === "backward") medAB = false;
    const fx = medAB ? ux : -ux, fz = medAB ? uz : -uz;
    // Står den i vägbanan flyttas den ut till kanten på rätt sida
    let x = p.x, z = p.z;
    if(Math.abs(sida) < sg.halvbredd + 0.8){
      const h = hogerOm(fx, fz);
      x = px + h.x*(sg.halvbredd + 1.4); z = pz + h.z*(sg.halvbredd + 1.4);
    }
    const tex = skyltTextur(v.kod, v.tal, v.riktning);
    if(stallSkylt(tex, x, z, v.kod === "E16" ? 1.4 : 1.3, "verklig", Math.atan2(fx, fz),
       { kod:v.kod, tal:v.tal, kalla:v.kalla, id:v.id, tvinga:true }))
      raknare[v.kalla === "mapillary" ? "mapillary" : "osm"]++;
  });
  // Finns verkliga märken från gatubild ersätter de gissningarna om
  // väjningsplikt och hastighet — en gissning som strider mot verkligheten
  // lär ut fel.
  const harVerkliga = raknare.mapillary >= 20;

  // 1. Skyltar som finns i OSM. Noden ligger mitt på vägen, så skylten
  //    flyttas ut till höger sida, vänd mot den trafik som ska lyda den.
  noder.slice(0, 900).forEach(n => {
    const typ = n.tags.highway;
    if(!tex[typ]) return;
    const p = tillMeter(n.lat, n.lon);
    if(typ === "traffic_signals"){ byggSignal(p.x, p.z); return; }
    const seg = segmentVidNod(p.x, p.z);
    if(!seg){ if(stallSkylt(tex[typ], p.x, p.z, 1.5, typ, undefined, OSM)) raknare.osm++; return; }
    const a = { x:seg.ax, z:seg.az }, b = { x:seg.bx, z:seg.bz };
    if(typ === "crossing"){
      overgangsmarkering(markering, p.x, p.z, seg);
      raknare.overgang++;
      // Skylt på båda sidor, för trafik från båda hållen
      if(stallVidInfart(tex.crossing, a, p, seg.halvbredd, 0, 1.25, "crossing", OSM)) raknare.osm++;
      if(!seg.enkel) stallVidInfart(tex.crossing, b, p, seg.halvbredd, 0, 1.25, "crossing", OSM);
      return;
    }
    // give_way / stop: direction=forward gäller trafik längs vägens riktning,
    // backward motsatt. Saknas taggen: trafik som kör mot närmaste korsning.
    let fran = a;
    if(n.tags.direction === "backward") fran = b;
    else if(n.tags.direction !== "forward"){
      const dA = kp.reduce((m, q) => Math.min(m, Math.hypot(q.x-a.x, q.z-a.z)), 1e9);
      const dB = kp.reduce((m, q) => Math.min(m, Math.hypot(q.x-b.x, q.z-b.z)), 1e9);
      fran = dB < dA ? a : b;
    }
    if(stallVidInfart(tex[typ], fran, p, seg.halvbredd, 2, 1.5, typ, OSM)){
      raknare.osm++;
      vajningslinje(markering, fran, p, seg.halvbredd, seg.enkel);
    }
  });

  // 2. Härledda väjningspliktsmärken.
  //    Svenska bostadsgator har sällan väjningsplikt kartlagd i OSM, men
  //    regeln gäller ändå: den som kommer från en mindre gata ut på en
  //    större har väjningsplikt. Vi letar upp varje sådan mynning i
  //    vägnätet och sätter dit märket själva.
  korsningar.forEach(k => {
    if(harVerkliga || k.stor || k.rondell || raknare.vajning > 250) return;    // bara mindre gator
    const n = narmasteStoraVag(k.p.x, k.p.z);
    if(!n || n.avstand > n.hb + 9 || n.rondell) return;
    if(k.enkel && k.utfart === false) return;     // enkelriktad bort från korsningen
    if(stallVidInfart(tex.give_way, k.riktning, k.p, k.hb, 8, 1.5, "give_way")){
      raknare.vajning++;
      vajningslinje(markering, k.riktning, k.p, k.hb, k.enkel);
    }
  });

  // 3. Cirkulationsplatser: väjningsplikt och rondellmärke vid varje infart
  korsningar.forEach(k => {
    if(k.rondell || raknare.rondell > 120) return;
    const n = narmasteStoraVag(k.p.x, k.p.z, true);
    if(!n || n.avstand > n.hb + 6) return;
    if(k.enkel && k.utfart === false) return;
    if(stallVidInfart(tex.give_way, k.riktning, k.p, k.hb, 6, 1.4, "give_way")){
      vajningslinje(markering, k.riktning, k.p, k.hb, k.enkel);
      raknare.rondell++;
    }
    stallVidInfart(tex.rondell, k.riktning, k.p, k.hb, 18, 1.2, "rondell");
  });

  // 4. Enkelriktat: märket Förbud mot infart där den enkelriktade gatan
  //    slutar, vänt mot den som skulle köra in åt fel håll
  korsningar.forEach(k => {
    if(!k.enkel || k.rondell || k.utfart !== true || raknare.enkel > 150) return;
    // k.p är gatans slutpunkt i färdriktningen; den som kommer utifrån
    // kör från korsningen in mot k.riktning
    const ut = { x:k.p.x + (k.p.x - k.riktning.x), z:k.p.z + (k.p.z - k.riktning.z) };
    if(stallVidInfart(tex.infart_forbjuden, ut, k.p, k.hb, -3, 1.2, "infart_forbjuden"))
      raknare.enkel++;
  });

  // 5. Hastighetsskyltar där gränsen ändras
  korsningar.forEach(k => {
    if(harVerkliga || raknare.fart > 90 || k.rondell) return;
    const n = narmasteStoraVag(k.p.x, k.p.z);
    if(!n || n.avstand > n.hb + 9 || n.grans === k.grans) return;
    if(!fartTex[k.grans]) fartTex[k.grans] = fartTextur(k.grans);
    // Skylten möter den som svänger in på den mindre gatan, alltså
    // trafik från korsningen och inåt
    const inat = { x:k.p.x, z:k.p.z };
    const dx = k.riktning.x - k.p.x, dz = k.riktning.z - k.p.z, l = Math.hypot(dx, dz) || 1;
    const mal = { x:k.p.x + dx/l*20, z:k.p.z + dz/l*20 };
    if(k.enkel && k.utfart === true) return;      // ingen får köra in här
    if(stallVidInfart(fartTex[k.grans], inat, mal, k.hb, 0, 1.3, "fart", { tal:k.grans })) raknare.fart++;
  });

  if(markering.length) lagg(markering, 0xf0eee6, 0);
  statistikSkyltar = raknare;
  logg(`Skyltar: ${raknare.mapillary} sedda i gatubild, ${raknare.osm} från kartan, ${raknare.vajning} väjningsplikter, ` +
       `${raknare.rondell} rondellinfarter, ${raknare.enkel} enkelriktat, ${raknare.fart} hastighet`);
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
  skyltlista.push({ x, z, mesh:null, typ:"traffic_signals", kod:"SIGNAL", kalla:"osm",
    alla:true, id:`osm:SIGNAL:${Math.round(x)},${Math.round(z)}` });
}

/* Närmaste större väg — eller, med rondell=true, närmaste rondellsegment */
function narmasteStoraVag(x, z, rondell){
  const i = Math.floor(x/RUTA), j = Math.floor(z/RUTA);
  let bast = null, ba = Infinity;
  for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++){
    const lista = rutnat.get((i+a) + ":" + (j+b));
    if(!lista) continue;
    for(const s of lista){
      if(rondell ? !s.rondell : !s.stor) continue;
      const d = avstandTillSegment(x, z, s);
      if(d < ba){ ba = d; bast = s; }
    }
  }
  return bast ? { avstand:ba, hb:bast.halvbredd, grans:bast.grans, rondell:!!bast.rondell } : null;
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

