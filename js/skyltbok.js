/* ═══ Skyltboken ═══
   Alla vägmärken appen känner till: kod, namn och vad du ska tänka på.
   Koderna och namnen följer vägmärkesförordningen (2007:90) och
   Transportstyrelsens föreskrifter TSFS 2019:74. Varje märke ritas i
   koden, så att samma bild används i världen, i panelen och i boken. */

const KATALOG = {
  A13:{ namn:"Varning för övergångsställe", grupp:"Varningsmärke",
        betyder:"Ett övergångsställe kommer längre fram.",
        tank:"Sänk farten och leta efter gående redan nu." },
  A9: { namn:"Varning för farthinder", grupp:"Varningsmärke",
        betyder:"Ett farthinder kommer längre fram.",
        tank:"Sänk farten innan du når hindret." },
  A5: { namn:"Varning för avsmalnande väg", grupp:"Varningsmärke",
        betyder:"Vägen blir smalare längre fram.", tank:"Sänk farten och var beredd att släppa fram mötande." },
  A20:{ namn:"Varning för vägarbete", grupp:"Varningsmärke",
        betyder:"Vägarbete längre fram.", tank:"Sänk farten och se upp för arbetare och avstängningar." },
  A40:{ namn:"Varning för annan fara", grupp:"Varningsmärke",
        betyder:"Varnar för en fara som inte har ett eget märke. Tilläggstavlan säger vilken.",
        tank:"Läs tilläggstavlan och sänk farten." },
  A:  { namn:"Varningsmärke", grupp:"Varningsmärke",
        betyder:"Varnar för en fara längre fram på vägen.",
        tank:"Sänk farten och var beredd på det märket varnar för." },
  B1: { namn:"Väjningsplikt", grupp:"Väjningspliktsmärke",
        betyder:"Du har väjningsplikt mot fordon på den korsande vägen.",
        tank:"Sänk farten i god tid, titta åt båda hållen och släpp fram trafiken. Stanna om det behövs." },
  B2: { namn:"Stopplikt", grupp:"Väjningspliktsmärke",
        betyder:"Du ska stanna helt före korsningen och väja för trafik på korsande väg.",
        tank:"Stanna helt vid stopplinjen — även när vägen är fri." },
  B3: { namn:"Övergångsställe", grupp:"Väjningspliktsmärke",
        betyder:"Här är ett övergångsställe.",
        tank:"Gående som är på väg ut på övergångsstället har företräde. Sänk farten och var beredd att stanna." },
  B4: { namn:"Huvudled", grupp:"Väjningspliktsmärke",
        betyder:"Vägen är huvudled. Trafik från anslutande vägar har väjningsplikt mot dig.",
        tank:"Du har företräde, men räkna med att någon kan missa att väja." },
  B5: { namn:"Huvudled upphör", grupp:"Väjningspliktsmärke",
        betyder:"Huvudleden tar slut.",
        tank:"Räkna med väjningsplikt eller högerregeln i nästa korsning." },
  C1: { namn:"Förbud mot infart med fordon", grupp:"Förbudsmärke",
        betyder:"Du får inte köra in här. Står ofta där en enkelriktad gata slutar.",
        tank:"Välj en annan väg." },
  C7: { namn:"Förbud mot tung lastbil", grupp:"Förbudsmärke",
        betyder:"Tunga lastbilar får inte köra här.", tank:"Gäller inte personbil." },
  C17:{ namn:"Begränsad fordonshöjd", grupp:"Förbudsmärke",
        betyder:"Fordon som är högre än angivet får inte köra här.", tank:"Tänk på det med takbox eller släp." },
  C20:{ namn:"Begränsad bruttovikt på fordon", grupp:"Förbudsmärke",
        betyder:"Fordon som väger mer än angivet får inte köra här.", tank:"Gäller sällan en vanlig personbil." },
  C25:{ namn:"Förbud mot sväng i korsning", grupp:"Förbudsmärke",
        betyder:"Du får inte svänga åt det håll pilen visar i nästa korsning.",
        tank:"Välj ett annat håll i korsningen." },
  C26:{ namn:"Förbud mot U-sväng", grupp:"Förbudsmärke",
        betyder:"Du får inte göra U-sväng.", tank:"Vänd på annat sätt längre fram." },
  C27:{ namn:"Förbud mot omkörning", grupp:"Förbudsmärke",
        betyder:"Du får inte köra om motordrivna fordon med fler än två hjul.",
        tank:"Ligg kvar bakom tills förbudet upphör." },
  C31:{ namn:"Hastighetsbegränsning", grupp:"Förbudsmärke",
        betyder:"Högsta tillåtna hastighet från märket.",
        tank:"Gränsen gäller tills ett nytt hastighetsmärke kommer." },
  C35:{ namn:"Förbud att parkera fordon", grupp:"Förbudsmärke",
        betyder:"Du får inte parkera här, men du får stanna en kort stund för att släppa av eller lasta.",
        tank:"Leta parkering på annat ställe." },
  C39:{ namn:"Förbud mot att stanna och parkera fordon", grupp:"Förbudsmärke",
        betyder:"Du får varken stanna eller parkera här.", tank:"Stanna inte ens kort." },
  D1: { namn:"Påbjuden körriktning", grupp:"Påbudsmärke",
        betyder:"Du måste köra åt det håll pilen visar.", tank:"Välj det håll pilen visar i korsningen." },
  D2: { namn:"Påbjuden körbana", grupp:"Påbudsmärke",
        betyder:"Du ska köra på den sida om märket som pilen visar.",
        tank:"Håll dig på pilens sida — ofta vid en refug." },
  D3: { namn:"Cirkulationsplats", grupp:"Påbudsmärke",
        betyder:"Cirkulationsplats. Trafiken kör moturs runt mitten.",
        tank:"Vid infarten finns oftast väjningsplikt — släpp fram dem som redan kör runt. Blinka höger innan du kör ut." },
  D4: { namn:"Påbjuden cykelbana", grupp:"Påbudsmärke",
        betyder:"Banan är till för cyklister.", tank:"Bilar får inte köra här. Se upp för cyklister där banan korsar." },
  D5: { namn:"Påbjuden gångbana", grupp:"Påbudsmärke",
        betyder:"Banan är till för gående.", tank:"Bilar får inte köra här." },
  D6: { namn:"Påbjuden gång- och cykelbana", grupp:"Påbudsmärke",
        betyder:"Gående och cyklister delar banan.", tank:"Bilar får inte köra här. Se upp där banan korsar gatan." },
  D7: { namn:"Påbjudna gång- och cykelbanor", grupp:"Påbudsmärke",
        betyder:"Gående och cyklister har var sin del av banan.", tank:"Bilar får inte köra här." },
  D10:{ namn:"Påbjudet körfält eller körbana för fordon i linjetrafik m.fl.", grupp:"Påbudsmärke",
        betyder:"Körfältet är till för bussar (och fordon som anges på tilläggstavla).",
        tank:"Kör inte i bussfilen med bil." },
  D11:{ namn:"Slut på påbjuden bana, körfält, väg eller led", grupp:"Påbudsmärke",
        betyder:"Det särskilda körfältet eller banan tar slut.", tank:"Se upp för fordon som byter körfält." },
  E1: { namn:"Motorväg", grupp:"Anvisningsmärke",
        betyder:"Motorvägen börjar.", tank:"Du får inte stanna eller vända. Fordon som inte kan köra minst 40 km/h får inte köras här." },
  E2: { namn:"Motorväg upphör", grupp:"Anvisningsmärke",
        betyder:"Motorvägen tar slut.", tank:"Räkna med lägre hastighet och korsningar." },
  E13:{ namn:"Rekommenderad högsta hastighet", grupp:"Anvisningsmärke",
        betyder:"Rekommenderad fart, till exempel i en kurva.", tank:"Det är ett råd, men ofta en klok fart." },
  E16:{ namn:"Enkelriktad trafik", grupp:"Anvisningsmärke",
        betyder:"Trafik får bara köras i pilens riktning.",
        tank:"Lägg dig till höger. Vid sväng till vänster får du lägga dig vid vänsterkanten." },
  E17:{ namn:"Återvändsväg", grupp:"Anvisningsmärke",
        betyder:"Vägen går inte att köra igenom.", tank:"Du måste vända och köra samma väg tillbaka." },
  E19:{ namn:"Parkering", grupp:"Anvisningsmärke",
        betyder:"Här är det tillåtet att parkera.", tank:"Läs tilläggstavlor om tider och avgift." },
  E22:{ namn:"Busshållplats", grupp:"Anvisningsmärke",
        betyder:"Här stannar bussen.",
        tank:"Du får inte stanna eller parkera nära hållplatsen. Släpp fram bussen när den blinkar ut från hållplatsen." },
  SIGNAL:{ namn:"Trafiksignal", grupp:"Trafiksignal",
        betyder:"Korsningen styrs av trafikljus.",
        tank:"Följ ljuset. Svänger du vänster vid grönt ska du släppa fram mötande trafik." }
};

