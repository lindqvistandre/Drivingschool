/* ═══════════════════════════════════════════════════════════
   GRAFIK — texturer, hus, natur, lyktstolpar, bilen och skuggor
   ───────────────────────────────────────────────────────────
   Allt ritas i koden, utan externa modeller. Det som förekommer
   många gånger (träd, lyktstolpar) ritas som InstancedMesh: en
   modell som visas tusen gånger i ett enda ritanrop. Alla hus
   slås ihop till två meshar av samma skäl — en telefon klarar
   inte tusentals separata objekt.
   ═══════════════════════════════════════════════════════════ */

/* Grafiknivå. "lag" stänger av skuggor och sänker upplösningen. */
function grafikniva(){
  try{ const v = localStorage.getItem("korkort-grafik"); if(v) return v; }catch(e){}
  return (typeof matchMedia === "function" && matchMedia("(pointer:coarse)").matches)
    ? "mellan" : "hog";
}

/* ── Texturer ritade på canvas ───────────────────────────── */
function brusTextur(storlek, bas, variation, antal, linjer){
  const c = document.createElement("canvas");
  c.width = c.height = storlek;
  const g = c.getContext("2d");
  g.fillStyle = bas; g.fillRect(0, 0, storlek, storlek);
  // Slumpmässiga fläckar ger asfalt- eller gräskänsla
  let fro = 7;
  const slump = () => { fro = (fro * 16807) % 2147483647; return fro / 2147483647; };
  for(let i = 0; i < antal; i++){
    const v = variation[(slump() * variation.length) | 0];
    g.fillStyle = v;
    const s = 1 + slump() * 2.5;
    g.fillRect(slump() * storlek, slump() * storlek, s, s);
  }
  if(linjer) linjer(g, storlek);
  return gorUpprepad(new THREE.CanvasTexture(c));
}
function gorUpprepad(t){
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

let TEXTURER = null;
function texturer(){
  if(TEXTURER) return TEXTURER;
  TEXTURER = {
    asfalt: brusTextur(256, "#3a3e43",
      ["#33373b","#41454a","#2e3236","#474b50","#3d4146"], 2600),
    gras: brusTextur(256, "#55703f",
      ["#4b663a","#5f7a46","#4f6b3c","#668250","#486035"], 2200),
    trottoar: brusTextur(128, "#8c8a84",
      ["#84827c","#94928b","#7f7d77"], 500, (g, s) => {
        // Plattor: 1 × 1 m med fogar
        g.fillStyle = "#77756f";
        for(let i = 0; i < s; i += s/2){ g.fillRect(i, 0, 1, s); g.fillRect(0, i, s, 1); }
      }),
    fasad: fasadTextur()
  };
  return TEXTURER;
}

/* Fasad med fönster. En ruta = ett fönster per våning och 3,2 m bredd. */
function fasadTextur(){
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = "#d9d3c7"; g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#3b4a57"; g.fillRect(18, 16, 28, 30);   // glas
  g.fillStyle = "#eae5da"; g.fillRect(31, 16, 2, 30);    // spröjs
  g.fillStyle = "#b8b1a4"; g.fillRect(16, 46, 32, 3);    // fönsterbläck
  return gorUpprepad(new THREE.CanvasTexture(c));
}

/* Plan UV-mappning i världskoordinater, så att texturen inte töjs ut
   längs långa vägar. skala = antal meter per texturupprepning. */
function uvFranXZ(pos, skala){
  const uv = new Float32Array(pos.length / 3 * 2);
  for(let i = 0, j = 0; i < pos.length; i += 3, j += 2){
    uv[j] = pos[i] / skala; uv[j+1] = pos[i+2] / skala;
  }
  return uv;
}

/* Bygger en mesh av en lista hörn med textur och världs-UV */
function texturMesh(pos, textur, skala, farg, y){
  if(!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvFranXZ(pos, skala), 2));
  g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ map:textur, color:farg || 0xffffff,
    side:THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.y = y || 0;
  mesh.receiveShadow = true;
  scen.add(mesh);
  return mesh;
}

/* ── Hus: alla sammanslagna till väggar + tak ────────────── */
const HUSFARGER = [[0.86,0.80,0.72],[0.78,0.62,0.52],[0.93,0.90,0.84],
                   [0.72,0.70,0.68],[0.88,0.78,0.60],[0.66,0.52,0.45]];

