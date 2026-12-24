/* Mostrometro sul telefono.
   - a ogni partita ognuno parte da una mostruosita' a caso tra 0 e 40%
   - con le carte prendi punti; i punti restano "in attesa" finche' non ti misuri di nuovo (massimo 100%)
   - per misurarti tieni premuto il naso: il mercurio sale piano; se lasci il dito si ferma e torna giu'
   - ogni carta vale una volta per serata; Mostro Supremo: 5 a testa con gli Artigli, altrimenti 2 a chi gioca */
"use strict";
const $ = s => document.querySelector(s);
const CHIAVE = "mostrometro_telefono_v1";
const MAX_FAM = 12, PUNTI_DA_SOLO = 2, PARTENZA_MAX = 40;
// una frase ogni 10%: titolo (in giallo) e spiegazione (sotto); la voce le dice tutte e due
const FRASI = [
  ["Buuuu!", "Una vergogna per noi mostri."],                                                   // 0-9
  ["Mostrino da divano", "Puoi migliorare."],                                                  // 10-19
  ["Mostro apprendista!", "Se ti impegni potrai diventare sempre più mostro."],                 // 20-29
  ["Mostro studioso", "Si vede che ti applichi nello studio della mostritudine."],              // 30-39
  ["Mostro diplomato", "Hai passato l'esame di mostritudine: adesso si comincia a fare sul serio."], // 40-49
  ["Mostro serio", "Da qui in avanti non si scherza."],                                        // 50-59
  ["Mostro super serio", "La tua mostruosità fa impallidire chi è nelle immediate vicinanze."], // 60-69
  ["Mostro GIGANTE", "Quando entri in una stanza, i mobili si spostano da soli."],              // 70-79
  ["Mostro leggendario", "Nei paesi vicini raccontano le tue mostruosità ai bambini prima di dormire."], // 80-89
  ["SUPER MOSTRO!", "I mostri delle favole vengono da te a prendere lezioni."],                                    // 90-99
  ["RE DEI MOSTRI!", "Cento per cento di mostruosità: inchinatevi tutti!"],                    // 100
];
const livello = v => Math.max(0, Math.min(10, Math.floor(v / 10)));
const pulisci = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7e]/g, "")
  .replace(/[:;"\\<>&'%]/g, "").trim().slice(0, 14);
const telefono = window.Telefono || { vibra() {}, schermoAcceso() {} };

// ------------------------------------------------------------------ dati salvati
let S = { fam: [], chi: "", carte: {} };
try { const j = JSON.parse(localStorage.getItem(CHIAVE) || "null"); if (j && Array.isArray(j.fam)) S = Object.assign(S, j); } catch (e) {}
const salva = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(S)); } catch (e) {} };
const partenza = () => Math.floor(Math.random() * (PARTENZA_MAX + 1));        // 0..40, a sorte
// versione 2 delle regole: si riparte tutti da 0-40%, senza i punti delle prove di prima (urlo, carte vecchie)
if (S.ver !== 2) { S.fam.forEach(f => { f.b = partenza(); f.bonus = 0; f.v = -1; }); S.carte = {}; S.ver = 2; }
S.fam.forEach(f => { if (typeof f.b !== "number" || f.b > PARTENZA_MAX) { f.b = partenza(); f.v = -1; } });
salva();

const trova = n => S.fam.find(f => f.n.toLowerCase() === (n || "").toLowerCase());
// nome segreto: chi si chiama cosi' arriva sempre al 100% (scherzo di famiglia, non dirlo a nessuno!)
const SEGRETI = ["alessandro"];
const segreto = n => SEGRETI.includes((n || "").trim().toLowerCase());
const attuale = f => segreto(f.n) ? 100 : Math.min(100, f.b + f.bonus);
const inAttesa = f => (f.v >= 0 && attuale(f) > f.v) ? attuale(f) - f.v : 0;
const carteDi = n => Object.values(S.carte).filter(x => x.toLowerCase() === n.toLowerCase()).length;
function daiPunti(f, p) { f.bonus = Math.max(0, Math.min(100, f.bonus + p)); }
const attendi = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));

// ------------------------------------------------------------------ voce (quella del telefono) e suoni
function parla(testo) {
  if (window.Telefono && Telefono.parla) { Telefono.parla(testo); return; }
  try {                                                  // nel browser: la voce del browser
    const u = new SpeechSynthesisUtterance(testo); u.lang = "it-IT"; u.pitch = 1.15; u.rate = 1.02;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (e) {}
}
let ac = null;
function audio() { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); return ac; }
// suono che sale mentre tieni premuto: due onde un po' stonate + un tremolio "a bolle"
let tono = null;
function tonoParte() {
  const c = audio(), g = c.createGain(); g.gain.value = 0; g.connect(c.destination);
  const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = "triangle"; o2.type = "sine";
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 9; lg.gain.value = 25; lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
  o1.connect(g); o2.connect(g); [o1, o2, lfo].forEach(o => o.start());
  g.gain.setTargetAtTime(0.12, c.currentTime, 0.05);
  tono = { c, g, o1, o2, lfo };
}
function tonoA(v) {                                      // v 0..100 -> da 180 a 900 Hz
  if (!tono) return; const f = 180 + v * 7.2, t = tono.c.currentTime;
  tono.o1.frequency.setTargetAtTime(f, t, 0.04); tono.o2.frequency.setTargetAtTime(f * 1.505, t, 0.04);
  tono.lfo.frequency.setTargetAtTime(7 + v / 8, t, 0.1);
}
function tonoFine(cade) {
  if (!tono) return; const { c, g, o1, o2, lfo } = tono, t = c.currentTime; tono = null;
  if (cade) { o1.frequency.setTargetAtTime(90, t, 0.15); o2.frequency.setTargetAtTime(120, t, 0.15); }
  g.gain.setTargetAtTime(0, t + (cade ? 0.25 : 0), 0.08);
  setTimeout(() => [o1, o2, lfo].forEach(o => { try { o.stop(); } catch (e) {} }), 1200);
}
function festa() {                                       // accordo allegro quando arrivi in cima
  const c = audio(), t = c.currentTime;
  [523, 659, 784, 1047].forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = "triangle"; o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * 0.08); g.gain.linearRampToValueAtTime(0.16, t + i * 0.08 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.6);
    o.connect(g); g.connect(c.destination); o.start(t + i * 0.08); o.stop(t + i * 0.08 + 0.65);
  });
}
function bip() {
  const c = audio(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.value = 880;
  g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.2);
}

