/* ═══ Bilen ═══ */
function byggBil(){
  return byggOvningsbil();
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
/* Kurs 0 pekar mot +z, alltså söderut. Bäring räknas från norr medurs. */
function kompassgrader(kurs){
  return ((180 - kurs*180/Math.PI) % 360 + 360) % 360;
}

function ritaKompass(){
  const bredd = $("kompassband").clientWidth;
  const grader = kompassgrader(korning.kurs);
  $("kband").style.transform = `translateX(${bredd/2 - grader*3}px)`;
}

/* ═══ Styrning ═══ */
addEventListener("keydown", e => {
  tangent[e.key.toLowerCase()] = true;
  senasteKalla = "tangentbord";
  if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(e.key.toLowerCase()))
    e.preventDefault();
  if(e.key.toLowerCase() === "r") aterstall();
  const k = e.key.toLowerCase();
  if(!e.repeat && (k === "a" || k === "arrowleft" || k === "q")) valjSvang(-1);
  if(!e.repeat && (k === "d" || k === "arrowright" || k === "e")) valjSvang(1);
  if(k === "f") helskarm();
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
/* Vänster/höger väljer håll i nästa korsning (och slår på blinkers) */
[["p-vanster",-1],["p-hoger",1],["blink-v",-1],["blink-h",1]].forEach(([id, v]) => {
  $(id).addEventListener("pointerdown", e => {
    e.preventDefault();
    valjSvang(v);
    senasteKalla = "pekning";
  });
});
pedal("p-gas","gas"); pedal("p-broms","broms");

function helskarm(){
  const d = document;
  try{
    if(d.fullscreenElement) d.exitFullscreen();
    else if(d.documentElement.requestFullscreen) d.documentElement.requestFullscreen();
  }catch(e){}
}

/* Startplats: ett långt, rakt segment på en namngiven gata nära mitten,
   inte en rondell, i höger körfält och i tillåten färdriktning. Tidigare
   startade bilen på vägsegment nummer ett, som kunde vara vad som helst —
   en parkeringsgata, mitt i en korsning eller mitt på vägen. */
function valjStart(){
  let bast = null, bastPoang = -Infinity;
  for(const s of vagsegment){
    const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
    if(len < 25 || s.rondell || s.typ === "service" || s.typ === "pedestrian") continue;
    const mitt = Math.hypot((s.ax+s.bx)/2, (s.az+s.bz)/2);
    let p = Math.min(len, 120) - mitt * 0.15;
    if(s.namn) p += 40;
    if(s.typ === "residential" || s.typ === "tertiary") p += 25;
    if(p > bastPoang){ bastPoang = p; bast = s; }
  }
  return bast || vagsegment[0];
}

function startlage(s){
  const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz) || 1;
  const ux = dx/len, uz = dz/len;
  const r = hogerOm(ux, uz);
  // Enkelriktat: mitt i vägen. Dubbelriktat: mitt i höger körfält.
  const sido = s.enkel ? 0 : s.halvbredd / 2;
  return { x:(s.ax+s.bx)/2 + r.x*sido, z:(s.az+s.bz)/2 + r.z*sido,
           kurs:Math.atan2(ux, uz) };
}

let startSegment = null;
function aterstall(){
  korning.fart = 0; korning.ratt = 0;
  if(!startSegment) startSegment = valjStart();
  if(!startSegment) return;
  if(!startRals(startSegment)){
    const l = startlage(startSegment);
    korning.x = l.x; korning.z = l.z; korning.kurs = l.kurs;
  }
  kurshistorik = []; blinkers = 0; svangval = 0;
}