function byggHusSammanslagna(byggnader, max){
  const vagg = { pos:[], norm:[], uv:[], farg:[] };
  const tak  = { pos:[], norm:[] };
  let antal = 0;
  for(const b of byggnader){
    if(antal >= max) break;
    const p = b.geometry.map(q => tillMeter(q.lat, q.lon));
    if(p.length < 4) continue;
    let h = 9;
    if(b.tags.height) h = parseFloat(b.tags.height) || 9;
    else if(b.tags["building:levels"]) h = (parseFloat(b.tags["building:levels"]) || 3) * 3.1;
    else if(b.tags.building === "garage" || b.tags.building === "shed") h = 3;
    else if(b.tags.building === "house" || b.tags.building === "detached") h = 6.5;
    h = Math.max(2.5, Math.min(h, 90));

    const form = new THREE.Shape();
    form.moveTo(p[0].x, p[0].z);
    for(let j = 1; j < p.length; j++) form.lineTo(p[j].x, p[j].z);
    let geo;
    try{ geo = new THREE.ExtrudeGeometry(form, { depth:h, bevelEnabled:false }); }
    catch(e){ continue; }
    geo.rotateX(Math.PI/2);
    geo.translate(0, h, 0);
    registreraHus(p);

    const P = geo.attributes.position.array, N = geo.attributes.normal.array;
    const U = geo.attributes.uv ? geo.attributes.uv.array : null;
    const grupper = geo.groups && geo.groups.length ? geo.groups
      : [{ start:0, count:P.length/3, materialIndex:1 }];
    const f = HUSFARGER[antal % HUSFARGER.length];
    for(const gr of grupper){
      const mal = gr.materialIndex === 0 ? tak : vagg;
      for(let v = gr.start; v < gr.start + gr.count; v++){
        mal.pos.push(P[v*3], P[v*3+1], P[v*3+2]);
        mal.norm.push(N[v*3], N[v*3+1], N[v*3+2]);
        if(mal === vagg){
          // Väggarnas UV: u längs väggen i meter, v längs höjden i meter
          vagg.uv.push(U ? U[v*2] / 3.2 : 0, U ? U[v*2+1] / 3.1 : 0);
          vagg.farg.push(f[0], f[1], f[2]);
        }
      }
    }
    geo.dispose();
    antal++;
  }

  if(vagg.pos.length){
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(vagg.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(vagg.norm, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(vagg.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(vagg.farg, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({
      map:texturer().fasad, vertexColors:true }));
    m.castShadow = true; m.receiveShadow = true;
    scen.add(m);
  }
  if(tak.pos.length){
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(tak.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(tak.norm, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color:0x4b4f55,
      side:THREE.DoubleSide }));
    m.castShadow = true;
    scen.add(m);
  }
  return antal;
}

/* ── Natur: parker, skog, vatten och träd ────────────────── */
function punktIPolygon(x, z, p){
  let inne = false;
  for(let i = 0, j = p.length - 1; i < p.length; j = i++){
    if(((p[i].z > z) !== (p[j].z > z)) &&
       x < (p[j].x - p[i].x) * (z - p[i].z) / (p[j].z - p[i].z) + p[i].x) inne = !inne;
  }
  return inne;
}

/* Fri plats för ett träd: inte på en väg och inte i ett hus */
function friFranVag(x, z, marginal){
  const n = narmasteVag(x, z);
  return !n.seg || n.avstand > n.seg.halvbredd + marginal;
}
function iHus(x, z){
  const lista = husrutnat.get(Math.floor(x/RUTA) + ":" + Math.floor(z/RUTA));
  if(!lista) return false;
  for(const r of lista) if(traffarHus(x, z, r, 0.3)) return true;
  return false;
}

function byggNatur(element, maxTrad){
  const ytor = { park:[], skog:[], vatten:[] };
  const tradPunkter = [];

  for(const e of element){
    const t = e.tags || {};
    if(e.type === "node" && t.natural === "tree"){
      tradPunkter.push(tillMeter(e.lat, e.lon));
      continue;
    }
    if(e.type !== "way" || !e.geometry || e.geometry.length < 4) continue;
    let typ = null;
    if(t.natural === "water") typ = "vatten";
    else if(t.natural === "wood" || t.landuse === "forest" || t.natural === "scrub") typ = "skog";
    else if(t.leisure === "park" || t.leisure === "playground" || t.landuse === "grass" ||
            t.landuse === "meadow" || t.landuse === "recreation_ground") typ = "park";
    if(!typ) continue;
    ytor[typ].push(e.geometry.map(q => tillMeter(q.lat, q.lon)));
  }

  const farg = { park:0x6b8f4e, skog:0x3f5c34, vatten:0x3d6f96 };
  const hojd = { park:-0.045, skog:-0.04, vatten:-0.035 };
  for(const typ of Object.keys(ytor)){
    const pos = [];
    for(const p of ytor[typ]){
      try{
        const form = new THREE.Shape(p.map(q => new THREE.Vector2(q.x, q.z)));
        const g = new THREE.ShapeGeometry(form);
        g.rotateX(Math.PI/2);
        const nonIdx = g.index ? g.toNonIndexed() : g;
        const a = nonIdx.attributes.position.array;
        for(let i = 0; i < a.length; i++) pos.push(a[i]);
        g.dispose();
      }catch(err){}
    }
    if(pos.length){
      const m = texturMesh(pos, typ === "vatten" ? null : texturer().gras, 9, farg[typ], hojd[typ]);
      if(m) m.material.side = THREE.DoubleSide;
    }
  }

  // Träd i skog och parker: provtagning i ett rutnät inne i ytan
  let fro = 11;
  const slump = () => { fro = (fro * 16807) % 2147483647; return fro / 2147483647; };
  const fyll = (polys, steg) => {
    for(const p of polys){
      let minX=1e9, maxX=-1e9, minZ=1e9, maxZ=-1e9;
      p.forEach(q => { minX=Math.min(minX,q.x); maxX=Math.max(maxX,q.x);
                       minZ=Math.min(minZ,q.z); maxZ=Math.max(maxZ,q.z); });
      for(let x = minX; x < maxX; x += steg)
        for(let z = minZ; z < maxZ; z += steg){
          if(tradPunkter.length >= maxTrad) return;
          const px = x + (slump()-0.5)*steg*0.8, pz = z + (slump()-0.5)*steg*0.8;
          if(punktIPolygon(px, pz, p)) tradPunkter.push({ x:px, z:pz });
        }
    }
  };
  fyll(ytor.skog, 9);
  fyll(ytor.park, 22);

  // Gatuträd längs bostadsgator, var 24:e meter på trottoarens utsida
  for(const s of vagsegment){
    if(tradPunkter.length >= maxTrad) break;
    if(s.typ !== "residential" && s.typ !== "living_street") continue;
    const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz);
    if(len < 20) continue;
    const ux = dx/len, uz = dz/len, r = hogerOm(ux, uz);
    for(let d = 10; d < len - 6; d += 24){
      for(const sida of [1, -1]){
        const off = (s.halvbredd + 3.2) * sida;
        tradPunkter.push({ x:s.ax + ux*d + r.x*off, z:s.az + uz*d + r.z*off });
      }
    }
  }

  const fria = tradPunkter.filter(t => friFranVag(t.x, t.z, 1.6) && !iHus(t.x, t.z))
                          .slice(0, maxTrad);
  if(!fria.length) return 0;

  const stam = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.22, 2.4, 6),
    new THREE.MeshLambertMaterial({ color:0x5a4330 }), fria.length);
  const krona = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.9, 0),
    new THREE.MeshLambertMaterial({ color:0x3f6b35 }), fria.length);
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), sk = new THREE.Vector3();
  const nyans = new THREE.Color();
  fria.forEach((t, i) => {
    const s = 0.8 + slump() * 0.6;
    sk.set(s, s, s);
    mat.compose(new THREE.Vector3(t.x, 1.2*s, t.z), q, sk); stam.setMatrixAt(i, mat);
    mat.compose(new THREE.Vector3(t.x, 3.4*s, t.z), q, sk.set(s, s*1.15, s)); krona.setMatrixAt(i, mat);
    nyans.setHSL(0.27 + slump()*0.06, 0.38 + slump()*0.15, 0.24 + slump()*0.1);
    krona.setColorAt(i, nyans);
  });
  stam.castShadow = krona.castShadow = true;
  scen.add(stam); scen.add(krona);
  return fria.length;
}