// ------------------------------------------------------------------ il disegno: tacche, mercurio, occhi, sopracciglia
(function tacche() {
  const g = $("#tacche"); let h = "";
  for (let i = 0; i <= 10; i++) {
    const y = -(47.8 + i * 8.44), len = i % 5 === 0 ? 6 : 3.5;
    for (const s of [-1, 1]) { const x = s * (11.45 + 2.3 + len / 2); h += `<rect x="${x - len / 2}" y="${y - .5}" width="${len}" height="1" rx=".4"/>`; }
  }
  g.innerHTML = h;
})();

const COLORI = [[82, 224, 138], [255, 216, 74], [255, 147, 64], [255, 61, 90]];
function colore(v) {
  const t = Math.max(0, Math.min(1, v / 100)) * 3, i = Math.min(2, Math.floor(t)), f = t - i;
  const a = COLORI[i], b = COLORI[i + 1];
  return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * f)).join(",")})`;
}
function mercurio(v, testo) {                           // v 0..100
  const h = 63 * Math.max(0, Math.min(100, v)) / 100;
  const m = $("#mercurio"); m.setAttribute("y", -55 - h); m.setAttribute("height", h + 0.01);
  $("#bulbo").setAttribute("fill", colore(v));
  $("#schermo-pct").textContent = testo !== undefined ? testo : Math.round(v) + "%";
}
function sopracciglia(v) {                              // da tranquillo (0) ad arrabbiato (100)
  const a = -8 + 30 * Math.max(0, Math.min(100, v)) / 100;
  $("#ciglio-sx").setAttribute("transform", `rotate(${a} -22 -164.5)`);
  $("#ciglio-dx").setAttribute("transform", `rotate(${-a} 22 -164.5)`);
}

// Occhioni "googly": la pupilla rotola dentro l'occhio, cade verso il basso (anche inclinando il telefono),
// rimbalza sul bordo, ogni tanto scatta da sola qua e la', e guarda il dito quando tocchi lo schermo.
const occhi = [
  { el: $("#pupilla-sx"), x: 0, y: 3, vx: 0, vy: 0 },
  { el: $("#pupilla-dx"), x: 0, y: 3, vx: 0, vy: 0 },
];
const RAGGIO = 12 - 6.4 - 0.7;
let gravita = { x: 0, y: 1 }, guarda = null, agitato = 0, ultimoT = 0, prossimoScatto = 0;
window.addEventListener("devicemotion", e => {
  const g = e.accelerationIncludingGravity; if (!g || g.x === null) return;
  gravita = { x: -g.x / 9.8, y: g.y / 9.8 };
  const a = e.acceleration; if (a && a.x !== null && Math.hypot(a.x, a.y, a.z) > 6) agitato = 1;   // scossone
});
function passoOcchi(t) {
  const dt = Math.min(0.05, (t - ultimoT) / 1000 || 0.016); ultimoT = t;
  if (t > prossimoScatto) {                             // scatto casuale: "vanno qua e la'"
    prossimoScatto = t + 900 + Math.random() * 2600;
    const a = Math.random() * Math.PI * 2, f = 40 + Math.random() * 60;
    occhi.forEach((o, i) => { o.vx += Math.cos(a + i * 0.6) * f; o.vy += Math.sin(a + i * 0.6) * f; });
  }
  occhi.forEach((o, i) => {
    let ax = gravita.x * 60, ay = gravita.y * 60;
    if (guarda) { ax = (guarda[i].x - o.x) * 40; ay = (guarda[i].y - o.y) * 40; }
    if (agitato > 0) { ax += (Math.random() - .5) * 900 * agitato; ay += (Math.random() - .5) * 900 * agitato; }
    o.vx = (o.vx + ax * dt) * 0.985; o.vy = (o.vy + ay * dt) * 0.985;
    o.x += o.vx * dt; o.y += o.vy * dt;
    const d = Math.hypot(o.x, o.y);
    if (d > RAGGIO) {                                    // rimbalzo sul bordo dell'occhio
      const nx = o.x / d, ny = o.y / d; o.x = nx * RAGGIO; o.y = ny * RAGGIO;
      const vn = o.vx * nx + o.vy * ny;
      if (vn > 0) { o.vx -= 1.6 * vn * nx; o.vy -= 1.6 * vn * ny; }
    }
    o.el.setAttribute("transform", `translate(${o.x.toFixed(2)} ${o.y.toFixed(2)})`);
  });
  agitato = Math.max(0, agitato - dt * 1.5);
  requestAnimationFrame(passoOcchi);
}
requestAnimationFrame(passoOcchi);

const svg = $("#mostro");
function punto(e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
function guardaVerso(e) {
  const p = punto(e);
  guarda = [-22, 22].map(cx => { const dx = p.x - cx, dy = p.y + 147.5, d = Math.hypot(dx, dy) || 1, k = Math.min(RAGGIO, d / 6) / d; return { x: dx * k, y: dy * k }; });
}
document.addEventListener("pointerdown", e => { if ($("#v-mostro").classList.contains("attiva")) guardaVerso(e); });
document.addEventListener("pointermove", e => { if (guarda) guardaVerso(e); });
document.addEventListener("pointerup", () => { guarda = null; });
document.addEventListener("pointercancel", () => { guarda = null; });

// ------------------------------------------------------------------ misura: tieni premuto il naso
// Il mercurio sale piano finche' tieni il dito sul naso. Se lo lasci prima della fine, si ferma e torna giu'.
const palco = $("#palco"), naso = $("#naso");
let misurando = null;              // { f, target, v, premuto, ultimoT, ultimaTacca }
const VEL = 9;                     // % al secondo (rallenta un po' vicino alla fine)

function bollicina() {             // stelline e bolle che salgono dal mostro mentre carica
  const b = document.createElement("i"); b.className = "bolla" + (Math.random() < .35 ? " stella" : "");
  b.style.left = (38 + Math.random() * 24) + "%"; b.style.setProperty("--dx", (Math.random() * 80 - 40) + "px");
  b.style.animationDuration = (0.9 + Math.random() * 0.8) + "s";
  palco.appendChild(b); setTimeout(() => b.remove(), 1800);
}
function coriandoli() {
  for (let i = 0; i < 26; i++) {
    const c = document.createElement("i"); c.className = "coriandolo";
    c.style.left = (50 + (Math.random() - .5) * 20) + "%"; c.style.background = ["#ffd84a", "#ff3d5a", "#52e08a", "#8a5cf0", "#ff9340", "#fff"][i % 6];
    c.style.setProperty("--dx", (Math.random() - .5) * 320 + "px"); c.style.setProperty("--dy", -(120 + Math.random() * 220) + "px");
    c.style.setProperty("--r", Math.random() * 720 + "deg");
    palco.appendChild(c); setTimeout(() => c.remove(), 1600);
  }
}

function inizia(e) {
  e.preventDefault(); audio(); try { naso.setPointerCapture(e.pointerId); } catch (x) {}
  const f = trova(S.chi);
  if (!f) { scegliChi("Prima scegli chi si misura"); return; }
  naso.classList.add("premuto"); telefono.vibra(20);
  if (misurando && !misurando.finito) { misurando.premuto = true; tonoParte(); tonoA(misurando.v); return; }
  misurando = { f, target: attuale(f), veloceFino: f.v >= 0 ? Math.min(f.v, attuale(f)) : 0, v: 0, premuto: true, ultimoT: performance.now(), ultimaTacca: 0, finito: false };
  telefono.schermoAcceso(true); tonoParte();
  $("#pct").textContent = "0%"; $("#frase").textContent = "Tieni premuto..."; $("#spiega").textContent = ""; $("#attesa").hidden = true;
  requestAnimationFrame(passoMisura);
}
function lascia() {
  naso.classList.remove("premuto");
  if (!misurando || misurando.finito || !misurando.premuto) return;
  misurando.premuto = false; tonoFine(true); telefono.vibra(40);
  $("#frase").textContent = "Hai mollato! Tieni premuto fino alla fine";
}
function passoMisura(t) {
  const m = misurando; if (!m || m.finito) return;
  const dt = Math.min(0.05, (t - m.ultimoT) / 1000); m.ultimoT = t;
  if (m.premuto) {
    const resta = m.target - m.v;
    const vel = m.v < m.veloceFino - 0.5 ? 45                // corre veloce fino a dove eri arrivato...
      : VEL * (resta < 6 ? 0.45 + resta / 11 : 1);           // ...poi gli ultimi punti salgono piano
    m.v = Math.min(m.target, m.v + vel * dt);
    tonoA(m.v); agitato = Math.max(agitato, 0.15 + m.v / 160);
    palco.style.setProperty("--forza", (0.4 + m.v / 60).toFixed(2));
    palco.classList.add("trema", "carica");
    if (Math.random() < dt * (3 + m.v / 10)) bollicina();
    const tacca = Math.floor(m.v / 5); if (tacca > m.ultimaTacca) { m.ultimaTacca = tacca; telefono.vibra(12); }
    if (m.v >= m.target - 0.01) { arrivato(m); return; }
  } else {                                               // dito alzato: il mercurio ricade piano
    m.v = Math.max(0, m.v - 18 * dt); m.ultimaTacca = Math.floor(m.v / 5);
    palco.classList.remove("trema", "carica");
    if (m.v <= 0) { misurando = null; telefono.schermoAcceso(false); mostraRisultato(m.f); $("#frase").textContent = "Tieni premuto il naso per misurarti"; mercurio(0, m.f.v >= 0 ? m.f.v + "%" : "--"); return; }
  }
  mercurio(m.v); sopracciglia(m.v); $("#pct").textContent = Math.floor(m.v) + "%";
  requestAnimationFrame(passoMisura);
}
async function arrivato(m) {
  m.finito = true; tonoFine(false); naso.classList.remove("premuto");
  palco.classList.remove("trema", "carica"); palco.classList.add("salta"); setTimeout(() => palco.classList.remove("salta"), 520);
  mercurio(m.target); sopracciglia(m.target);
  const prima = m.f.v; fai({ t: "mis", n: m.f.n, v: m.target });
  festa(); coriandoli(); agitato = 1; telefono.vibra(120);
  mostraRisultato(m.f);
  const salito = prima >= 0 && m.target > prima ? ` Sei salito di ${m.target - prima}!` : "";
  const [tit, spieg] = FRASI[livello(m.target)];
  parla(`${m.f.n}, sei al ${m.target} per cento! ${tit} ${spieg}${salito}`);
  if (salito) $("#frase").textContent = tit + " · +" + (m.target - prima) + "!";
  await attendi(400); misurando = null; telefono.schermoAcceso(false); naso.classList.remove("invita"); disegnaFamiglia();
}
function mostraRisultato(f) {
  $("#pct").textContent = f.v >= 0 ? f.v + "%" : "--%";
  $("#frase").textContent = f.v >= 0 ? FRASI[livello(f.v)][0] : "Tieni premuto il naso per misurarti";
  $("#spiega").textContent = f.v >= 0 ? FRASI[livello(f.v)][1] : "";
  mostraAttesa(f);
}
function mostraAttesa(f) {
  const p = inAttesa(f), a = $("#attesa");
  a.hidden = !(p > 0 || (f.v < 0 && f.bonus > 0));
  a.textContent = f.v < 0 ? "+" + f.bonus + " punti pronti" : "+" + p + " in attesa: tieni premuto il naso!";
}
naso.addEventListener("pointerdown", inizia);
["pointerup", "pointercancel", "pointerleave"].forEach(ev => naso.addEventListener(ev, lascia));
naso.addEventListener("contextmenu", e => e.preventDefault());

// ------------------------------------------------------------------ foglio dal basso
let alChiudere = null;
function apriFoglio(html, chiusura) {
  $("#foglio-dentro").innerHTML = html; $("#foglio").hidden = false; $("#velo").hidden = false; alChiudere = chiusura || null;
  $("#foglio").scrollTop = 0;
}
function chiudiFoglio() { if ($("#foglio").hidden) return false; $("#foglio").hidden = true; $("#velo").hidden = true; const c = alChiudere; alChiudere = null; if (c) c(); return true; }
$("#velo").addEventListener("click", chiudiFoglio);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function bottoniNomi(id, campo) {
  return `<div class="scelte" id="${id}">${S.fam.map(f => `<button type="button" data-n="${esc(f.n)}">${esc(f.n)}</button>`).join("")}</div>
    <form class="aggiungi" data-per="${id}"><input id="${campo}" maxlength="14" placeholder="…oppure scrivi il nome" autocomplete="off"></form>`;
}
function collegaNomi(id, campo, alClic) {
  const box = document.getElementById(id), input = document.getElementById(campo);
  box.querySelectorAll("button").forEach(b => b.onclick = () => {
    input.value = b.dataset.n; box.querySelectorAll("button").forEach(x => x.classList.toggle("sel", x === b)); if (alClic) alClic(b.dataset.n);
  });
  input.oninput = () => box.querySelectorAll("button").forEach(x => x.classList.remove("sel"));
  input.closest("form").onsubmit = e => { e.preventDefault(); if (alClic) alClic(input.value); };
}

function scegliChi(titolo) {
  apriFoglio(`<h2>${esc(titolo || "Chi si misura?")}</h2>${bottoniNomi("sc-chi", "chi-nuovo")}<div id="sc-avv" class="avviso"></div>`);
  collegaNomi("sc-chi", "chi-nuovo", n => {
    n = pulisci(n); if (!n) return;
    let f = trova(n);
    if (!f) { if (S.fam.length >= MAX_FAM) { $("#sc-avv").textContent = "La famiglia è piena (12): togline uno in «Famiglia»."; return; } fai({ t: "pers", n, b: partenza() }); f = trova(n); }
    S.chi = f ? f.n : n; salva(); chiudiFoglio(); aggiornaChi(); disegnaFamiglia();
  });
}
function aggiornaChi() {
  const f = trova(S.chi);
  $("#chi-nome").textContent = f ? f.n : "Scegli";
  if (misurando) return;
  if (f) { mercurio(f.v >= 0 ? f.v : 0, f.v >= 0 ? f.v + "%" : "--"); sopracciglia(f.v >= 0 ? f.v : 0); mostraRisultato(f); }
  else { mercurio(0, "--"); $("#pct").textContent = "--%"; $("#frase").textContent = "Scegli chi si misura"; $("#spiega").textContent = ""; $("#attesa").hidden = true; }
}
$("#chi").onclick = () => scegliChi();

// ------------------------------------------------------------------ famiglia
function disegnaFamiglia() {
  const L = $("#lista"), o = [...S.fam].sort((a, b) => b.v - a.v);
  if (!o.length) { L.innerHTML = `<div class="riquadro vuoto">Nessun mostro ancora: aggiungi i nomi qui sopra.</div>`; $("#corona").textContent = ""; return; }
  L.innerHTML = o.map(f => {
    const p = inAttesa(f), c = carteDi(f.n);
    const sotto = [p > 0 ? `<b>+${p} in attesa</b>` : "", c ? `${c} ${c > 1 ? "carte" : "carta"} stasera` : ""].filter(Boolean).join(" · ") || (f.v < 0 ? "non ancora misurato" : "&nbsp;");
    return `<div class="persona ${f.n === S.chi ? "scelta" : ""}" data-n="${esc(f.n)}">
      <div><div class="nome">${esc(f.n)}</div><div class="sotto">${sotto}</div></div>
      <div class="val">${f.v < 0 ? "?" : f.v + "%"}</div><button class="togli" data-togli="${esc(f.n)}" aria-label="Togli ${esc(f.n)}">✕</button>
      <div class="barra-v"><i style="width:${Math.max(0, f.v)}%"></i></div></div>`;
  }).join("");
  L.querySelectorAll(".persona").forEach(el => el.onclick = e => {
    if (e.target.dataset.togli) return;
    S.chi = el.dataset.n; salva(); aggiornaChi(); vai("mostro");
  });
  L.querySelectorAll("[data-togli]").forEach(b => b.onclick = () => conferma(`Togliere ${b.dataset.togli}?`, "Togli", () => {
    fai({ t: "via", n: b.dataset.togli });
  }));
  const mis = o.filter(f => f.v >= 0);
  $("#corona").textContent = mis.length ? `👑 Mostro della famiglia: ${mis[0].n} (${mis[0].v}%)` : "";
}
$("#f-nuovo").onsubmit = e => {
  e.preventDefault(); const n = pulisci($("#nuovo").value), m = $("#msg-fam");
  if (!n) { m.textContent = "Scrivi prima un nome."; return; }
  if (trova(n)) { m.textContent = n + " c'è già."; return; }
  if (S.fam.length >= MAX_FAM) { m.textContent = "La famiglia è piena (12 persone): togline una con la ✕."; return; }
  if (!S.chi) S.chi = n; fai({ t: "pers", n, b: partenza() }); $("#nuovo").value = ""; m.textContent = n + " fa parte della famiglia!";
};
function conferma(testo, si, fatto) {
  apriFoglio(`<h2>${esc(testo)}</h2><button class="primario" id="cf-si">${esc(si)}</button><button class="secondario" id="cf-no">Annulla</button>`);
  $("#cf-si").onclick = () => { chiudiFoglio(); fatto(); };
  $("#cf-no").onclick = chiudiFoglio;
}

// ------------------------------------------------------------------ carte
const COLORE_GRUPPO = { "Rumori a tavola": "#7a4fe0", "Versi da mostro": "#e0533f", "Facce e gesti": "#e09a1f", "Dispetti innocui": "#2f9e6e",
  "Parole e frasi": "#2f7fd0", "Movimento e ballo": "#d04f9c", "Cibo da mostro": "#c7781a", "A sorpresa": "#5a5ad6" };
const img = n => "disegni/" + String(n).padStart(3, "0") + ".jpg";

function disegnaCarte() {
  const g = Object.entries(S.carte).sort((a, b) => a[0] - b[0]);
  $("#conto").textContent = `${g.length} su ${CARTE.length} giocate`;
  $("#giocate").innerHTML = g.length ? g.map(([n, da]) => `<div class="giocata"><img src="${img(n)}" alt=""><span>${String(n).padStart(3, "0")} · ${esc(CARTE[n - 1].t)}</span><span class="da">${esc(da)}</span></div>`).join("")
    : `<div class="vuoto">Nessuna carta giocata stasera.</div>`;
}
function apriCarta(n, k) {
  n = parseInt(n, 10); const c = CARTE[n - 1];
  if (!c || (k !== null && k !== undefined && String(k).toUpperCase() !== c.k)) {
    apriFoglio(`<h2>Carta non valida</h2><p>Questo QR non è una carta del Mostrometro.</p><button class="secondario" id="cv-ok">Chiudi</button>`);
    $("#cv-ok").onclick = chiudiFoglio; return;
  }
  vai("carte");
  const da = S.carte[n];
  const testa = `<div class="carta-vista" style="--c:${COLORE_GRUPPO[c.g] || "#7a4fe0"}"><div class="num"><span>N. ${String(n).padStart(3, "0")}</span><span>${esc(c.g)}</span></div>
    <img src="${img(n)}" alt=""><div class="testo"><h3>${esc(c.t)}</h3><p>${esc(c.c)}</p><span class="punti">+${c.s ? "2/5" : c.p} mostro</span></div></div>`;
  if (da) { apriFoglio(testa + `<div class="avviso">Questa carta è già stata giocata stasera da ${esc(da)}.</div><button class="secondario" id="cv-ok">Chiudi</button>`); $("#cv-ok").onclick = chiudiFoglio; return; }
  let html = testa + `<h2>Chi l'ha fatto?</h2>${bottoniNomi("cv-chi", "cv-nome")}`;
  if (c.s) html += `<h2 style="margin-top:14px">Chi è stato chiamato Mostro Supremo?</h2>${bottoniNomi("cv-altro", "cv-altro-n")}
      <label class="spunta"><input type="checkbox" id="cv-art">Ha la carta «Artigli da mostro»</label>`;
  html += `<div id="cv-avv" class="avviso"></div><button class="primario" id="cv-ok">ASSEGNA I PUNTI</button>`;
  apriFoglio(html);
  collegaNomi("cv-chi", "cv-nome"); if (c.s) collegaNomi("cv-altro", "cv-altro-n");
  $("#cv-ok").onclick = () => gioca(n, c);
}
function gioca(n, c) {
  const avv = $("#cv-avv"), nome = pulisci($("#cv-nome").value);
  if (!nome) { avv.textContent = "Scegli chi ha fatto l'azione."; return; }
  let punti = c.p, altro = "", puntiAltro = 0;
  if (c.s) {
    altro = pulisci($("#cv-altro-n").value);
    if (!altro) { avv.textContent = "Scegli chi è stato chiamato Mostro Supremo."; return; }
    if (altro.toLowerCase() === nome.toLowerCase()) { avv.textContent = "Non puoi chiamare Mostro Supremo te stesso!"; return; }
    if ($("#cv-art").checked) puntiAltro = c.p; else punti = PUNTI_DA_SOLO;   // la carta Artigli non si consuma
  }
  const nuovi = (trova(nome) ? 0 : 1) + (puntiAltro && !trova(altro) ? 1 : 0);
  if (S.fam.length + nuovi > MAX_FAM) { avv.textContent = "La famiglia è piena (12): togline uno in «Famiglia»."; return; }
  const bott = $("#cv-ok"); bott.disabled = true; bott.textContent = S.partita ? "Invio..." : "ASSEGNA I PUNTI";
  fai({ t: "carta", c: n, n: nome, p: punti, nb: partenza(), a: puntiAltro ? altro : "", pa: puntiAltro, ab: partenza() }).then(ok => {
    if (ok === null) { bott.disabled = false; bott.textContent = "ASSEGNA I PUNTI"; avv.textContent = "Nessuna connessione: controlla internet e riprova."; return; }
    if (!ok) { bott.disabled = false; bott.textContent = "ASSEGNA I PUNTI"; avv.textContent = S.carte[n] ? "Questa carta l'ha appena giocata " + S.carte[n] + "!" : "Non è stato possibile assegnare i punti."; return; }
    const f = trova(nome); bip(); telefono.vibra(40);
    S.chi = f.n; salva(); chiudiFoglio(); vai("mostro"); aggiornaChi();
    naso.classList.add("invita");
    volante(f.n + " +" + punti + (puntiAltro ? " e " + altro + " +" + puntiAltro : "") + "! Tieni premuto il naso 👃");
  });
}
// i QR delle carte: http://192.168.4.1/c?n=57&k=UABV (anche #carta-57-UABV)
function leggiLink(t) {
  try { const u = new URL(t); const n = u.searchParams.get("n"), k = u.searchParams.get("k"); if (n && k) return { n, k }; } catch (e) {}
  const m = /carta-(\d+)-([A-Za-z]{4})/.exec(t || ""); if (m) return { n: m[1], k: m[2] };
  const p = /partita-([A-Za-z0-9]{6})/.exec(t || ""); return p ? { partita: p[1] } : null;
}
function apriLink(l) { if (!l) return; if (l.partita) { if (l.partita.toUpperCase() !== S.partita) entraPartita(l.partita); } else apriCarta(l.n, l.k); }
window.apriLinkCarta = t => apriLink(leggiLink(t));

