/* ═══ Bilen ═══ */
function byggBil(){
  const g = new THREE.Group();
  const kaross = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.72, 4.3),
    new THREE.MeshLambertMaterial({ color:0xd6d9dd }));
  kaross.position.y = 0.72;
  g.add(kaross);
  const tak = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.62, 2.25),
    new THREE.MeshLambertMaterial({ color:0x9fa5ab }));
  tak.position.set(0, 1.37, -0.18);
  g.add(tak);
  const hjulGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12);
  hjulGeo.rotateZ(Math.PI/2);
  const hjulMat = new THREE.MeshLambertMaterial({ color:0x1b1d20 });
  [[-0.92,1.42],[0.92,1.42],[-0.92,-1.42],[0.92,-1.42]].forEach(([x,z]) => {
    const h = new THREE.Mesh(hjulGeo, hjulMat);
    h.position.set(x, 0.34, z);
    g.add(h);
  });
  [[-0.6,2.16],[0.6,2.16]].forEach(([x,z]) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.3,0.16,0.07),
      new THREE.MeshBasicMaterial({ color:0xfff2c0 }));
    l.position.set(x, 0.78, z);
    g.add(l);
  });
  scen.add(g);
  return g;
}

/* ═══ Kompassband ═══ */
function byggKompass(){
  const b = $("kband");
  let h = "";
  for(let g = -360; g <= 720; g += 15){
    const stor = g % 45 === 0;
    h += `<i class="${stor?"stor":""}" style="left:${g*3}px"></i>`;
    if(stor) h += `<u style="left:${g*3}px">${VADERSTRECK[(((g/45)%8)+8)%8]}</u>`;
  }
  b.innerHTML = h;
}
function ritaKompass(){
  const bredd = $("kompassband").clientWidth;
  const grader = (korning.kurs * 180/Math.PI + 360) % 360;
  $("kband").style.transform = `translateX(${bredd/2 - grader*3}px)`;
}

/* ═══ Styrning ═══ */
addEventListener("keydown", e => {
  tangent[e.key.toLowerCase()] = true;
  senasteKalla = "tangentbord";
  if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(e.key.toLowerCase()))
    e.preventDefault();
  if(e.key.toLowerCase() === "r") aterstall();
  if(e.key.toLowerCase() === "q") blinkers = blinkers === -1 ? 0 : -1;
  if(e.key.toLowerCase() === "e") blinkers = blinkers ===  1 ? 0 :  1;
});
addEventListener("keyup", e => { tangent[e.key.toLowerCase()] = false; });

/* Pedalerna.
   Tre saker som gick fel i första versionen:
   1. "pointerleave" låg bland släpp-händelserna. Pedalen är 62 px, så minsta
      musrörelse under klicket släppte gasen igen.
   2. Utan pointer capture tappas händelserna om pekaren glider utanför.
   3. Ett vanligt klick varar ~50 ms. Med realistisk acceleration ger det
      0,15 km/h — alltså ser det ut som att knappen är trasig. Ett kort tryck
      ger därför nu en gaspuls på 900 ms. Håller man kvar gäller hållet. */
let senasteKalla = "–";
function pedal(id, namn){
  const el = $(id);
  let start = 0, timer = null;
  const satt = p => { pekreglage[namn] = p; el.dataset.ned = String(p); };

  el.addEventListener("pointerdown", e => {
    e.preventDefault();
    clearTimeout(timer);
    try{ el.setPointerCapture(e.pointerId); }catch(_){}
    start = performance.now();
    satt(true);
    senasteKalla = "pekning";
  });

  const slapp = e => {
    if(e && e.pointerId !== undefined){
      try{ el.releasePointerCapture(e.pointerId); }catch(_){}
    }
    const haller = performance.now() - start;
    if(haller < 250){
      el.dataset.ned = "false";
      timer = setTimeout(() => { pekreglage[namn] = false; }, 900 - haller);
    } else satt(false);
  };
  ["pointerup","pointercancel","lostpointercapture"].forEach(h =>
    el.addEventListener(h, slapp));
}
["blink-v","blink-h"].forEach((id, i) => {
  $(id).addEventListener("pointerdown", e => {
    e.preventDefault();
    const v = i === 0 ? -1 : 1;
    blinkers = blinkers === v ? 0 : v;
    senasteKalla = "pekning";
  });
});
pedal("p-gas","gas"); pedal("p-broms","broms");
pedal("p-vanster","vanster"); pedal("p-hoger","hoger");

function aterstall(){
  korning.fart = 0;
  const s = vagsegment[0];
  if(s){
    korning.x = (s.ax + s.bx)/2;
    korning.z = (s.az + s.bz)/2;
    korning.kurs = Math.atan2(s.bx - s.ax, s.bz - s.az);
  }
}