/* ── Lyktstolpar ─────────────────────────────────────────── */
function byggLyktor(element, max){
  const punkter = [];
  for(const e of element)
    if(e.type === "node" && e.tags && e.tags.highway === "street_lamp")
      punkter.push(tillMeter(e.lat, e.lon));
  // Saknas lyktor i datan ställs de ut längs gatorna, på höger sida
  if(punkter.length < 20){
    for(const s of vagsegment){
      if(punkter.length >= max) break;
      if(s.typ === "service" || s.typ === "pedestrian") continue;
      const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz);
      if(len < 30) continue;
      const ux = dx/len, uz = dz/len, r = hogerOm(ux, uz);
      for(let d = 15; d < len - 10; d += 38)
        punkter.push({ x:s.ax + ux*d + r.x*(s.halvbredd + 0.9),
                       z:s.az + uz*d + r.z*(s.halvbredd + 0.9) });
    }
  }
  const fria = punkter.filter(p => !iHus(p.x, p.z)).slice(0, max);
  if(!fria.length) return 0;
  const stolpe = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.09, 6, 5),
    new THREE.MeshLambertMaterial({ color:0x6f757b }), fria.length);
  const huvud = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.16, 0.7),
    new THREE.MeshLambertMaterial({ color:0xe9e4d2, emissive:0x2a2618 }), fria.length);
  const mat = new THREE.Matrix4();
  fria.forEach((p, i) => {
    mat.makeTranslation(p.x, 3, p.z); stolpe.setMatrixAt(i, mat);
    mat.makeTranslation(p.x, 6, p.z); huvud.setMatrixAt(i, mat);
  });
  scen.add(stolpe); scen.add(huvud);
  return fria.length;
}