$("#f-numero").onsubmit = e => { e.preventDefault(); const n = parseInt($("#numero").value, 10); $("#numero").value = ""; if (n >= 1 && n <= CARTE.length) apriCarta(n, null); };
$("#serata").onclick = () => {
  apriFoglio(`<h2>Nuova serata?</h2><p>Tutte le carte tornano giocabili.</p>
    <label class="spunta"><input type="checkbox" id="ns-punti" checked>Nuova partita: azzera i punti e tira a sorte la mostruosità di partenza (0–40%)</label>
    <button class="primario" id="ns-si">Nuova serata</button><button class="secondario" id="ns-no">Annulla</button>`);
  $("#ns-si").onclick = () => {
    const reset = $("#ns-punti").checked, basi = {}; S.fam.forEach(f => { basi[f.n] = partenza(); });
    chiudiFoglio(); fai({ t: "serata", reset, basi });
  };
  $("#ns-no").onclick = chiudiFoglio;
};

// lettore QR con la fotocamera
let flussoVideo = null, cercando = false;
$("#scansiona").onclick = () => apriLettore();
async function apriLettore() {
  try { flussoVideo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); }
  catch (e) { apriFoglio(`<h2>Fotocamera non disponibile</h2><p>Serve il permesso della fotocamera. Puoi anche scrivere il numero della carta.</p><button class="secondario" id="fc-ok">Chiudi</button>`); $("#fc-ok").onclick = chiudiFoglio; return; }
  const v = $("#video"); v.srcObject = flussoVideo; await v.play(); $("#lettore").hidden = false; cercando = true;
  const tela = document.createElement("canvas"), ctx = tela.getContext("2d", { willReadFrequently: true });
  (function cerca() {
    if (!cercando) return;
    if (v.videoWidth) {
      const s = Math.min(v.videoWidth, v.videoHeight), w = Math.min(640, s);
      tela.width = tela.height = w;
      ctx.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, w, w);
      const q = jsQR(ctx.getImageData(0, 0, w, w).data, w, w, { inversionAttempts: "dontInvert" });
      if (q && q.data) { const l = leggiLink(q.data); if (l) { chiudiLettore(); telefono.vibra(50); apriLink(l); return; } }
    }
    setTimeout(() => requestAnimationFrame(cerca), 120);
  })();
}
function chiudiLettore() {
  if ($("#lettore").hidden) return false;
  cercando = false; if (flussoVideo) flussoVideo.getTracks().forEach(t => t.stop()); flussoVideo = null; $("#lettore").hidden = true; return true;
}
$("#chiudi-lettore").onclick = chiudiLettore;

