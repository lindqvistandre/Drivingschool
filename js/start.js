/* ═══ Start ═══ */
let valtNavLage = "fri";
function byggLagesval(){
  document.querySelectorAll("[data-lage]").forEach(b => {
    b.addEventListener("click", () => {
      valtNavLage = b.dataset.lage;
      document.querySelectorAll("[data-lage]").forEach(x =>
        x.setAttribute("aria-pressed", String(x === b)));
    });
  });
}

function byggGrafikval(){
  const v = $("grafikval");
  v.value = grafikniva();
  v.addEventListener("change", () => {
    try{ localStorage.setItem("korkort-grafik", v.value); }catch(e){}
  });
}

function byggValj(){
  const box = $("valj");
  OMRADEN.forEach((o, i) => {
    const b = document.createElement("button");
    b.className = "omr"; b.type = "button";
    b.setAttribute("aria-pressed", String(i === 0));
    b.textContent = o.namn;
    b.addEventListener("click", () => {
      box.querySelectorAll(".omr").forEach(x => x.setAttribute("aria-pressed","false"));
      b.setAttribute("aria-pressed","true");
      valtOmrade = o;
    });
    box.appendChild(b);
  });
}

let sparadData = null, pagar = false;

async function starta(element){
  origo = { lat:valtOmrade.lat, lng:valtOmrade.lng };
  framdrift(0.55);
  logg("Bygger världen…");
  await new Promise(r => setTimeout(r, 30));

  initScen();
  const antal = byggVarld(element);
  if(!antal) throw new Error("Inga körbara vägar hittades i området");
  TRAFIKANTAL = $("trafikval").checked ? TRAFIK_NAR_PA : 0;
  const noder = byggGraf();
  logg("Vägnät: " + noder + " noder — startar trafik");
  bil = byggBil();
  startSegment = null;
  aterstall();
  seddaSkyltar = lasSedda();
  for(let i = 0; i < TRAFIKANTAL; i++){
    const t = nyTrafikbil(korning.x, korning.z);
    if(t) trafik.push(t);
  }
  // I minnesläget och Hitta dit ska frågerutorna inte avbryta körningen
  const antalFragor = valtNavLage === "fri" ? placeraFragor() : 0;
  logg(`${antalFragor} frågor utplacerade i världen`);
  byggKompass();
  framdrift(1);

  $("start").style.display = "none";
  $("hud").hidden = false;
  sattNavLage(valtNavLage);
  klocka = new THREE.Clock();
  pagar = true;
  animera();
}

function lasOmFel(f){
  logg("Fel: " + f.message);
  framdrift(0);
  $("bygg").disabled = false;
  $("testvarld").disabled = false;
}

$("oppnabok").addEventListener("click", () => oppnaSkyltbok());
$("bok-stang").addEventListener("click", () => { $("skyltbok").dataset.pa = "false"; });
$("helskarmknapp").addEventListener("click", () => helskarm());

$("bygg").addEventListener("click", async () => {
  $("bygg").disabled = true; $("testvarld").disabled = true;
  try{
    framdrift(0.15);
    const element = await hamtaOSM(valtOmrade);
    sparadData = element;
    await starta(element);
  }catch(f){ lasOmFel(f); }
});

$("testvarld").addEventListener("click", async () => {
  $("bygg").disabled = true; $("testvarld").disabled = true;
  try{
    logg("Bygger övningsområdet — inga nätanrop behövs.");
    await starta(ovningsomrade());
    $("spara").hidden = true;
  }catch(f){ lasOmFel(f); }
});

$("fil").addEventListener("change", async e => {
  const f = e.target.files[0];
  if(!f) return;
  try{
    const d = JSON.parse(await f.text());
    const element = Array.isArray(d) ? d : d.elements;
    if(!element || !element.length) throw new Error("Filen innehåller inga element");
    sparadData = element;
    logg("Läste " + element.length + " element från filen.");
    await starta(element);
  }catch(fel){ lasOmFel(fel); }
});

$("spara").addEventListener("click", () => {
  if(!sparadData) return;
  const blob = new Blob([JSON.stringify({ elements:sparadData })], { type:"application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "varld-" + valtOmrade.namn.toLowerCase() + ".json";
  a.click();
  URL.revokeObjectURL(a.href);
});

function initScen(){
  scen = new THREE.Scene();
  scen.fog = new THREE.Fog(0xaebfd0, 230, 760);

  // Himmel som en toning i stället för en platt färg
  const hc = document.createElement("canvas");
  hc.width = 2; hc.height = 256;
  const hg = hc.getContext("2d").createLinearGradient(0,0,0,256);
  hg.addColorStop(0,   "#4b7bb0");
  hg.addColorStop(0.5, "#8fb0cd");
  hg.addColorStop(1,   "#cdd8e0");
  const hx = hc.getContext("2d"); hx.fillStyle = hg; hx.fillRect(0,0,2,256);
  const himmel = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 24, 14),
    new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(hc),
      side:THREE.BackSide, depthWrite:false, fog:false }));
  scen.add(himmel);

  kamera = new THREE.PerspectiveCamera(62, innerWidth/innerHeight, 0.5, 1800);
  renderare = new THREE.WebGLRenderer({ antialias:true });
  const niva = grafikniva();
  renderare.setPixelRatio(Math.min(devicePixelRatio, niva === "hog" ? 2 : niva === "mellan" ? 1.5 : 1));
  renderare.setSize(innerWidth, innerHeight);
  document.body.appendChild(renderare.domElement);

  // I en inbäddad ram (iframe) får sidan inga tangenttryck förrän den fått
  // fokus. Därför tar vi fokus direkt och igen vid varje klick.
  renderare.domElement.tabIndex = 0;
  renderare.domElement.style.outline = "none";
  const taFokus = () => { try{ window.focus(); renderare.domElement.focus(); }catch(_){} };
  taFokus();
  renderare.domElement.addEventListener("pointerdown", taFokus);

  scen.add(new THREE.HemisphereLight(0xcfe0f0, 0x4a5240, 0.85));
  const sol = new THREE.DirectionalLight(0xfff1d8, 0.95);
  sol.position.set(160, 240, 110);
  scen.add(sol); scen.add(sol.target);
  stallInSkuggor(renderare, sol);
  const mot = new THREE.DirectionalLight(0x9fb4c8, 0.3);
  mot.position.set(-140, 90, -120);
  scen.add(mot);

  addEventListener("resize", () => {
    kamera.aspect = innerWidth/innerHeight;
    kamera.updateProjectionMatrix();
    renderare.setSize(innerWidth, innerHeight);
  });
}

function animera(){
  if(!pagar || !renderare) return;
  requestAnimationFrame(animera);
  uppdatera(Math.min(klocka.getDelta(), 0.05));
  renderare.render(scen, kamera);
}

byggValj();
byggGrafikval();
byggLagesval();
$("nyttmal").addEventListener("click", () => { if(navLage !== "fri") nyttMal(); });
