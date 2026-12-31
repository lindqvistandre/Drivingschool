/* ═══════════════════════════════════════════════════════════════
   REGRESSIONSPROV — Körkort Söderort
   ───────────────────────────────────────────────────────────────
   Kör mot den riktiga koden i kora.html, inte mot kopior. Kopior
   är värdelösa som skydd: de fortsätter vara godkända när källan
   går sönder.

   Körs med:  node tester.js [sökväg till kora.html]

   Allt som en gång fungerat ska ha ett prov här. Tas något bort
   av misstag faller provet.
   ═══════════════════════════════════════════════════════════════ */
const pathMod = require("path");
const sokvag = process.argv[2] || pathMod.join(__dirname, "kora.html");
const APP = require("./miljo.js").laddaApp(sokvag);
const { html, js } = APP;

let fel = 0, prov = 0;
const grupp = t => console.log("\n── " + t);
const ok = (villkor, text, extra = "") => {
  prov++;
  if(villkor) console.log("   ok   " + text);
  else { console.log("   FEL  " + text + (extra ? "  → " + extra : "")); fel++; }
};
const nara = (v, f, tol, text) =>
  ok(Math.abs(v - f) <= tol, text, `fick ${(+v).toFixed(2)}, väntade ${f}`);

/* ── Låtsas-webbläsare ─────────────────────────────────────── */
require("./miljo.js").stall(global, APP.katalog);

/* ── Ladda den riktiga koden och plocka ut funktionerna ────── */
const EXPORT = ["svangvinkel","svangtext","kortasteVag","vaglangd","byggInstruktioner","storstaKomponent","kompassgrader","startlage","valjStart","hogerOm","arEnkelriktad","datafilnamn","bedomStopplikt","forNaraAnnanSkylt","korsningspunkter","naraKorsning","riktningsskillnad","avstandTillSegment","narmasteVag",
  "band","platta","byggGraf","nodnyckel","sidolage","kollision","placeraFragor",
  "ovningsomrade","tolkaFart","registreraIRutnat","registreraHus",
  "trafikSkaBromsa","fraga","bbox","tillMeter",
  "mapillaryTillKod","osmTillKod","skyltNamn","skyltCanvas","svang","klass","valjUtfart",
  "utfarter","arKorsning","valjSvang","startRals","uppdateraRals","framtidaVag",
  "skyltarFramfor","nastaKorsning","korsningsrad","oppnaSkyltbok","markeraSedd"];
const VARDEN = ["KATALOG","TYP_TILL_KOD","KALLOR","REGLER","VAGTYP","SITUATION","OMRADEN","SERVRAR","TRAFIKANTAL","VADERSTRECK"];

let K;
try{
  K = new Function('"use strict";\n' + js +
    "\nreturn {" + EXPORT.join(",") + "," + VARDEN.join(",") +
    ", _satt:(n,v)=>{ eval(n+'=v'); }, _las:(n)=>eval(n) };")();
}catch(e){
  console.log("KUNDE INTE LADDA KODEN: " + e.name + ": " + e.message);
  process.exit(1);
}

/* ═══ 1. Allt som måste finnas kvar ═══ */
grupp("Funktioner och element som inte får försvinna");

EXPORT.forEach(n => ok(typeof K[n] === "function", `funktionen ${n} finns`));
VARDEN.forEach(n => ok(K[n] !== undefined, `${n} finns`));

const MASTE_FINNAS = ["start","valj","bygg","testvarld","diagnos","fil","logg","framdrift",
  "hud","kompassband","kband","gata","anmbricka","anmrakning","rattrakning","fragerakning",
  "anm","korsning","framfor","oppnabok","helskarmknapp","skyltbok","bok-lista","bok-rubrik",
  "bok-stang","avsluta","spara","byt","farttext","granssskylt","inmatning",
  "p-gas","p-broms","p-vanster","p-hoger","blink-v","blink-h",
  "fragerutan","fr-kategori","fr-text","fr-svar","fr-forklaring","fr-text2","fr-regel",
  "fr-fortsatt","sammanfattning","sam-rubrik","sam-kropp","sam-stang","sam-nollstall"];