/* ── Övningsbilen ────────────────────────────────────────── */
function ovningsskyltTextur(){
  const c = document.createElement("canvas");
  c.width = 128; c.height = 112;
  const g = c.getContext("2d");
  g.fillStyle = "#c8102e";
  g.beginPath(); g.moveTo(64, 2); g.lineTo(126, 110); g.lineTo(2, 110); g.closePath(); g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath(); g.moveTo(64, 20); g.lineTo(110, 100); g.lineTo(18, 100); g.closePath(); g.fill();
  g.fillStyle = "#111"; g.font = "bold 15px sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("ÖVNINGS-", 64, 70); g.fillText("KÖR", 64, 87);
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
}

function byggBilModell(fargHex){
  const g = new THREE.Group();
  const lack = new THREE.MeshLambertMaterial({ color:fargHex });
  const glas = new THREE.MeshLambertMaterial({ color:0x1f2a33 });
  const svart = new THREE.MeshLambertMaterial({ color:0x17191c });
  const lada = (b, h, d, x, y, z, m) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), m);
    mesh.position.set(x, y, z); mesh.castShadow = true; g.add(mesh); return mesh;
  };
  lada(1.80, 0.55, 4.35, 0, 0.62, 0, lack);          // underrede
  lada(1.82, 0.12, 4.40, 0, 0.36, 0, svart);         // stötfångarlist
  lada(1.66, 0.55, 2.30, 0, 1.17, -0.25, glas);      // kupé (glas)
  lada(1.58, 0.07, 2.10, 0, 1.47, -0.25, lack);      // tak
  lada(1.70, 0.06, 1.10, 0, 0.91, 1.45, lack);       // motorhuv
  // Hjul
  const hjulGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14);
  hjulGeo.rotateZ(Math.PI/2);
  [[-0.9,1.38],[0.9,1.38],[-0.9,-1.35],[0.9,-1.35]].forEach(([x,z]) => {
    const h = new THREE.Mesh(hjulGeo, svart); h.position.set(x, 0.33, z); g.add(h);
  });
  // Strålkastare fram, bakljus bak (bilen pekar mot +z)
  [[-0.6, 2.18, 0xfff6d0],[0.6, 2.18, 0xfff6d0]].forEach(([x,z,f]) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.34,0.14,0.05),
      new THREE.MeshBasicMaterial({ color:f })); l.position.set(x, 0.72, z); g.add(l);
  });
  [-0.62, 0.62].forEach(x => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.34,0.14,0.05),
      new THREE.MeshBasicMaterial({ color:0xb3101f })); l.position.set(x, 0.74, -2.18); g.add(l);
  });
  return g;
}

function byggOvningsbil(){
  const g = byggBilModell(0xe8ebee);
  // Skylten ÖVNINGSKÖR bak, synlig i kameran bakom bilen
  const skylt = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.54),
    new THREE.MeshBasicMaterial({ map:ovningsskyltTextur(), transparent:true,
      side:THREE.DoubleSide }));
  skylt.position.set(0, 1.18, -1.42);
  skylt.rotation.y = Math.PI;
  g.add(skylt);
  scen.add(g);
  return g;
}

/* ── Skuggor ─────────────────────────────────────────────── */
let skuggsol = null;
function stallInSkuggor(renderare, sol){
  if(grafikniva() === "lag") return;
  renderare.shadowMap.enabled = true;
  renderare.shadowMap.type = THREE.PCFSoftShadowMap;
  sol.castShadow = true;
  const s = grafikniva() === "hog" ? 2048 : 1024;
  sol.shadow.mapSize.set(s, s);
  const kam = sol.shadow.camera;
  kam.left = -70; kam.right = 70; kam.top = 70; kam.bottom = -70;
  kam.near = 1; kam.far = 600;
  sol.shadow.bias = -0.0008;
  skuggsol = sol;
}
/* Skuggkameran följer bilen så att skuggorna är skarpa där man tittar */
function flyttaSkuggor(x, z){
  if(!skuggsol) return;
  skuggsol.position.set(x + 160, 240, z + 110);
  skuggsol.target.position.set(x, 0, z);
  skuggsol.target.updateMatrixWorld();
}