/* Appens egna skylttyper (härledda ur vägnätet och OSM) → kod */
const TYP_TILL_KOD = { give_way:"B1", stop:"B2", crossing:"B3", rondell:"D3",
  infart_forbjuden:"C1", enkelriktat:"E16", fart:"C31", traffic_signals:"SIGNAL" };

/* Var skylten kommer ifrån. Viktigt för den som lär sig: en härledd
   skylt är en gissning utifrån vägnätet, inte ett märke som setts. */
const KALLOR = {
  mapillary:"Sett i gatubild (Mapillary)",
  osm:"Kartlagd i OpenStreetMap",
  harledd:"Härledd ur vägnätet — kan saknas i verkligheten"
};

/* Mapillary-värden har formen kategori--namn--grupp, t.ex.
   regulatory--maximum-speed-limit-30--g1. Returnerar {kod, tal, riktning}
   eller null för märken appen inte visar. */
function mapillaryTillKod(v){
  if(typeof v !== "string") return null;
  const del = v.split("--"), kat = del[0], n = del[1] || "";
  if(n === "yield") return { kod:"B1" };
  if(n === "stop") return { kod:"B2" };
  if(n === "pedestrians-crossing") return { kod: kat === "warning" ? "A13" : "B3" };
  if(n === "priority-road") return { kod:"B4" };
  if(n === "end-of-priority-road") return { kod:"B5" };
  if(n === "no-entry") return { kod:"C1" };
  if(n.startsWith("maximum-speed-limit-")){
    const tal = parseInt(n.slice(20), 10);
    return tal > 0 ? { kod:"C31", tal } : null;
  }
  if(n === "roundabout") return { kod:"D3" };
  if(n.startsWith("one-way")) return { kod:"E16" };
  if(n.startsWith("dead-end")) return { kod:"E17" };
  if(n === "bus-stop") return { kod:"E22" };
  if(n === "parking" && kat === "information") return { kod:"E19" };
  if(n === "no-parking") return { kod:"C35" };
  if(n === "no-stopping" || n === "no-parking-or-no-stopping") return { kod:"C39" };
  if(n === "no-left-turn" || n === "no-turn-left") return { kod:"C25", riktning:-1 };
  if(n === "no-right-turn" || n === "no-turn-right") return { kod:"C25", riktning:1 };
  if(n === "no-u-turn") return { kod:"C26" };
  if(n === "no-overtaking") return { kod:"C27" };
  if((n === "road-bump" || n === "speed-bump") && kat === "warning") return { kod:"A9" };
  if(n === "roadworks" && kat === "warning") return { kod:"A20" };
  if(n === "other-danger") return { kod:"A40" };
  if(n.startsWith("road-narrows") && kat === "warning") return { kod:"A5" };
  if(n === "turn-left" || n === "turn-right" || n.startsWith("turn-left-ahead") ||
     n.startsWith("turn-right-ahead") || n === "go-straight")
    return { kod:"D1", riktning: n.includes("left") ? -1 : n.includes("right") ? 1 : 0 };
  if(n === "bicycles-only") return { kod:"D4" };
  if(n === "pedestrians-only") return { kod:"D5" };
  if(n === "shared-path-pedestrians-and-bicycles" || n === "shared-path-bicycles-and-pedestrians") return { kod:"D6" };
  if(n.startsWith("dual-path-")) return { kod:"D7" };
  if(n === "buses-only") return { kod:"D10" };
  if(n === "end-of-buses-only") return { kod:"D11" };
  if(n === "pass-on-either-side") return { kod:"D2", riktning:0 };
  if(n === "motorway" && kat === "information") return { kod:"E1" };
  if(n === "end-of-motorway") return { kod:"E2" };
  if(n === "advisory-maximum-speed-limit") return { kod:"E13" };
  if(n === "no-heavy-goods-vehicles") return { kod:"C7" };
  if(n === "height-limit") return { kod:"C17" };
  if(n === "weight-limit") return { kod:"C20" };
  if(n === "keep-right" || n === "keep-left") return { kod:"D2", riktning: n === "keep-left" ? -1 : 1 };
  if(kat === "warning") return { kod:"A" };
  return null;
}