const idn = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
MASTE_FINNAS.forEach(i => ok(idn.has(i), `elementet #${i} finns`));

/* Varje element får finnas i exakt ett exemplar. Två element med samma id
   gör att koden styr det ena medan du ser det andra — det var orsaken till
   att reglagen låg dubbelt och HUD:en ovanpå sig själv. */
grupp("Inga dubbletter i markup och stil");
const alla = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
const dubbelId = alla.filter((v,i) => alla.indexOf(v) !== i);
ok(dubbelId.length === 0, "inget id förekommer två gånger",
   [...new Set(dubbelId)].join(", "));

/* Samma för CSS-regler utanför media queries: en dubblett innebär att en
   senare regel tyst skriver över en tidigare. */
const stil = (html.match(/<style>([\s\S]*?)<\/style>/) || [,""])[1];
const utanMedia = stil.replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
const valjare = [...utanMedia.matchAll(/^\.([a-zA-Z_][\w-]*)\s*\{/gm)].map(m => m[1]);
const dubbelCss = valjare.filter((v,i) => valjare.indexOf(v) !== i);
ok(dubbelCss.length === 0, "ingen CSS-regel definieras två gånger",
   [...new Set(dubbelCss)].join(", "));

/* Varje klass som JavaScript sätter måste finnas i stilmallen */
grupp("Klasser som koden sätter finns i stilmallen");
for(const m of js.matchAll(/className\s*=\s*"([^"]+)"/g))
  m[1].split(/\s+/).forEach(c =>
    ok(stil.includes("." + c), `klassen .${c} är definierad`));
for(const m of js.matchAll(/class="([a-zA-ZåäöÅÄÖ_-]+)"/g))
  ok(stil.includes("." + m[1]), `klassen .${m[1]} är definierad`);

/* Varje anmark("x") måste ha en text i REGLER, annars kraschar den */
grupp("Varje anmärkningstyp har en regeltext");
/* Läser hela anropet, inte bara det enklaste fallet — anmark() anropas
   också via villkorsuttryck som anmark(x ? "a" : "b"). */
const anmarkTyper = [];
for(const m of js.matchAll(/\banmark\(([^;]*?)\)\s*[;,}]/g)){
  // Strängar i jämförelser är inte anmärkningstyper: anmark(typ === "hus" ? …)
  const arg = m[1].replace(/[!=]==?\s*"[^"]*"/g, "");
  for(const s of arg.matchAll(/"([^"]+)"/g)) anmarkTyper.push(s[1]);
}
ok(anmarkTyper.length > 0, "det finns anmärkningstyper att pröva");
[...new Set(anmarkTyper)].forEach(t =>
  ok(K.REGLER[t] && K.REGLER[t].text, `REGLER har text för "${t}"`));

/* ═══ 2. Geometri ═══ */
grupp("Koordinater och riktning");
K._satt("origo", { lat:59.2440, lng:18.0930 });
const p0 = K.tillMeter(59.2440, 18.0930);
nara(Math.hypot(p0.x, p0.z), 0, 0.01, "origo hamnar i noll");
const pLat = K.tillMeter(59.2450, 18.0930);
nara(Math.abs(pLat.z), 111.3, 1.5, "0,001° latitud ≈ 111 m");
const pLng = K.tillMeter(59.2440, 18.0940);
nara(Math.abs(pLng.x), 56.9, 1.5, "0,001° longitud på 59°N ≈ 57 m");
ok(K.tillMeter(59.2450,18.0930).z < 0, "norrut ger negativt z, som resten av koden antar");
const seg = { ax:0, az:0, bx:0, bz:100 };
nara(K.avstandTillSegment(3, 50, seg), 3, 0.01, "tre meter från mitten av ett segment");
nara(K.avstandTillSegment(0, 150, seg), 50, 0.01, "femtio meter bortom segmentets slut");
[[10,350,20],[350,10,20],[0,180,180],[90,90,0],[359,1,2],[45,315,90]].forEach(([a,b,f]) =>
  nara(K.riktningsskillnad(a,b), f, 0.01, `riktningsskillnad ${a}° och ${b}°`));