// ------------------------------------------------------------------ azioni e partita insieme (piu' telefoni)
// Ogni cambiamento e' un "evento". Da soli: l'evento si applica subito. In una partita: l'evento passa da ntfy.sh
// (servizio gratuito, senza account) e arriva a tutti i telefoni della partita, che lo applicano nello stesso modo.
//   pers  {n, b}                 aggiunge una persona con la sua mostruosita' di partenza
//   via   {n}                    toglie una persona
//   mis   {n, v}                 n si e' misurato: ora e' a v%
//   carta {c, n, p, nb, a, pa, ab} carta c fatta da n (+p); a (Mostro Supremo) prende +pa; nb/ab = partenza se nuovi
//   serata {reset, basi}         carte di nuovo giocabili; con reset tutti ripartono da basi[nome]
const NTFY = window.NTFY_PROVA || "https://ntfy.sh/";            // NTFY_PROVA: solo per le prove al computer
const WEB = "https://raw.githack.com/SashaBulletti/prova/mostrometro-app/mostrometro/app_telefono/app/src/main/assets/www/index.html";
const ALFA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const casuale = (n, a = "abcdefghijkmnpqrstuvwxyz23456789") => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => a[x % a.length]).join("");
if (!S.io) { S.io = casuale(8); salva(); }               // questo telefono
const codiceBello = c => c.slice(0, 3) + "-" + c.slice(3);

