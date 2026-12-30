
"use strict";

/* ═══════════════════════════════════════════════════════════
   OMRÅDEN — mittpunkter i Söderort. halv = halva sidan i meter.
   ═══════════════════════════════════════════════════════════ */
const OMRADEN = [
  { namn:"Farsta + Hökarängen", lat:59.2500, lng:18.0875, halv:1500 },
  { namn:"Farsta",      lat:59.2440, lng:18.0930, halv:1100 },
  { namn:"Hökarängen",  lat:59.2565, lng:18.0820, halv:1000 },
  { namn:"Gubbängen",   lat:59.2670, lng:18.0800, halv:1000 },
  { namn:"Sköndal",     lat:59.2530, lng:18.1160, halv:1000 },
  { namn:"Högdalen",    lat:59.2635, lng:18.0435, halv:1000 },
  { namn:"Bandhagen",   lat:59.2690, lng:18.0490, halv:1000 },
  { namn:"Skarpnäck",   lat:59.2665, lng:18.1330, halv:1000 },
  { namn:"Enskede",     lat:59.2880, lng:18.0700, halv:1000 },
  { namn:"Årsta",       lat:59.2985, lng:18.0455, halv:1000 }
];

/* Vägtyper: bredd i meter och standardhastighet när maxspeed saknas.
   Inom tättbebyggt område är grundregeln 50 km/h (3 kap. 17 §), så
   bara vägar som normalt ligger utanför har högre standard. */
const VAGTYP = {
  motorway:{b:14,f:110}, trunk:{b:13,f:90}, primary:{b:11,f:70},
  secondary:{b:9.5,f:50}, tertiary:{b:8,f:50}, unclassified:{b:6.5,f:50},
  residential:{b:6.5,f:30}, living_street:{b:5,f:7}, service:{b:4,f:30},
  pedestrian:{b:5,f:7},
  motorway_link:{b:7,f:70}, trunk_link:{b:7,f:60}, primary_link:{b:6.5,f:50},
  secondary_link:{b:6.5,f:50}, tertiary_link:{b:6,f:40}
};

/* Servrar i tur och ordning. OSM:s egen wiki varnar för att huvudinstansen
   (overpass-api.de) är överbelastad och ber användare välja alternativ, så den
   ligger sist. De tre första välkomnar uttryckligen användning utan nyckel. */
const SERVRAR = [
  { namn:"private.coffee", url:"https://overpass.private.coffee/api/interpreter" },
  { namn:"dresel (Europa)", url:"https://ovp.dresel.systems/api/interpreter" },
  { namn:"VK Maps",         url:"https://maps.mail.ru/osm/tools/overpass/api/interpreter" },
  { namn:"overpass-api.de", url:"https://overpass-api.de/api/interpreter" }
];
const VADERSTRECK = ["N","NO","O","SO","S","SV","V","NV"];
const $ = id => document.getElementById(id);

let valtOmrade = OMRADEN[0];
let scen, kamera, renderare, bil, klocka;
let vagsegment = [], rutnat = new Map(), RUTA = 60, korsningar = [];
let skyltlista = [];
let origo = null;
let korning = { x:0, z:0, kurs:0, fart:0, ratt:0 };
let bromsSlappt = true;      // back kräver att bromsen släppts vid stillastående
let tangent = {}, pekreglage = { gas:false, broms:false, vanster:false, hoger:false };
let aktuellGrans = 50, aktuellGata = "—", utanforVag = false;

/* Vägnätet som graf, och trafiken som kör den */
let grafNoder = new Map(), grafLista = [], trafik = [];
/* Trafiken är avslagen tills grunden sitter. Koden finns kvar och slås
   på med kryssrutan på startskärmen. */
let TRAFIKANTAL = 0;
const TRAFIK_NAR_PA = 22;

/* Bedömning */
let anmarkningar = [], senasteAnmarkning = {}, anmTimer = null;
let tidFortkorning = 0, tidFelSida = 0, tidMotEnkel = 0, forraSegStor = null;
let husrutnat = new Map(), signaler = [];
let korstrackaM = 0;
let statistik = {};
let statistikSkyltar = {}, korsningspunkter_cache = [];
let mapillarySkyltar = [], seddaSkyltar = new Set();

/* Tecken */
let blinkers = 0, blinkersVidSvang = false, kurshistorik = [];

/* Frågor i världen */
let aktivFraga = null, besvarade = {}, fragepunkter = [];

function logg(t){ $("logg").textContent = t; }
function framdrift(p){ $("framdrift").style.width = (p*100) + "%"; }

