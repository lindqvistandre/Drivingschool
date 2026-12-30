/* A3: frågorna in i världen.
   Frågan placeras där situationen den handlar om faktiskt finns:
   väjningsfrågor i gatumynningar, oskyddade vid övergångsställen,
   hastighet där gränsen ändras, vägmärken vid skyltar. */
/* Varje situation har flera godtagbara kategorier, i fallande ordning.
   Det finns fler gatumynningar än väjningsfrågor, så utan andrahandsval
   hamnar merparten av frågorna på fel sorts plats. */
const SITUATION = {
  give_way:        ["vajning", "placering", "skyltar"],
  traffic_signals: ["vajning", "skyltar", "placering"],
  crossing:        ["oskyddade", "parkering", "hastighet"],
  fart:            ["hastighet", "placering"],
  stop:            ["skyltar", "vajning"],
  rondell:         ["vajning", "skyltar"],
  infart_forbjuden:["skyltar", "placering"]
};

function placeraFragor(){
  const bank = window.FRAGEBANK || [];
  if(!bank.length){ logg("Frågebanken kunde inte laddas"); return 0; }

  const kvar = {};
  bank.forEach(f => (kvar[f.kategori] = kvar[f.kategori] || []).push(f));
  Object.values(kvar).forEach(l => l.sort(() => Math.random()-0.5));
  const alla = bank.slice().sort(() => Math.random()-0.5);
  const anvanda = new Set();        // en fråga får bara placeras en gång

  // Ingen fråga direkt vid startplatsen — man ska hinna köra först
  const platser = skyltlista.filter(s => SITUATION[s.typ] &&
      Math.hypot(s.x - korning.x, s.z - korning.z) > 80)
    .sort(() => Math.random()-0.5);
  fragepunkter = [];

  for(const s of platser){
    if(anvanda.size >= bank.length) break;      // banken slut
    let f = null;
    for(const kat of SITUATION[s.typ]){
      const lista = kvar[kat];
      while(lista && lista.length && !f){
        const k = lista.pop();
        if(!anvanda.has(k.id)) f = k;
      }
      if(f) break;
    }
    while(!f && alla.length){
      const k = alla.pop();
      if(!anvanda.has(k.id)) f = k;
    }
    if(!f) break;
    anvanda.add(f.id);
    fragepunkter.push({ x:s.x, z:s.z, fraga:f, klar:false });
  }

  $("fragerakning").textContent = fragepunkter.length;
  return fragepunkter.length;
}

function kollaFragepunkt(){
  if(aktivFraga || $("sammanfattning").dataset.pa === "true") return;
  for(const p of fragepunkter){
    if(p.klar) continue;
    if(Math.hypot(p.x - korning.x, p.z - korning.z) > 26) continue;
    p.klar = true;
    oppnaFraga(p.fraga);
    return;
  }
}

function oppnaFraga(f){
  aktivFraga = f;
  korning.fart = 0;
  $("fr-kategori").textContent = (f.kategori || "").toUpperCase();
  $("fr-text").textContent = f.fraga;
  $("fr-forklaring").hidden = true;
  $("fr-fortsatt").textContent = "Hoppa över";
  const box = $("fr-svar"); box.innerHTML = "";
  f.alternativ.forEach((text, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = text;
    b.addEventListener("click", () => svaraFraga(i));
    box.appendChild(b);
  });
  $("fragerutan").dataset.pa = "true";
}

function svaraFraga(index){
  const f = aktivFraga; if(!f) return;
  const ratt = index === f.ratt;
  [...$("fr-svar").children].forEach((b, i) => {
    b.disabled = true;
    if(i === f.ratt) b.dataset.utfall = "ratt";
    else if(i === index) b.dataset.utfall = "fel";
  });
  $("fr-text2").textContent = f.forklaring;
  $("fr-regel").textContent = "Källa: " + f.regel +
    (f.kallaKontrollerad ? "" : "  ·  paragraf ej kontrollerad");
  $("fr-forklaring").hidden = false;
  $("fr-fortsatt").textContent = "Kör vidare";
  besvarade[f.id] = { forsta: ratt };
  $("rattrakning").textContent =
    Object.values(besvarade).filter(v => v.forsta).length;
}

/* A5: sammanfattning av körningen */
function visaSammanfattning(){
  const rakning = {};
  anmarkningar.forEach(a => rakning[a.typ] = (rakning[a.typ]||0) + 1);
  const poster = Object.entries(rakning).sort((a,b) => b[1]-a[1]);
  const kropp = $("sam-kropp");
  kropp.innerHTML = "";

  if(!poster.length){
    kropp.innerHTML = '<p class="sambra">Inga anmärkningar. Snyggt kört.</p>';
  } else {
    poster.forEach(([typ, n]) => {
      const r = REGLER[typ];
      const d = document.createElement("div");
      d.className = "samrad";
      d.innerHTML = `<b>${n}×</b><span>${r.text}` +
        (r.regel ? `<em>${r.regel}</em>` : "") + `</span>`;
      kropp.appendChild(d);
    });
  }
  const km = (korstrackaM/1000).toFixed(2);
  $("sam-rubrik").textContent = `${km} km körda · ${anmarkningar.length} anmärkningar`;
  $("sammanfattning").dataset.pa = "true";
  sparaFramsteg();
}
$("avsluta").addEventListener("click", visaSammanfattning);

/* Tillbaka till startmenyn. Scenen rivs så att nästa område byggs rent. */
$("byt").addEventListener("click", () => {
  if(renderare){
    renderare.domElement.remove();
    renderare.dispose && renderare.dispose();
  }
  pagar = false;
  scen = null; renderare = null; bil = null;
  vagsegment = []; rutnat = new Map(); husrutnat = new Map();
  korsningar = []; skyltlista = []; signaler = []; startSegment = null;
  kurshistorik = []; anmarkningar = []; senasteAnmarkning = {};
  navMal = null; navRutt = []; navInstruktioner = []; navKomponent = null;
  trafik = []; grafNoder = new Map(); grafLista = [];
  fragepunkter = []; aktivFraga = null;
  rals = null; svangval = 0; skyltRutnat = new Map(); senasteFramfor = []; mapillarySkyltar = [];
  $("hud").hidden = true;
  $("fragerutan").dataset.pa = "false";
  $("sammanfattning").dataset.pa = "false";
  $("start").style.display = "";
  $("bygg").disabled = false; $("testvarld").disabled = false;
  framdrift(0);
  logg("Välj område och bygg igen.");
});
$("fr-fortsatt").addEventListener("click", () => {
  $("fragerutan").dataset.pa = "false";
  aktivFraga = null;
});
$("sam-stang").addEventListener("click", () => {
  $("sammanfattning").dataset.pa = "false";
});
$("sam-nollstall").addEventListener("click", () => {
  anmarkningar = []; senasteAnmarkning = {}; korstrackaM = 0;
  $("anmrakning").textContent = "0";
  $("sammanfattning").dataset.pa = "false";
  sparaFramsteg();
});

/* B2: spara framsteg mellan besök */
function sparaFramsteg(){
  try{
    localStorage.setItem("korkort-framsteg", JSON.stringify({
      anmarkningar: anmarkningar.map(a => a.typ),
      km: korstrackaM, omrade: valtOmrade.namn
    }));
  }catch(e){}
}
function lasFramsteg(){
  try{
    const d = JSON.parse(localStorage.getItem("korkort-framsteg") || "null");
    if(d && d.km) return d;
  }catch(e){}
  return null;
}