function applica(ev) {                                   // uguale su tutti i telefoni
  const f = trova(ev.n);
  if (ev.t === "pers") { if (!f && S.fam.length < MAX_FAM) S.fam.push({ n: ev.n, b: ev.b, bonus: 0, v: -1 }); return true; }
  if (ev.t === "via") { S.fam = S.fam.filter(x => x.n.toLowerCase() !== ev.n.toLowerCase()); if (S.chi.toLowerCase() === ev.n.toLowerCase()) S.chi = ""; return true; }
  if (ev.t === "mis") { if (f) f.v = ev.v; return !!f; }
  if (ev.t === "carta") {
    if (S.carte[ev.c]) return false;                     // gia' giocata (anche da un altro telefono): non vale
    const nuovi = (f ? 0 : 1) + (ev.a && !trova(ev.a) ? 1 : 0);
    if (S.fam.length + nuovi > MAX_FAM) return false;
    const p = f || (S.fam.push({ n: ev.n, b: ev.nb, bonus: 0, v: -1 }), S.fam[S.fam.length - 1]);
    daiPunti(p, ev.p);
    if (ev.a) { const g = trova(ev.a) || (S.fam.push({ n: ev.a, b: ev.ab, bonus: 0, v: -1 }), S.fam[S.fam.length - 1]); daiPunti(g, ev.pa); }
    S.carte[ev.c] = p.n; return true;
  }
  if (ev.t === "serata") {
    S.carte = {};
    if (ev.reset) S.fam.forEach(x => { x.bonus = 0; x.v = -1; if (ev.basi && typeof ev.basi[x.n] === "number") x.b = ev.basi[x.n]; });
    return true;
  }
  return false;
}
function ridisegna() { salva(); aggiornaChi(); disegnaFamiglia(); disegnaCarte(); disegnaPartita(); }