/* OSM:s traffic_sign-tagg, t.ex. "SE:C31[30]" eller "SE:B1;SE:T2" */
function osmTillKod(v){
  if(typeof v !== "string") return null;
  const m = /SE:([A-E]\d+)(?:\[(\d+)\])?/.exec(v);
  if(!m || !KATALOG[m[1]]) return null;
  return m[2] ? { kod:m[1], tal:+m[2] } : { kod:m[1] };
}

function skyltNamn(kod, tal){
  const k = KATALOG[kod];
  if(!k) return kod;
  return kod === "C31" && tal ? `${k.namn} ${tal} km/h` : k.namn;
}

/* ═══ Ritning ═══ */
const SK = { rod:"#c8102e", gul:"#ffd94a", bla:"#0b5aa2", vit:"#ffffff", svart:"#111111" };

function triangel(g, upp, kant, fyll){
  g.fillStyle = kant; g.beginPath();
  if(upp){ g.moveTo(64,8); g.lineTo(122,112); g.lineTo(6,112); }
  else   { g.moveTo(6,16); g.lineTo(122,16); g.lineTo(64,120); }
  g.closePath(); g.fill();
  g.fillStyle = fyll; g.beginPath();
  if(upp){ g.moveTo(64,30); g.lineTo(104,100); g.lineTo(24,100); }
  else   { g.moveTo(26,30); g.lineTo(102,30); g.lineTo(64,98); }
  g.closePath(); g.fill();
}
function rund(g, kant, fyll, inre){
  g.fillStyle = kant; g.beginPath(); g.arc(64,64,60,0,7); g.fill();
  if(fyll){ g.fillStyle = fyll; g.beginPath(); g.arc(64,64,inre || 46,0,7); g.fill(); }
}
function snedstreck(g, fran, till){
  g.strokeStyle = SK.rod; g.lineWidth = 11; g.beginPath();
  g.moveTo(fran[0], fran[1]); g.lineTo(till[0], till[1]); g.stroke();
}
function pil(g, x1, y1, x2, y2, bredd, farg){
  const dx = x2-x1, dy = y2-y1, l = Math.hypot(dx, dy) || 1, ux = dx/l, uy = dy/l;
  g.strokeStyle = farg; g.lineWidth = bredd; g.beginPath();
  g.moveTo(x1, y1); g.lineTo(x2 - ux*bredd, y2 - uy*bredd); g.stroke();
  g.fillStyle = farg; g.beginPath(); g.moveTo(x2, y2);
  g.lineTo(x2 - ux*bredd*2.2 - uy*bredd*1.6, y2 - uy*bredd*2.2 + ux*bredd*1.6);
  g.lineTo(x2 - ux*bredd*2.2 + uy*bredd*1.6, y2 - uy*bredd*2.2 - ux*bredd*1.6);
  g.closePath(); g.fill();
}
function text(g, t, storlek, farg, y){
  g.fillStyle = farg; g.font = `bold ${storlek}px sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, 64, y || 66);
}
function fotgangare(g, farg){
  g.fillStyle = farg; g.strokeStyle = farg; g.lineWidth = 6;
  g.beginPath(); g.arc(64, 44, 7, 0, 7); g.fill();
  g.beginPath(); g.moveTo(64, 52); g.lineTo(62, 74);
  g.moveTo(62, 74); g.lineTo(52, 92); g.moveTo(62, 74); g.lineTo(74, 90);
  g.moveTo(52, 62); g.lineTo(76, 62); g.stroke();
}

function skyltCanvas(kod, tal, riktning){
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.clearRect(0,0,128,128);
  switch(kod){
    case "A13": triangel(g, true, SK.rod, SK.gul); fotgangare(g, SK.svart); break;
    case "A9":
      triangel(g, true, SK.rod, SK.gul);
      g.fillStyle = SK.svart; g.beginPath(); g.arc(64, 92, 18, Math.PI, 0); g.fill();
      g.fillRect(30, 90, 68, 5); break;
    case "A":  triangel(g, true, SK.rod, SK.gul); text(g, "!", 54, SK.svart, 76); break;
    case "A5":
      triangel(g, true, SK.rod, SK.gul);
      g.fillStyle = SK.svart; g.fillRect(48, 50, 8, 46); g.fillRect(72, 50, 8, 46); break;
    case "A20":
      triangel(g, true, SK.rod, SK.gul); fotgangare(g, SK.svart);
      g.fillStyle = SK.svart; g.fillRect(70, 84, 22, 8); break;
    case "A40": triangel(g, true, SK.rod, SK.gul); text(g, "!", 54, SK.svart, 76); break;
    case "B1": triangel(g, false, SK.rod, SK.gul); break;
    case "B2":
      g.fillStyle = SK.rod; g.beginPath();
      for(let i = 0; i < 8; i++){
        const a = Math.PI/8 + i*Math.PI/4, x = 64 + 58*Math.cos(a), y = 64 + 58*Math.sin(a);
        i ? g.lineTo(x,y) : g.moveTo(x,y);
      }
      g.closePath(); g.fill(); text(g, "STOPP", 34, SK.vit); break;
    case "B3":
      g.fillStyle = SK.bla; g.fillRect(10,10,108,108);
      g.fillStyle = SK.vit; g.beginPath(); g.moveTo(64,20); g.lineTo(110,104); g.lineTo(18,104);
      g.closePath(); g.fill(); fotgangare(g, SK.svart);
      for(let i = 0; i < 4; i++){ g.fillStyle = SK.svart; g.fillRect(36 + i*15, 96, 9, 4); }
      break;
    case "B4": case "B5":
      g.fillStyle = SK.vit; g.beginPath(); g.moveTo(64,4); g.lineTo(124,64); g.lineTo(64,124);
      g.lineTo(4,64); g.closePath(); g.fill();
      g.fillStyle = SK.gul; g.beginPath(); g.moveTo(64,20); g.lineTo(108,64); g.lineTo(64,108);
      g.lineTo(20,64); g.closePath(); g.fill();
      if(kod === "B5"){ g.strokeStyle = SK.svart; g.lineWidth = 10; g.beginPath();
        g.moveTo(34,94); g.lineTo(94,34); g.stroke(); }
      break;
    case "C1": rund(g, SK.rod); g.fillStyle = SK.vit; g.fillRect(22, 54, 84, 20); break;
    case "C7":
      rund(g, SK.rod, SK.vit); g.fillStyle = SK.svart; g.fillRect(32, 52, 46, 26); g.fillRect(80, 60, 16, 18);
      break;
    case "C17": rund(g, SK.rod, SK.vit); pil(g, 64, 60, 64, 26, 7, SK.svart); pil(g, 64, 68, 64, 102, 7, SK.svart); break;
    case "C20": rund(g, SK.rod, SK.vit); text(g, "t", 46, SK.svart, 68); break;
    case "C25":
      rund(g, SK.rod, SK.vit);
      if((riktning || -1) < 0) pil(g, 74, 92, 74, 54, 9, SK.svart), pil(g, 74, 52, 40, 52, 9, SK.svart);
      else pil(g, 54, 92, 54, 54, 9, SK.svart), pil(g, 54, 52, 88, 52, 9, SK.svart);
      snedstreck(g, [34,34], [94,94]); break;
    case "C26":
      rund(g, SK.rod, SK.vit);
      g.strokeStyle = SK.svart; g.lineWidth = 9; g.beginPath();
      g.moveTo(76, 92); g.lineTo(76, 58); g.arc(62, 58, 14, 0, Math.PI, true); g.stroke();
      pil(g, 48, 58, 48, 86, 9, SK.svart); snedstreck(g, [34,34], [94,94]); break;
    case "C27":
      rund(g, SK.rod, SK.vit);
      g.fillStyle = SK.rod; g.fillRect(34, 50, 24, 34);
      g.fillStyle = SK.svart; g.fillRect(70, 50, 24, 34); break;
    case "C31": rund(g, SK.rod, SK.vit); text(g, String(tal || ""), tal >= 100 ? 44 : 54, SK.svart, 68); break;
    case "C35": rund(g, SK.rod, SK.bla); snedstreck(g, [34,34], [94,94]); break;
    case "C39": rund(g, SK.rod, SK.bla); snedstreck(g, [34,34], [94,94]); snedstreck(g, [94,34], [34,94]); break;
    case "D1":
      rund(g, SK.bla);
      if(riktning < 0) pil(g, 80, 96, 80, 60, 11, SK.vit), pil(g, 80, 60, 38, 60, 11, SK.vit);
      else if(riktning > 0) pil(g, 48, 96, 48, 60, 11, SK.vit), pil(g, 48, 60, 90, 60, 11, SK.vit);
      else pil(g, 64, 100, 64, 28, 11, SK.vit);
      break;
    case "D4": case "D5": case "D6": case "D7":
      rund(g, SK.bla);
      if(kod === "D4"){
        g.strokeStyle = SK.vit; g.lineWidth = 6;
        g.beginPath(); g.arc(42, 78, 14, 0, 7); g.stroke();
        g.beginPath(); g.arc(86, 78, 14, 0, 7); g.stroke();
        g.beginPath(); g.moveTo(42, 78); g.lineTo(60, 52); g.lineTo(86, 78); g.moveTo(60, 52); g.lineTo(78, 52); g.stroke();
      }
      if(kod === "D5") fotgangare(g, SK.vit);
      if(kod === "D6" || kod === "D7"){
        g.fillStyle = SK.vit; g.beginPath(); g.arc(64, 64, 4, 0, 7); g.fill();
        if(kod === "D7") g.fillRect(61, 18, 6, 92); else g.fillRect(24, 61, 80, 6);
        text(g, "G", 28, SK.vit, kod === "D7" ? 64 : 42); text(g, "C", 28, SK.vit, kod === "D7" ? 64 : 90);
      }
      break;
    case "D10": case "D11":
      g.fillStyle = SK.bla; g.fillRect(10,10,108,108); text(g, "BUSS", 30, SK.vit, 64);
      if(kod === "D11"){ g.strokeStyle = SK.rod; g.lineWidth = 9; g.beginPath(); g.moveTo(20,108); g.lineTo(108,20); g.stroke(); }
      break;
    case "E1": case "E2":
      g.fillStyle = "#0b7a3e"; g.fillRect(10,10,108,108);
      g.fillStyle = SK.vit; g.fillRect(40, 40, 10, 66); g.fillRect(78, 40, 10, 66); g.fillRect(30, 34, 68, 10);
      if(kod === "E2"){ g.strokeStyle = SK.rod; g.lineWidth = 9; g.beginPath(); g.moveTo(20,108); g.lineTo(108,20); g.stroke(); }
      break;
    case "E13": g.fillStyle = SK.bla; g.fillRect(10,10,108,108); text(g, String(tal || "?"), 50, SK.vit, 66); break;
    case "D2":
      rund(g, SK.bla);
      if((riktning || 1) > 0) pil(g, 40, 40, 88, 88, 11, SK.vit); else pil(g, 88, 40, 40, 88, 11, SK.vit);
      break;
    case "D3":
      rund(g, SK.bla);
      for(let i = 0; i < 3; i++){
        const a = i*Math.PI*2/3 - Math.PI/2, b = a - 1.5;
        pil(g, 64 + Math.cos(a)*32, 64 + Math.sin(a)*32, 64 + Math.cos(b)*32, 64 + Math.sin(b)*32, 8, SK.vit);
      }
      break;
    case "E16":
      g.fillStyle = SK.bla; g.fillRect(8, 34, 112, 60); pil(g, 22, 64, 108, 64, 12, SK.vit); break;
    case "E17":
      g.fillStyle = SK.bla; g.fillRect(10,10,108,108);
      g.fillStyle = SK.vit; g.fillRect(56, 44, 16, 64);
      g.fillStyle = SK.rod; g.fillRect(32, 28, 64, 16); break;
    case "E19": g.fillStyle = SK.bla; g.fillRect(10,10,108,108); text(g, "P", 84, SK.vit, 70); break;
    case "E22":
      g.fillStyle = SK.bla; g.fillRect(10,10,108,108);
      g.fillStyle = SK.vit; g.fillRect(28, 38, 72, 40);
      g.fillStyle = SK.bla; for(let i = 0; i < 4; i++) g.fillRect(33 + i*16, 44, 11, 12);
      g.fillStyle = SK.vit; g.beginPath(); g.arc(42, 84, 7, 0, 7); g.arc(86, 84, 7, 0, 7); g.fill();
      break;
    default:   // SIGNAL och okänt: trafikljus
      g.fillStyle = "#2a2a2a"; g.fillRect(44,8,40,112);
      [["#c8102e",30],["#ffc300",62],["#2f8f5b",94]].forEach(([f,y]) => {
        g.fillStyle = f; g.beginPath(); g.arc(64,y,13,0,7); g.fill();
      });
  }
  return c;
}

/* ═══ Sedda skyltar sparas per område ═══ */
function seddaNyckel(){ return "korkort-sedda-" + (valtOmrade ? valtOmrade.namn : "?"); }
function lasSedda(){
  try{ return new Set(JSON.parse(localStorage.getItem(seddaNyckel()) || "[]")); }
  catch(e){ return new Set(); }
}
function sparaSedda(){
  try{ localStorage.setItem(seddaNyckel(), JSON.stringify([...seddaSkyltar])); }catch(e){}
}
function markeraSedd(s){
  if(!s.id || seddaSkyltar.has(s.id)) return false;
  seddaSkyltar.add(s.id);
  sparaSedda();
  return true;
}

/* Sammanställning för boken: per kod, hur många finns och hur många har setts */
function skyltSammanstallning(){
  const per = {};
  for(const s of skyltlista){
    if(!s.kod) continue;
    const k = per[s.kod] || (per[s.kod] = { kod:s.kod, totalt:0, sedda:0, verkliga:0, tal:new Set() });
    k.totalt++;
    if(seddaSkyltar.has(s.id)) k.sedda++;
    if(s.kalla !== "harledd") k.verkliga++;
    if(s.tal) k.tal.add(s.tal);
  }
  return Object.values(per).sort((a, b) => a.kod.localeCompare(b.kod, "sv", { numeric:true }));
}

function oppnaSkyltbok(){
  const lista = skyltSammanstallning();
  const totalt = lista.reduce((m, k) => m + k.totalt, 0);
  const sedda = lista.reduce((m, k) => m + k.sedda, 0);
  $("bok-rubrik").textContent = `${valtOmrade.namn} · du har sett ${sedda} av ${totalt} vägmärken`;
  $("bok-lista").innerHTML = lista.map(k => {
    const info = KATALOG[k.kod] || { namn:k.kod, betyder:"", tank:"" };
    const bild = skyltCanvas(k.kod, [...k.tal][0], 1);
    let src = "";
    try{ src = bild.toDataURL ? bild.toDataURL() : ""; }catch(e){}
    const tal = k.kod === "C31" && k.tal.size
      ? " (" + [...k.tal].sort((a,b)=>a-b).join(", ") + " km/h)" : "";
    const andel = k.totalt ? Math.round(k.sedda / k.totalt * 100) : 0;
    const gissade = k.verkliga < k.totalt ? " · " + (k.totalt - k.verkliga) + " härledda" : "";
    const rubrik = (k.kod === "SIGNAL" ? "" : k.kod + " ") + info.namn + tal;
    return '<div class="bokrad"><img alt="" src="' + src + '"><div>' +
      "<b>" + rubrik + "</b><span>" + info.betyder + "</span>" +
      "<em>Tänk på: " + info.tank + "</em>" +
      "<small>Sett " + k.sedda + " av " + k.totalt + gissade + "</small>" +
      '<i style="width:' + andel + '%"></i></div></div>';
  }).join("") || "<p>Inga vägmärken i det här området än.</p>";
  $("skyltbok").dataset.pa = "true";
}
