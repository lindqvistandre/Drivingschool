/* ═══ Uppdatering per bildruta ═══ */
function uppdatera(dt){
  const gas    = tangent["w"] || tangent["arrowup"]    || pekreglage.gas;
  const broms  = tangent["s"] || tangent["arrowdown"]  || tangent[" "] || pekreglage.broms;
  if(aktivFraga){ korning.fart = 0; }

  const aktiva = [];
  if(gas) aktiva.push("GAS");
  if(broms) aktiva.push("BROMS");
  if(svangval) aktiva.push(svangval < 0 ? "VÄNSTER I NÄSTA KORSNING" : "HÖGER I NÄSTA KORSNING");
  const ruta = $("inmatning");
  ruta.textContent = aktiva.length ? aktiva.join(" · ") : "W gas · S broms · A/D välj håll";
  ruta.dataset.aktiv = String(aktiva.length > 0);

  // Bilen går på räls i sitt körfält — se js/rals.js
  if(!aktivFraga) uppdateraRals(dt, gas, broms);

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

  // Skyltar utan fast riktning vänds mot kameran
  skyltlista.forEach(s => {
    if(s.vinkel === undefined && s.mesh &&
       Math.abs(s.x - korning.x) < 90 && Math.abs(s.z - korning.z) < 90)
      s.mesh.lookAt(kamera.position);
  });

  uppdateraSignaler(dt);
  flyttaTrafik(dt);
  bedomRals(dt);
  uppdateraNavigering();
  kollaFragepunkt();
  ritaHUD();
}

let hudRakning = 0;
function ritaHUD(){
  $("farttext").textContent = Math.round(Math.abs(korning.fart) * 3.6);
  const blink = Math.floor(performance.now()/450) % 2 === 0;
  $("blink-v").dataset.pa = String(blinkers === -1 && blink);
  $("blink-h").dataset.pa = String(blinkers ===  1 && blink);
  ritaKompass();
  if(++hudRakning % 6) return;
  ritaMinikarta();
  visaNavStatus();
  ritaFramfor();
  $("granssskylt").textContent = aktuellGrans;
  $("gata").textContent = aktuellGata;
  // Fortkörning och vägbanan hanteras av bedom(); skylten färgas bara om
  $("granssskylt").style.borderColor =
    Math.abs(korning.fart)*3.6 > aktuellGrans + 3 ? "#ff2a44" : "";
}