const inAttesaCarta = {};                                // eventi "carta" mandati, che aspettano di tornare indietro
function fai(ev) {
  ev.i = casuale(10); ev.d = S.io;
  if (!S.partita) { const ok = applica(ev); ridisegna(); return Promise.resolve(ok); }
  if (ev.t === "carta") {                                // la carta vale solo quando torna dal servizio (chi arriva prima vince)
    const p = new Promise(r => { inAttesaCarta[ev.i] = r; setTimeout(() => { if (inAttesaCarta[ev.i]) { delete inAttesaCarta[ev.i]; r(null); } }, 12000); });
    manda(ev); return p;
  }
  applica(ev); S.visti.push(ev.i); ridisegna(); manda(ev); return Promise.resolve(true);
}

// ---- collegamento con ntfy.sh ----
let fonte = null, collegato = false, codaInvio = [];
const argomento = () => "mostrometro-" + S.partita.toLowerCase();
function manda(ev) { codaInvio.push(ev); svuota(); }
let svuotando = false;
async function svuota() {
  if (svuotando || !S.partita) return; svuotando = true;
  while (codaInvio.length) {
    try {
      const r = await fetch(NTFY + argomento(), { method: "POST", body: JSON.stringify(codaInvio[0]) });
      if (!r.ok) throw new Error(r.status);
      codaInvio.shift();
    } catch (e) { stato(false); await attendi(3000); }
  }
  svuotando = false;
}
function collega() {
  if (fonte) fonte.close(); fonte = null;
  if (!S.partita) return;
  fonte = new EventSource(NTFY + argomento() + "/sse?since=all");
  fonte.onopen = () => stato(true);
  fonte.onerror = () => stato(false);
  fonte.onmessage = e => {
    let m, ev; try { m = JSON.parse(e.data); ev = JSON.parse(m.message); } catch (x) { return; }
    if (!ev || !ev.i || S.visti.includes(ev.i)) return;
    S.visti.push(ev.i);
    const ok = applica(ev);
    if (inAttesaCarta[ev.i]) { inAttesaCarta[ev.i](ok); delete inAttesaCarta[ev.i]; }
    else if (ok && ev.d !== S.io && !caricando) avvisoDaAltri(ev);
    clearTimeout(ridisegnaPresto); ridisegnaPresto = setTimeout(ridisegna, 60);
  };
}
let ridisegnaPresto = null, caricando = false;
function stato(on) { collegato = on; const p = $("#pallino"); if (p) { p.hidden = !S.partita; p.classList.toggle("on", on); } disegnaPartita(); }
function avvisoDaAltri(ev) {
  if (ev.t === "mis") volante(`${ev.n} è al ${ev.v}%! ${FRASI[livello(ev.v)][0]}`);
  if (ev.t === "carta") volante(`${ev.n} ha fatto «${CARTE[ev.c - 1].t}» +${ev.p}`);
  if (ev.t === "pers") volante(`${ev.n} è entrato nella partita`);
}
let timerVolante = null;
function volante(testo) {
  const v = $("#volante"); v.textContent = testo; v.hidden = false; v.classList.remove("via"); void v.offsetWidth; v.classList.add("su");
  clearTimeout(timerVolante); timerVolante = setTimeout(() => { v.classList.remove("su"); v.classList.add("via"); setTimeout(() => v.hidden = true, 400); }, 3200);
}