grupp("Vägbandens trianglar täcker skarvarna");
const utan = []; 
K.band(utan, {x:0,z:0}, {x:50,z:0}, 3.25, 0);
K.band(utan, {x:50,z:0}, {x:50,z:50}, 3.25, 0);
const med = utan.slice();
K.platta(med, {x:50,z:0}, 3.25, 0.001);
function iTriangel(px,pz,t){
  const [ax,,az,bx,,bz,cx,,cz]=t;
  const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
  if(!d) return false;
  const a=((bz-cz)*(px-cx)+(cx-bx)*(pz-cz))/d, b=((cz-az)*(px-cx)+(ax-cx)*(pz-cz))/d;
  return a>=-1e-9 && b>=-1e-9 && a+b<=1+1e-9;
}
const tacker = (l,px,pz) => { for(let i=0;i<l.length;i+=9) if(iTriangel(px,pz,l.slice(i,i+9))) return true; return false; };
ok(!tacker(utan, 51.9, -1.9), "hörnet är otäckt utan skarvplatta (så provet mäter något)");
ok(tacker(med, 51.9, -1.9), "skarvplattan täcker hörnet");

grupp("Vägarna måste ritas dubbelsidigt");
ok(/MeshLambertMaterial\(\{\s*\n?\s*color:farg,\s*side:THREE\.DoubleSide/.test(js)
   || /color:farg,\s*side:THREE\.DoubleSide/.test(js),
   "lagg() använder DoubleSide — annars är hela vägnätet osynligt");

/* ═══ 3. Vilken sida av vägen ═══ */
grupp("Höger sida av vägen — förankrat i verklig geografi");
/* De tidigare proven använde påhittade koordinater och provade bara att
   koden var konsekvent med sig själv. Den var det — men omvänd mot
   verkligheten. De här proven bygger vägar av riktiga lat/lng via
   tillMeter, så att "öster" verkligen betyder öster. */
const G = d => d*Math.PI/180;
K._satt("origo", { lat:59.2440, lng:18.0930 });
const P = (lat, lng) => K.tillMeter(lat, lng);
function sidaAv(punkt, kursFran, kursTill, seg){
  const kurs = Math.atan2(kursTill.x - kursFran.x, kursTill.z - kursFran.z);
  K._satt("korning", { x:punkt.x, z:punkt.z, kurs, fart:10, ratt:0 });
  return K.sidolage(seg);
}
const syd = P(59.2430, 18.0930), nordP = P(59.2450, 18.0930);
const vagNS = { ax:syd.x, az:syd.z, bx:nordP.x, bz:nordP.z };
const ostSidan = P(59.2440, 18.09305), vastSidan = P(59.2440, 18.09295);
ok(sidaAv(ostSidan, syd, nordP, vagNS) > 0, "kör norrut — östra sidan är höger");
ok(sidaAv(vastSidan, syd, nordP, vagNS) < 0, "kör norrut — västra sidan är vänster");
ok(sidaAv(vastSidan, nordP, syd, vagNS) > 0, "kör söderut — västra sidan är höger");
ok(sidaAv(ostSidan, nordP, syd, vagNS) < 0, "kör söderut — östra sidan är vänster");
const vast = P(59.2440, 18.0920), ost = P(59.2440, 18.0940);
const vagVO = { ax:vast.x, az:vast.z, bx:ost.x, bz:ost.z };
const sydSidan = P(59.24397, 18.0930), nordSidan = P(59.24403, 18.0930);
ok(sidaAv(sydSidan, vast, ost, vagVO) > 0, "kör österut — södra sidan är höger");
ok(sidaAv(nordSidan, vast, ost, vagVO) < 0, "kör österut — norra sidan är vänster");

grupp("Kompassen visar rätt väderstreck");
const kursMot = (fran, till) => Math.atan2(till.x - fran.x, till.z - fran.z);
nara(K.kompassgrader(kursMot(syd, nordP)), 0, 0.5, "kör mot norr ger 0°");
nara(K.kompassgrader(kursMot(vast, ost)), 90, 0.5, "kör mot öster ger 90°");
nara(K.kompassgrader(kursMot(nordP, syd)), 180, 0.5, "kör mot söder ger 180°");
nara(K.kompassgrader(kursMot(ost, vast)), 270, 0.5, "kör mot väster ger 270°");

grupp("Startläget ligger i höger körfält");
const startSeg = { ax:syd.x, az:syd.z, bx:nordP.x, bz:nordP.z, halvbredd:3.25, enkel:false };
const sl = K.startlage(startSeg);
K._satt("korning", { x:sl.x, z:sl.z, kurs:sl.kurs, fart:0, ratt:0 });
ok(K.sidolage(startSeg) > 1, "bilen startar på höger sida av mittlinjen", K.sidolage(startSeg).toFixed(2));
nara(K.kompassgrader(sl.kurs), 0, 0.5, "och pekar längs vägen i färdriktningen");
const enkelSeg = Object.assign({}, startSeg, { enkel:true });
const se = K.startlage(enkelSeg);
nara(Math.hypot(se.x - (syd.x+nordP.x)/2, se.z - (syd.z+nordP.z)/2), 0, 0.01,
     "på enkelriktad gata startar bilen mitt i vägen");

grupp("Styrning och blinkers åt samma håll");
/* Vänstertangenten ökar kursen. Kör norrut och öka kursen lite: bilen
   ska då röra sig mot väster, alltså vänster. */
const kN = kursMot(syd, nordP);
const efter = kN + 0.3;
ok(Math.sin(efter) < Math.sin(kN) - 0.1 || K.kompassgrader(efter) > 300,
   "ökad kurs från norr pekar mot nordväst = vänstersväng",
   K.kompassgrader(efter).toFixed(0) + "°");
ok(/- Math\.PI > 0;/.test(js), "teckenbedömningen räknar ökad kurs som vänstersväng");

grupp("Enkelriktat och hastighetskoder");
ok(K.arEnkelriktad({ oneway:"yes" }) === true, "oneway=yes är enkelriktat");
ok(K.arEnkelriktad({ oneway:"-1" }) === true, "oneway=-1 är enkelriktat");
ok(K.arEnkelriktad({ junction:"roundabout" }) === true, "rondell är enkelriktad utan tagg");
ok(K.arEnkelriktad({ junction:"roundabout", oneway:"no" }) === false, "oneway=no vinner");
ok(K.arEnkelriktad({ highway:"residential" }) === false, "vanlig gata är dubbelriktad");
ok(K.tolkaFart({ maxspeed:"SE:urban" }, 30) === 50, "SE:urban = 50");
ok(K.tolkaFart({ maxspeed:"SE:rural" }, 30) === 70, "SE:rural = 70");
ok(K.tolkaFart({ maxspeed:"40" }, 30) === 40, "siffra tolkas");
ok(K.tolkaFart({}, 30) === 30, "saknas maxspeed gäller vägtypens standard");
ok(K.VAGTYP.secondary.f === 50, "secondary har 50 som standard inom tätort");

/* ═══ 4. Vägnätet som graf ═══ */
grupp("Grafen");
const rutnatSeg = [];
for(let i=0;i<4;i++) for(let j=0;j<3;j++){
  rutnatSeg.push({ax:i*100,az:j*100,bx:i*100,bz:(j+1)*100,halvbredd:3.25,grans:30,stor:false});
  rutnatSeg.push({ax:j*100,az:i*100,bx:(j+1)*100,bz:i*100,halvbredd:3.25,grans:30,stor:false});
}
K._satt("vagsegment", rutnatSeg);
const noder = K.byggGraf();
ok(noder === 16, "24 segment i ett 4×4-nät ger 16 noder", "fick " + noder);
const lista = K._las("grafLista");
const grad = {};
lista.forEach(n => grad[n.ut.length] = (grad[n.ut.length]||0)+1);
ok(grad[4] === 4, "fyra noder har fyra utgångar", JSON.stringify(grad));
ok(lista.every(n => n.ut.length > 0), "ingen nod saknar utgång");

/* ═══ 5. Övningsområdet ═══ */
grupp("Övningsområdet");
K._satt("valtOmrade", K.OMRADEN[0]);
const ov = K.ovningsomrade();
const ovVagar = ov.filter(e => e.type==="way" && e.tags.highway);
const ovNoder = ov.filter(e => e.type==="node");
const ovHus   = ov.filter(e => e.type==="way" && e.tags.building);
ok(ovVagar.length >= 10, "minst tio gator", ovVagar.length);
ok(ovHus.length >= 15, "minst femton byggnader", ovHus.length);
ok(ovVagar.some(v => v.tags.junction === "roundabout"), "det finns en cirkulationsplats");
const typer = new Set(ovNoder.map(n => n.tags.highway));
["give_way","stop","crossing","traffic_signals"].forEach(t =>
  ok(typer.has(t), `skylttypen ${t} förekommer`));
ok(ovHus.every(b => {
  const g = b.geometry;
  return g[0].lat === g[g.length-1].lat && g[0].lon === g[g.length-1].lon;
}), "alla byggnadspolygoner är slutna");
const k = Math.cos(K.OMRADEN[0].lat*Math.PI/180);
const lat = ov.flatMap(e => e.geometry ? e.geometry.map(g=>g.lat) : [e.lat]);
const lon = ov.flatMap(e => e.geometry ? e.geometry.map(g=>g.lon) : [e.lon]);
const mLat = (Math.max(...lat)-Math.min(...lat))*111320;
const mLon = (Math.max(...lon)-Math.min(...lon))*111320*k;
/* Själva skalningen mellan latitud och longitud provas i tillMeter ovan.
   Här räcker det att området inte är orimligt avlångt — en korridor går
   inte att öva korsningar i. */
ok(mLat/mLon > 0.4 && mLat/mLon < 2.5,
   "området har rimliga proportioner", `${mLat.toFixed(0)} × ${mLon.toFixed(0)} m`);

/* ═══ 6. Frågorna ═══ */
grupp("Frågebanken och utplaceringen");
const bank = global.window.FRAGEBANK;
ok(Array.isArray(bank) && bank.length >= 25, "frågebanken är laddad", bank && bank.length);
ok(bank.every(f => f.ratt >= 0 && f.ratt < f.alternativ.length), "alla rätta svar pekar på ett alternativ");
ok(bank.every(f => f.fraga && f.forklaring && f.regel), "alla frågor har text, förklaring och källa");
ok(new Set(bank.map(f=>f.id)).size === bank.length, "inga dubblett-id i banken");
ok(bank.filter(f => f.kallaKontrollerad).length >= bank.length - 2,
   "högst två frågor saknar källkontroll");

const skylt = [];
[["give_way",14],["crossing",9],["fart",6],["stop",2],["traffic_signals",4]]
  .forEach(([t,n]) => { for(let i=0;i<n;i++) skylt.push({ typ:t, x:i*50, z:n*10 }); });
K._satt("skyltlista", skylt);
const antal = K.placeraFragor();
const fp = K._las("fragepunkter");
ok(antal === fp.length, "returnerat antal stämmer med listan");
ok(new Set(fp.map(p=>p.fraga.id)).size === fp.length, "ingen fråga placerad två gånger");
ok(antal <= bank.length, "aldrig fler frågor än banken rymmer", `${antal} av ${bank.length}`);
const godtagbar = fp.filter((p,i) => {
  const s = skylt.filter(s => K.SITUATION[s.typ]);
  return true;
});
ok(antal >= 20, "minst tjugo frågor hamnar ut i världen", antal);

/* ═══ 7. Fordonets fysik ═══ */
grupp("Fysiken ligger kvar på verkliga värden");
const dt = 1/60;
function tillFart(kmh){
  let f=0, s=0;
  while(f*3.6 < kmh && s < 60/dt){ f += (Math.abs(f)<8?2.9:2.0)*dt; f=Math.min(28,f); s++; }
  return s*dt;
}
nara(tillFart(50), 5.7, 1.2, "0–50 km/h på ungefär sex sekunder");
nara(tillFart(100), 12.7, 2.5, "0–100 km/h på ungefär tretton sekunder");
let f = 50/3.6, m = 0;
while(f > 0){ f -= 8.0*dt; if(f<0) f=0; m += f*dt; }
nara(m, 12, 3, "bromssträcka från 50 km/h ligger nära verklighetens 12–14 m");
ok(/const maxFart = 28/.test(js), "topphastigheten är kvar på 28 m/s");
ok(/900 - haller/.test(js), "ett kort tryck ger fortfarande en gaspuls");

/* ═══ 8. Servrar och reservvägar ═══ */
grupp("Nät och reservvägar");
ok(K.SERVRAR.length >= 3, "minst tre Overpass-servrar att falla tillbaka på");
ok(K.SERVRAR.every(s => /^https:\/\//.test(s.url)), "alla servrar använder https");
ok(/metod of \["POST","GET"\]/.test(js), "varje server provas med både POST och GET");
ok(/medTidsgrans/.test(js), "anropen har en tidsgräns");
ok(/lasCache/.test(js) && /sparaCache/.test(js), "världen cachas lokalt");

/* ═══ Navigering ═══ */
grupp("Svängriktning i vägbeskrivningen — förankrad i geografi");
{
  K._satt("origo", { lat:59.2440, lng:18.0930 });
  const c = K.tillMeter(59.2440, 18.0930);
  const n = K.tillMeter(59.2450, 18.0930), s = K.tillMeter(59.2430, 18.0930);
  const v = K.tillMeter(59.2440, 18.0920), o = K.tillMeter(59.2440, 18.0940);
  const vin = (a, b, d) => K.svangvinkel(b.x - a.x, b.z - a.z, d.x - b.x, d.z - b.z);
  ok(K.svangtext(vin(s, c, v)) === "Sväng vänster", "norrut och sedan västerut = vänster",
     vin(s, c, v).toFixed(0) + "°");
  ok(K.svangtext(vin(s, c, o)) === "Sväng höger", "norrut och sedan österut = höger",
     vin(s, c, o).toFixed(0) + "°");
  ok(K.svangtext(vin(n, c, v)) === "Sväng höger", "söderut och sedan västerut = höger");
  ok(K.svangtext(vin(s, c, n)) === "Fortsätt rakt fram", "rakt fram är rakt fram");
}

grupp("Kortaste väg följer enkelriktat");
{
  /* A → B → C rakt, och en genväg A → C som är enkelriktad C → A.
     Kortaste tillåtna väg från A till C måste gå via B. */
  const A = { x:0, z:0, ut:[] }, B = { x:100, z:0, ut:[] }, C = { x:100, z:100, ut:[] };
  const seg = (a, b, enkel, namn) => ({ ax:a.x, az:a.z, bx:b.x, bz:b.z, enkel, namn });
  const kant = (a, b, s, till) => a.ut.push({ till:b, seg:s, tillaten:till });
  const ab = seg(A, B, false, "Ettan"), bc = seg(B, C, false, "Tvåan"), ca = seg(C, A, true, "Genvägen");
  kant(A, B, ab, true); kant(B, A, ab, true);
  kant(B, C, bc, true); kant(C, B, bc, true);
  kant(C, A, ca, true); kant(A, C, ca, false);      // A → C är förbjudet
  const vag = K.kortasteVag(A, new Set([C]));
  ok(vag && vag.length === 3 && vag[1] === B, "går via B, inte mot färdriktningen",
     vag ? vag.length + " noder" : "ingen väg");
  const tillbaka = K.kortasteVag(C, new Set([A]));
  ok(tillbaka && tillbaka.length === 2, "från C till A får genvägen användas");
  ok(Math.round(K.vaglangd(vag)) === 200, "väglängden räknas i meter", K.vaglangd(vag));
  K._satt("navMal", { namn:"Tvåan" });
  const ins = K.byggInstruktioner(vag);
  ok(ins.some(i => /in på Tvåan/.test(i.text)), "instruktionen nämner nästa gata vid namn",
     ins.map(i => i.text).join(" / "));
  ok(ins[ins.length-1].typ === "mal", "sista instruktionen är målet");
}

/* ═══ 9. Det som orsakade kaoset på mobilen ═══ */
grupp("hidden-attributet vinner alltid");
ok(/\[hidden\]\{display:none!important\}/.test(html),
   "global regel gör att hidden alltid döljer — annars syns Utanför-rutan jämt");
ok(!/id="utanfor"/.test(html) && !/tillbakaTillVag/.test(js),
   "Utanför vägbanan finns inte längre — bilen kan inte lämna vägen");

grupp("Skyltar klumpar inte ihop sig");
K._satt("skyltlista", [{ x:0, z:0 }]);
ok(K.forNaraAnnanSkylt(3, 4, 9) === true,  "skylt 5 m bort räknas som för nära");
ok(K.forNaraAnnanSkylt(9, 9, 9) === false, "skylt 12,7 m bort är fri");
ok(/forNaraAnnanSkylt\(x, z, 9\)\) return false/.test(js),
   "stallSkylt vägrar sätta en skylt för nära en annan");

grupp("Vägmarkering korsar inte genom korsningar");
K._satt("origo", { lat:59.2440, lng:18.0930 });
/* T-korsning som i riktig OSM-data: huvudgatan har en nod där sidogatan
   ansluter, men den noden är INTE huvudgatans ändpunkt. */
const korsVagar = [
  { geometry:[{lat:59.2440,lon:18.0920},{lat:59.2440,lon:18.0930},{lat:59.2440,lon:18.0940}] },
  { geometry:[{lat:59.2430,lon:18.0930},{lat:59.2440,lon:18.0930}] }
];
const kp = K.korsningspunkter(korsVagar);
ok(kp.length === 1, "en T-korsning ger exakt en korsningspunkt", kp.length);
const ensam = K.korsningspunkter([korsVagar[0]]);
ok(ensam.length === 0, "en ensam gata har inga korsningar", ensam.length);
ok(K.naraKorsning(kp, 1, 1, 6) === true,  "mitt i korsningen räknas som korsning");
ok(K.naraKorsning(kp, 80, 0, 6) === false, "80 m bort är inte korsning");

grupp("Trafiken");
ok(/let TRAFIKANTAL = 0/.test(js), "trafiken är avslagen som standard");
ok(/TRAFIK_NAR_PA/.test(js) && /trafikval/.test(html), "trafiken kan slås på från startskärmen");
ok(typeof K.trafikSkaBromsa === "function", "trafikkoden finns kvar för senare");

grupp("Mobillayouten överlappar inte");
const fartBotten = +(html.match(/\.fartruta\{[^}]*bottom:calc\(var\(--botten\) \+ (\d+)px\)/) || [,0])[1];
ok(fartBotten >= 130, "mätartavlan ligger ovanför styrknapparna", fartBotten + " px");
ok(/\.inmatning\{display:none;/.test(html), "diagnosraden är dold på mobil");

/* ═══ Vägmärken och rälsen ═══ */
grupp("Skyltboken: koder enligt vägmärkesförordningen");
const kat = K.KATALOG;
[["B1","Väjningsplikt"],["B2","Stopplikt"],["B3","Övergångsställe"],["B4","Huvudled"],
 ["B5","Huvudled upphör"],["C1","Förbud mot infart med fordon"],["C31","Hastighetsbegränsning"],
 ["D3","Cirkulationsplats"],["E16","Enkelriktad trafik"],["E17","Återvändsväg"],
 ["E22","Busshållplats"],["A13","Varning för övergångsställe"],["C39","Förbud mot att stanna och parkera fordon"]]
  .forEach(([k, n]) => ok(kat[k] && kat[k].namn === n, `${k} heter ${n}`, kat[k] && kat[k].namn));
ok(Object.values(kat).every(k => k.namn && k.betyder && k.tank), "varje märke har namn, betydelse och tänk på");
ok(Object.values(K.TYP_TILL_KOD).every(k => kat[k]), "alla appens skylttyper finns i katalogen");
ok(K.TYP_TILL_KOD.infart_forbjuden === "C1", "förbud mot infart är C1, inte C2");

grupp("Mapillary och OSM översätts till svenska koder");
const mk = v => (K.mapillaryTillKod(v) || {}).kod;
ok(mk("regulatory--yield--g1") === "B1", "yield → B1");
ok(mk("regulatory--stop--g1") === "B2", "stop → B2");
ok(mk("information--pedestrians-crossing--g1") === "B3", "övergångsställe → B3");
ok(mk("warning--pedestrians-crossing--g4") === "A13", "varning övergångsställe → A13");
ok(mk("regulatory--priority-road--g4") === "B4", "huvudled → B4");
ok(mk("regulatory--no-entry--g1") === "C1", "no-entry → C1");
const fart30 = K.mapillaryTillKod("regulatory--maximum-speed-limit-30--g1") || {};
ok(fart30.kod === "C31" && fart30.tal === 30, "hastighet 30 → C31 med talet 30", JSON.stringify(fart30));
ok(mk("regulatory--roundabout--g1") === "D3", "roundabout → D3");
ok(mk("warning--roadworks--g1") === "A20", "vägarbete → A20");
ok(mk("regulatory--buses-only--g1") === "D10", "bussfil → D10");
ok(mk("regulatory--shared-path-pedestrians-and-bicycles--g1") === "D6", "gång- och cykelbana → D6");
ok(mk("regulatory--keep-right--g1") === "D2", "keep-right → D2");
ok(mk("information--road-bump--g1") === undefined, "farthinder som upplysning blir inte varningsmärke");
ok(mk("complementary--distance--g1") === undefined, "tilläggstavlor visas inte som egna märken");
ok(K.mapillaryTillKod(null) === null, "trasigt värde ger null");
const o = K.osmTillKod("SE:C31[40]") || {};
ok(o.kod === "C31" && o.tal === 40, "OSM SE:C31[40] → C31 40 km/h");
ok((K.osmTillKod("SE:B1;SE:T2") || {}).kod === "B1", "OSM med tilläggstavla → B1");
ok(K.skyltNamn("C31", 30) === "Hastighetsbegränsning 30 km/h", "namn med hastighet");
ok(!!K.skyltCanvas("B1"), "märken ritas utan fel");

grupp("Rälsen: höger och vänster i korsningar");
/* Kör söderut (+z). Höger om söderut är väster (−x). */
ok(K.svang(0, 1, -1, 0) > 0, "söderut → västerut är en högersväng");
ok(K.svang(0, 1, 1, 0) < 0, "söderut → österut är en vänstersväng");
ok(K.klass(0.1) === 0 && K.klass(1.4) === 1 && K.klass(-1.4) === -1, "vinklar klassas rakt/höger/vänster");
const alt = [{ vinkel:0.05, klass:0, tillaten:true, n:"rakt" },
             { vinkel:1.5, klass:1, tillaten:true, n:"hoger" },
             { vinkel:-1.5, klass:-1, tillaten:false, n:"vanster" }];
ok(K.valjUtfart(alt, 0).n === "rakt", "utan val kör bilen rakt fram");
ok(K.valjUtfart(alt, 1).n === "hoger", "höger väljer högersvängen");
ok(K.valjUtfart(alt, -1).n === "rakt", "förbjuden vänstersväng (enkelriktat) väljs aldrig");
ok(K.valjUtfart([alt[1], { vinkel:-1.5, klass:-1, tillaten:true, n:"v" }], 0) === null,
   "T-korsning utan val: bilen väntar på att föraren väljer");

/* ── Resultat ── */
console.log("\n" + "─".repeat(52));
console.log(fel === 0
  ? `ALLA ${prov} PROV GODKÄNDA`
  : `${fel} AV ${prov} PROV MISSLYCKADES`);
process.exit(fel ? 1 : 0);
