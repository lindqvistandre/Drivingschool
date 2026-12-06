/* ═══ Vägnätet som graf ═══
   Segmenten är fristående linjer. För att trafik ska kunna köra behöver
   de kopplas ihop: ändpunkter som ligger på samma ställe blir samma nod. */
function nodnyckel(x, z){ return Math.round(x*2) + "," + Math.round(z*2); }

function byggGraf(){
  grafNoder = new Map();
  const ta = (x, z) => {
    const n = nodnyckel(x, z);
    if(!grafNoder.has(n)) grafNoder.set(n, { x, z, ut:[] });
    return grafNoder.get(n);
  };
  vagsegment.forEach(s => {
    const a = ta(s.ax, s.az), b = ta(s.bx, s.bz);
    if(a === b) return;
    // tillaten = får man köra åt det här hållet? Enkelriktade segment går
    // bara från a till b (geometrin är redan vänd för oneway=-1).
    a.ut.push({ till:b, seg:s, tillaten:true });
    b.ut.push({ till:a, seg:s, tillaten:!s.enkel });
  });
  grafLista = [...grafNoder.values()].filter(n => n.ut.length > 0);
  return grafLista.length;
}

/* ═══ Trafik ═══ */
const TRAFIKFARGER = [0xb8c0c7, 0x3f4a57, 0x8c3b3b, 0x2f5542, 0x6b5f45, 0xd4d7da];

function nyTrafikbil(naraX, naraZ){
  if(!grafLista.length) return null;
  // Starta på en nod i lagom närhet: synlig men inte i knäet
  let nod = null;
  for(let i = 0; i < 40; i++){
    const k = grafLista[(Math.random()*grafLista.length)|0];
    const d = Math.hypot(k.x - naraX, k.z - naraZ);
    if(d > 60 && d < 320){ nod = k; break; }
  }
  if(!nod) nod = grafLista[(Math.random()*grafLista.length)|0];
  const kant = nod.ut[(Math.random()*nod.ut.length)|0];
  if(!kant) return null;

  const mesh = new THREE.Group();
  const f = TRAFIKFARGER[(Math.random()*TRAFIKFARGER.length)|0];
  const kaross = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.7, 4.2),
    new THREE.MeshLambertMaterial({ color:f }));
  kaross.position.y = 0.7; mesh.add(kaross);
  const tak = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2.1),
    new THREE.MeshLambertMaterial({ color:0x2b3036 }));
  tak.position.set(0, 1.33, -0.2); mesh.add(tak);
  scen.add(mesh);

  return { fran:nod, till:kant.till, seg:kant.seg, t:0, mesh,
           fart: kant.seg.grans/3.6 * (0.75 + Math.random()*0.2),
           x:nod.x, z:nod.z, kurs:0 };
}

/* A2: ska bilen bromsa? Tre skäl — någon framför, väjningsplikt i
   mynningen, eller rött ljus. */
function trafikSkaBromsa(b){
  const framX = b.x + Math.sin(b.kurs)*14, framZ = b.z + Math.cos(b.kurs)*14;

  // Någon framför på samma körfält
  for(const a of trafik){
    if(a === b) continue;
    const d = Math.hypot(a.x - framX, a.z - framZ);
    if(d < 7 && riktningsskillnad(a.kurs*180/Math.PI, b.kurs*180/Math.PI) < 60) return true;
  }
  // Spelaren framför
  if(Math.hypot(korning.x - framX, korning.z - framZ) < 8) return true;

  // Väjningsplikt: liten gata som närmar sig en större
  if(!b.seg.stor){
    const kvar = Math.hypot(b.till.x - b.x, b.till.z - b.z);
    if(kvar < 22 && b.till.ut.some(u => u.seg.stor)){
      for(const a of trafik){
        if(a === b || !a.seg.stor) continue;
        if(Math.hypot(a.x - b.till.x, a.z - b.till.z) < 34) return true;
      }
      if(Math.hypot(korning.x - b.till.x, korning.z - b.till.z) < 30
         && Math.abs(korning.fart) > 3) return true;
    }
  }
  // Rött ljus
  for(const s of signaler){
    if(s.lage !== "rott") continue;
    if(Math.hypot(s.x - framX, s.z - framZ) < 13) return true;
  }
  return false;
}

function flyttaTrafik(dt){
  for(const b of trafik){
    const dx = b.till.x - b.fran.x, dz = b.till.z - b.fran.z;
    const len = Math.hypot(dx, dz) || 1;

    const maxFart = b.seg.grans/3.6 * 0.85;
    b.fart = trafikSkaBromsa(b)
      ? Math.max(0, b.fart - 7*dt)
      : Math.min(maxFart, b.fart + 2.4*dt);

    b.t += (b.fart * dt) / len;

    if(b.t >= 1){
      // Välj nästa gata: helst rakt fram, aldrig vända om det finns val
      const kurs = Math.atan2(dx, dz);
      let bast = null, bastDiff = 9;
      for(const u of b.till.ut){
        if(u.tillaten === false) continue;
        if(u.till === b.fran && b.till.ut.length > 1) continue;
        const d = riktningsskillnad(
          Math.atan2(u.till.x - b.till.x, u.till.z - b.till.z) * 180/Math.PI,
          kurs * 180/Math.PI);
        const brus = d + Math.random()*40;
        if(brus < bastDiff*60 || !bast){ bast = u; bastDiff = brus/60; }
      }
      if(!bast){ b.t = 1; continue; }
      b.fran = b.till; b.till = bast.till; b.seg = bast.seg; b.t = 0;
      b.fart = bast.seg.grans/3.6 * (0.75 + Math.random()*0.2);
      continue;
    }

    const kurs = Math.atan2(dx, dz);
    // Håll till höger i färdriktningen, som man ska
    const sido = (b.seg.halvbredd * 0.5);
    const hr = hogerOm(Math.sin(kurs), Math.cos(kurs));
    b.x = b.fran.x + dx*b.t + hr.x*sido;
    b.z = b.fran.z + dz*b.t + hr.z*sido;
    b.kurs = kurs;
    b.mesh.position.set(b.x, 0, b.z);
    b.mesh.rotation.y = kurs;
  }

  // Byt ut bilar som hamnat för långt bort
  for(let i = trafik.length - 1; i >= 0; i--){
    if(Math.hypot(trafik[i].x - korning.x, trafik[i].z - korning.z) > 480){
      scen.remove(trafik[i].mesh);
      trafik.splice(i, 1);
    }
  }
  while(trafik.length < TRAFIKANTAL){
    const n = nyTrafikbil(korning.x, korning.z);
    if(!n) break;
    trafik.push(n);
  }
}