function creaPartita() {
  const nomi = S.fam.map(f => f.n);
  S.partita = casuale(6, ALFA); S.visti = []; S.fam = []; S.carte = {}; salva();
  caricando = false; collega();
  nomi.forEach(n => fai({ t: "pers", n, b: partenza() }));
  ridisegna(); mostraInvito();
}
function entraPartita(codice) {
  codice = (codice || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (codice.length !== 6) return false;
  if (S.partita === codice) { collega(); return true; }
  S.partita = codice; S.visti = []; S.fam = []; S.carte = {}; S.chi = ""; salva();
  caricando = true; setTimeout(() => { caricando = false; }, 2500);
  collega(); ridisegna(); vai("famiglia");
  volante("Sei entrato nella partita " + codiceBello(codice) + "! Aggiungi il tuo nome.");
  return true;
}
function esciPartita() { S.partita = null; if (fonte) fonte.close(); fonte = null; codaInvio = []; stato(false); ridisegna(); }

function qrSvg(testo) {
  const q = qrcode(0, "M"); q.addData(testo); q.make();
  return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}
function mostraInvito() {
  const link = WEB + "#partita-" + S.partita;
  apriFoglio(`<h2>Partita ${codiceBello(S.partita)}</h2>
    <div class="qr-partita">${qrSvg(link)}</div>
    <ol class="passi-invito">
      <li><b>Chi ha Android:</b> installa l'app, apri <b>Famiglia → Entra</b> e inquadra questo QR (o scrivi il codice <b>${codiceBello(S.partita)}</b>).</li>
      <li><b>Chi ha l'iPhone:</b> inquadra il QR con la fotocamera e apri il link: si gioca dal browser.</li>
      <li>Ognuno aggiunge il suo nome. La classifica è la stessa su tutti i telefoni.</li>
    </ol>
    <button class="secondario" id="inv-ok">Fatto</button>`);
  $("#inv-ok").onclick = chiudiFoglio;
}
function chiediEntra() {
  apriFoglio(`<h2>Entra in una partita</h2>
    <button class="primario" id="en-qr">📷 Inquadra il QR della partita</button>
    <form class="aggiungi" id="en-f" style="margin-top:12px"><input id="en-cod" maxlength="7" placeholder="…oppure scrivi il codice (es. K7M-2QX)" autocomplete="off" style="text-transform:uppercase"><button>Entra</button></form>
    <div id="en-avv" class="avviso"></div>`);
  $("#en-qr").onclick = () => { chiudiFoglio(); apriLettore(); };
  $("#en-f").onsubmit = e => { e.preventDefault(); if (entraPartita($("#en-cod").value)) chiudiFoglio(); else $("#en-avv").textContent = "Il codice ha 6 lettere e numeri, tipo K7M-2QX."; };
}
function disegnaPartita() {
  const box = $("#partita"); if (!box) return;
  if (!S.partita) {
    box.innerHTML = `<div class="riga-tit"><h2>Gioca con più telefoni</h2></div>
      <p class="msg">Ognuno con la sua app: la classifica si aggiorna su tutti i telefoni.</p>
      <div class="due-bottoni"><button class="secondario" id="pa-crea">Crea una partita</button><button class="secondario" id="pa-entra">Entra</button></div>`;
    $("#pa-crea").onclick = () => conferma("Creare una partita nuova? Si riparte tutti da 0–40%.", "Crea la partita", creaPartita);
    $("#pa-entra").onclick = chiediEntra;
  } else {
    box.innerHTML = `<div class="riga-tit"><h2>Partita ${codiceBello(S.partita)}</h2><span class="stato-partita ${collegato ? "on" : ""}">${collegato ? "● collegato" : "● non collegato"}</span></div>
      <div class="due-bottoni"><button class="secondario" id="pa-invita">Fai entrare gli altri</button><button class="secondario" id="pa-esci">Esci</button></div>`;
    $("#pa-invita").onclick = mostraInvito;
    $("#pa-esci").onclick = () => conferma("Uscire dalla partita? Sul telefono resta la classifica di adesso.", "Esci", esciPartita);
  }
}

// ------------------------------------------------------------------ navigazione
function vai(v) {
  document.querySelectorAll(".vista").forEach(x => x.classList.toggle("attiva", x.id === "v-" + v));
  document.querySelectorAll(".barra button").forEach(b => b.classList.toggle("attivo", b.dataset.v === v));
  if (v === "famiglia") disegnaFamiglia(); if (v === "carte") disegnaCarte();
}
document.querySelectorAll(".barra button").forEach(b => b.onclick = () => vai(b.dataset.v));
window.indietro = () => {                                // tasto indietro di Android
  if (chiudiLettore()) return true;
  if (chiudiFoglio()) return true;
  if (!$("#v-mostro").classList.contains("attiva")) { vai("mostro"); return true; }
  return false;
};

// ------------------------------------------------------------------ avvio
if (!Array.isArray(S.visti)) S.visti = [];
aggiornaChi(); disegnaFamiglia(); disegnaCarte(); disegnaPartita(); sopracciglia(0);
if (S.partita) { caricando = true; setTimeout(() => { caricando = false; }, 2500); collega(); }
if (location.hash) window.apriLinkCarta(location.hash);
