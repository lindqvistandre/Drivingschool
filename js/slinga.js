/* ═══ Uppdatering per bildruta ═══ */
function uppdatera(dt){
  const gas    = tangent["w"] || tangent["arrowup"]    || pekreglage.gas;
  const broms  = tangent["s"] || tangent["arrowdown"]  || pekreglage.broms;
  const vanst  = tangent["a"] || tangent["arrowleft"]  || pekreglage.vanster;
  const hoger  = tangent["d"] || tangent["arrowright"] || pekreglage.hoger;
  const hand   = tangent[" "];
  if(aktivFraga){ korning.fart = 0; }

  // Visa vad appen faktiskt uppfattar — gör det möjligt att se om problemet
  // ligger i reglagen eller i fysiken.
  const aktiva = [];
  if(gas) aktiva.push("GAS");
  if(broms) aktiva.push("BROMS");
  if(vanst) aktiva.push("VÄNSTER");
  if(hoger) aktiva.push("HÖGER");
  if(hand) aktiva.push("HANDBROMS");
  const ruta = $("inmatning");
  ruta.textContent = aktiva.length ? aktiva.join(" · ") : "klicka i bilden, kör med W A S D";
  ruta.dataset.aktiv = String(aktiva.length > 0);

  // Längsgående
  // 2,6 m/s² ger 0–100 km/h på cirka 11 s, som en vanlig bil.
  // Bromsen 8 m/s² motsvarar ungefär 0,8 g, en hård men verklig inbromsning.
  const maxFart = 28;                       // m/s ≈ 100 km/h
  const gaspadrag = Math.abs(korning.fart) < 8 ? 2.9 : 2.0;  // svagare på högre fart
  /* Bromsen stannar bilen och håller den stilla. Back kräver att man
     släpper bromsen och trycker igen — annars rusar bilen baklänges så
     fort den stannat, vilket var fallet tidigare (−32 km/h). Backen är
     begränsad till 10 km/h. */
  if(!broms) bromsSlappt = true;
  if(gas){
    korning.fart += (korning.fart < 0 ? 8.0 : gaspadrag) * dt;
    bromsSlappt = false;
  } else if(broms){
    if(korning.fart > 0.05){
      korning.fart = Math.max(0, korning.fart - 8.0 * dt);
      if(korning.fart === 0) bromsSlappt = false;
    } else if(bromsSlappt || korning.fart < -0.05){
      korning.fart -= 1.6 * dt;                // backa
    } else korning.fart = 0;
  }
  else korning.fart -= Math.sign(korning.fart) * Math.min(Math.abs(korning.fart), 1.1 * dt);
  if(hand) korning.fart -= Math.sign(korning.fart) * Math.min(Math.abs(korning.fart), 9 * dt);
  if(utanforVag && korning.fart > 7) korning.fart -= 9 * dt;
  korning.fart = Math.max(-2.8, Math.min(maxFart, korning.fart));
  if(Math.abs(korning.fart) < 0.12 && !gas && !broms) korning.fart = 0;

  // Styrning — minskar med farten, som i en riktig bil
  const maxRatt = 0.62 / (1 + Math.abs(korning.fart) * 0.1);
  if(vanst)      korning.ratt += 3.4 * dt;
  else if(hoger) korning.ratt -= 3.4 * dt;
  else           korning.ratt -= Math.sign(korning.ratt) * 5.2 * dt;
  korning.ratt = Math.max(-maxRatt, Math.min(maxRatt, korning.ratt));
  if(Math.abs(korning.ratt) < 0.01) korning.ratt = 0;

  korning.kurs += korning.ratt * (korning.fart / 7) * dt * 2.1;
  const foreX = korning.x, foreZ = korning.z;
  korning.x += Math.sin(korning.kurs) * korning.fart * dt;
  korning.z += Math.cos(korning.kurs) * korning.fart * dt;

  korstrackaM += Math.abs(korning.fart) * dt;
  flyttaSkuggor(korning.x, korning.z);
  bil.position.set(korning.x, 0, korning.z);
  bil.rotation.y = korning.kurs;

  // Kamera bakom bilen
  const bak = 9.5, upp = 4.4;
  const mal = new THREE.Vector3(
    korning.x - Math.sin(korning.kurs) * bak, upp,
    korning.z - Math.cos(korning.kurs) * bak);
  kamera.position.lerp(mal, Math.min(1, dt * 4.5));
  kamera.lookAt(korning.x + Math.sin(korning.kurs)*9, 1.3, korning.z + Math.cos(korning.kurs)*9);

  // Skyltar vänds mot kameran
  skyltlista.forEach(s => {
    if(s.vinkel === undefined &&
       Math.abs(s.x - korning.x) < 90 && Math.abs(s.z - korning.z) < 90)
      s.mesh.lookAt(kamera.position);
  });

  const traff = kollision();
  if(traff) hanteraKollision(traff, foreX, foreZ);
  uppdateraSignaler(dt);
  flyttaTrafik(dt);

  // Var är vi?
  const n = narmasteVag(korning.x, korning.z);
  if(n.seg){
    utanforVag = n.avstand > n.seg.halvbredd + 2.2;
    aktuellGrans = n.seg.grans;
    aktuellGata = n.seg.namn;
  } else utanforVag = true;

  bedom(dt, n);
  uppdateraNavigering();
  kollaFragepunkt();
  ritaHUD();
}

let hudRakning = 0;
function ritaHUD(){
  $("farttext").textContent = Math.round(Math.abs(korning.fart) * 3.6);
  $("utanfor").hidden = !utanforVag;
  const blink = Math.floor(performance.now()/450) % 2 === 0;
  $("blink-v").dataset.pa = String(blinkers === -1 && blink);
  $("blink-h").dataset.pa = String(blinkers ===  1 && blink);
  ritaKompass();
  if(++hudRakning % 6) return;
  ritaMinikarta();
  visaNavStatus();
  $("granssskylt").textContent = aktuellGrans;
  $("gata").textContent = aktuellGata;
  // Fortkörning och vägbanan hanteras av bedom(); skylten färgas bara om
  $("granssskylt").style.borderColor =
    Math.abs(korning.fart)*3.6 > aktuellGrans + 3 ? "#ff2a44" : "";
}

