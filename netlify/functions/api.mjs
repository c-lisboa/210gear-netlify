import db from "../../data/db.json";

// ⚠️ Troque pelo seu e-mail (exigência do Planespotters)
const UA_FOTO = { "User-Agent": "SiteAviacaoRJ/1.0 (+mailto:SEU_EMAIL@exemplo.com)" };
const CAB = { "User-Agent": "Mozilla/5.0 (compatible; SiteAviacaoRJ/1.0)", Accept: "application/json" };

const CENTRO_PADRAO = { lat: -22.82, lon: -43.32, raio: 8 };
const CENTRO_ESTAT  = { lat: -22.8,  lon: -43.4,  raio: 80 };

// ───────── Aeroportos ─────────
const AERO = db.a.map(([ident, type, name, latitude_deg, longitude_deg, elevation_ft,
  iso_country, iso_region, iata_code]) =>
  ({ ident, type, name, latitude_deg, longitude_deg, elevation_ft, iso_country, iso_region, iata_code }));
const POR_ID = new Map(AERO.map(a => [a.ident.toUpperCase(), a]));

function detalhes(id) {
  id = id.trim().toUpperCase();
  const aero = POR_ID.get(id);
  if (!aero) return null;
  return {
    aero,
    pistas: (db.r[id] || []).map(([le_ident, he_ident, length_ft, width_ft, surface]) =>
      ({ le_ident, he_ident, length_ft, width_ft, surface })),
    freqs: (db.f[id] || []).map(([type, description, frequency_mhz]) =>
      ({ type, description, frequency_mhz })),
  };
}

function buscar(t) {
  t = t.trim().toUpperCase();
  const r = [];
  for (const a of AERO) {
    if (a.ident.toUpperCase() === t || (a.iata_code || "").toUpperCase() === t
        || a.name.toUpperCase().includes(t)) {
      r.push(a);
      if (r.length >= 30) break;
    }
  }
  return r;
}

// ───────── País / companhia ─────────
const PREFIXO_PAIS = {
  PP: ["Brasil","BR"], PR: ["Brasil","BR"], PS: ["Brasil","BR"], PT: ["Brasil","BR"], PU: ["Brasil","BR"],
  LV: ["Argentina","AR"], LQ: ["Argentina","AR"], CC: ["Chile","CL"], CX: ["Uruguai","UY"],
  ZP: ["Paraguai","PY"], CP: ["Bolívia","BO"], N: ["Estados Unidos","US"], C: ["Canadá","CA"],
  G: ["Reino Unido","GB"], D: ["Alemanha","DE"], F: ["França","FR"], EC: ["Espanha","ES"],
  CS: ["Portugal","PT"], HK: ["Colômbia","CO"], OB: ["Peru","PE"], HP: ["Panamá","PA"],
  XA: ["México","MX"], XB: ["México","MX"], XC: ["México","MX"], PH: ["Holanda","NL"],
  I: ["Itália","IT"], HB: ["Suíça","CH"], TC: ["Turquia","TR"], A6: ["Emirados Árabes","AE"],
  A7: ["Catar","QA"], ET: ["Etiópia","ET"], EI: ["Irlanda","IE"],
};
const FAIXAS_ICAO24 = [
  [0xE40000,0xE7FFFF,"Brasil","BR"], [0xE00000,0xE3FFFF,"Argentina","AR"],
  [0xE80000,0xE80FFF,"Chile","CL"], [0xE84000,0xE84FFF,"Peru","PE"],
  [0xE88000,0xE88FFF,"Paraguai","PY"], [0xE90000,0xE90FFF,"Uruguai","UY"],
  [0xE94000,0xE94FFF,"Bolívia","BO"], [0x0AC000,0x0ACFFF,"Colômbia","CO"],
  [0x0C2000,0x0C2FFF,"Panamá","PA"], [0x0D0000,0x0D7FFF,"México","MX"],
  [0xA00000,0xAFFFFF,"Estados Unidos","US"], [0xC00000,0xC3FFFF,"Canadá","CA"],
  [0x400000,0x43FFFF,"Reino Unido","GB"], [0x3C0000,0x3FFFFF,"Alemanha","DE"],
  [0x380000,0x3BFFFF,"França","FR"], [0x340000,0x37FFFF,"Espanha","ES"],
  [0x300000,0x33FFFF,"Itália","IT"], [0x490000,0x497FFF,"Portugal","PT"],
  [0x480000,0x487FFF,"Holanda","NL"], [0x4B0000,0x4B7FFF,"Suíça","CH"],
  [0x4B8000,0x4BFFFF,"Turquia","TR"], [0x4CA000,0x4CAFFF,"Irlanda","IE"],
  [0x896000,0x896FFF,"Emirados Árabes","AE"], [0x06A000,0x06A3FF,"Catar","QA"],
  [0x040000,0x040FFF,"Etiópia","ET"],
];
const COMPANHIAS = {
  TAM:"LATAM Brasil", LAN:"LATAM", GLO:"GOL", AZU:"Azul", PTB:"Passaredo", ACN:"Azul Conecta",
  TTL:"Total Linhas Aéreas", ARG:"Aerolíneas Argentinas", AAL:"American Airlines", UAL:"United",
  DAL:"Delta", TAP:"TAP Portugal", AFR:"Air France", KLM:"KLM", BAW:"British Airways",
  DLH:"Lufthansa", IBE:"Iberia", UAE:"Emirates", QTR:"Qatar Airways", CMP:"Copa Airlines",
  AVA:"Avianca", ITY:"ITA Airways", SWR:"Swiss", THY:"Turkish Airlines", ETH:"Ethiopian",
  FAB:"Força Aérea Brasileira", LTG:"LATAM Cargo",
};
// Código IATA (bilhete) → ICAO (transponder)
const IATA_ICAO = {
  LA:"TAM", JJ:"TAM", G3:"GLO", AD:"AZU", "2Z":"PTB", AR:"ARG", AA:"AAL", UA:"UAL", DL:"DAL",
  TP:"TAP", AF:"AFR", KL:"KLM", BA:"BAW", LH:"DLH", IB:"IBE", EK:"UAE", QR:"QTR", CM:"CMP",
  AV:"AVA", AZ:"ITY", LX:"SWR", TK:"THY", ET:"ETH", H2:"SKU", JA:"JAT", XL:"LNE",
};

const bandeira = iso => !iso || iso.length !== 2 ? "🏳️"
  : String.fromCodePoint(...[...iso.toUpperCase()].map(c => c.charCodeAt(0) + 127397));

function pais(reg, icao) {
  if (reg) {
    const r = reg.toUpperCase().replace(/-/g, "");
    for (const n of [2, 1]) {
      const p = PREFIXO_PAIS[r.slice(0, n)];
      if (p) return [p[0], bandeira(p[1])];
    }
  }
  const n = parseInt(icao, 16);
  if (!isNaN(n)) for (const [ini, fim, nome, iso] of FAIXAS_ICAO24)
    if (n >= ini && n <= fim) return [nome, bandeira(iso)];
  return ["Desconhecido", "🏳️"];
}

function companhia(cs) {
  if (!cs || cs === "N/D" || cs.length < 4) return null;
  const p = cs.slice(0, 3).toUpperCase();
  return /^[A-Z]{3}$/.test(p) ? (COMPANHIAS[p] || p) : null;
}

function montarAviao(a) {
  const registro = a.r || "", icao = a.hex || "";
  let [p, b] = pais(registro, icao);
  if (p === "Desconhecido" && a._pais_os) p = a._pais_os;
  const altBaro = a.alt_baro, squawk = a.squawk || "";
  return {
    icao, callsign: (a.flight || "").trim() || "N/D", pais: p, bandeira: b,
    lon: a.lon, lat: a.lat,
    alt: typeof altBaro === "number" ? altBaro : 0, solo: altBaro === "ground",
    veloc: a.gs || 0, rumo: a.track || 0, registro, tipo: a.t || "", modelo: a.desc || "",
    subindo: a.baro_rate || 0, squawk, emergencia: ["7500", "7600", "7700"].includes(squawk),
    categoria: a.category || "", fonte: a._fonte || "",
  };
}

// ───────── HTTP ─────────
async function getJson(url, headers = CAB, ms = 8000) {
  try {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(ms) });
    if (!r.ok) return { _status: r.status };
    const t = await r.text();
    return t.trim() ? JSON.parse(t) : null;
  } catch { return { _erro: true }; }
}
const falhou = j => !j || j._status || j._erro;
const listaAc = j => falhou(j) ? [] : (j.ac || j.aircraft || []);

const json = (dados, cacheSeg = 0, status = 200) => new Response(JSON.stringify(dados), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    ...(cacheSeg ? { "Netlify-CDN-Cache-Control": `public, durable, max-age=${cacheSeg}` } : {}),
  },
});

// ───────── OpenSky (OAuth2) ─────────
const OS_TOKEN_URL = "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token";
let osToken = null, osTokenExp = 0;

async function tokenOpenSky() {
  const id = process.env.OPENSKY_CLIENT_ID, sec = process.env.OPENSKY_CLIENT_SECRET;
  if (!id || !sec) return null;
  if (osToken && Date.now() < osTokenExp) return osToken;
  try {
    const r = await fetch(OS_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: sec }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    osToken = j.access_token;
    osTokenExp = Date.now() + ((j.expires_in || 1800) - 60) * 1000;
    return osToken;
  } catch { return null; }
}

// Converte o vetor de estado da OpenSky para o formato adsb (metros → pés, m/s → nós)
function deOpenSky(s) {
  const altM = s[7] ?? s[13];
  return {
    hex: (s[0] || "").toLowerCase(), flight: (s[1] || "").trim(),
    lon: s[5], lat: s[6],
    alt_baro: s[8] ? "ground" : altM != null ? Math.round(altM * 3.28084) : undefined,
    gs: s[9] != null ? s[9] * 1.94384 : undefined,
    track: s[10] ?? undefined,
    baro_rate: s[11] != null ? s[11] * 196.85 : undefined,
    squawk: s[14] || "", _pais_os: s[2] || "", _fonte: "opensky",
  };
}

async function openSky(params) {
  const t = await tokenOpenSky();
  const h = { ...CAB, ...(t ? { Authorization: `Bearer ${t}` } : {}) };
  const j = await getJson(`https://opensky-network.org/api/states/all?${params}`, h, 12000);
  return { lista: falhou(j) ? [] : (j.states || []).map(deOpenSky), resp: j, autenticado: !!t };
}

function caixa(lat, lon, raioNm) {
  const dLat = raioNm / 60;
  const dLon = raioNm / (60 * Math.max(Math.cos(lat * Math.PI / 180), 0.01));
  return new URLSearchParams({ lamin: (lat - dLat).toFixed(4), lamax: (lat + dLat).toFixed(4),
    lomin: (lon - dLon).toFixed(4), lomax: (lon + dLon).toFixed(4), extended: "1" });
}

// ───────── Tráfego (adsb.lol + adsb.fi + OpenSky, sem duplicados) ─────────
const vazio = v => v === null || v === undefined || v === "" || v === 0;

const cacheOS = new Map();   // OpenSky tem limite de créditos: cache de 20 s
async function openSkyArea(lat, lon, raio) {
  const chave = `${lat.toFixed(2)},${lon.toFixed(2)},${raio}`;
  const c = cacheOS.get(chave);
  if (c && Date.now() - c.hora < 20000) return c.lista;
  const { lista } = await openSky(caixa(lat, lon, raio));
  if (lista.length || !c) cacheOS.set(chave, { lista, hora: Date.now() });
  return lista.length ? lista : (c?.lista || []);
}

function juntar(fontes) {
  const por = new Map();
  for (const [fonte, ac] of fontes) {
    for (const x of ac) {
      const h = (x.hex || "").trim().toLowerCase();
      if (!h) continue;
      x.hex = h; x._fonte ??= fonte;
      const base = por.get(h);
      if (!base) por.set(h, x);
      else for (const [k, v] of Object.entries(x)) if (vazio(base[k]) && !vazio(v)) base[k] = v;
    }
  }
  return [...por.values()];
}

async function trafegoCru(lat, lon, raio) {
  const [a, b, os] = await Promise.all([
    getJson(`https://api.adsb.lol/v2/point/${lat}/${lon}/${raio}`),
    getJson(`https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${raio}`),
    openSkyArea(lat, lon, raio),
  ]);
  // adsb primeiro (tem matrícula e tipo); OpenSky completa o que faltar
  return juntar([["adsb.lol", listaAc(a)], ["adsb.fi", listaAc(b)], ["opensky", os]]);
}

const cacheTrafego = new Map();
async function obterTrafego(lat, lon, raio) {
  raio = Math.round(Math.max(1, Math.min(raio, 250)));
  const chave = `${lat.toFixed(3)},${lon.toFixed(3)},${raio}`;
  const c = cacheTrafego.get(chave);
  if (c && Date.now() - c.hora < 8000) return c.dados;
  const cru = await trafegoCru(lat, lon, raio);
  if (!cru.length && c) return c.dados;
  const dados = cru.filter(a => a.lat != null && a.lon != null).map(montarAviao);
  cacheTrafego.set(chave, { dados, hora: Date.now() });
  return dados;
}

function estatisticas(avioes) {
  const noAr = avioes.filter(a => !a.solo);
  const resumo = a => a && { callsign: a.callsign, bandeira: a.bandeira,
    alt: Math.round(a.alt), veloc: Math.round(a.veloc), tipo: a.tipo };
  const maior = campo => noAr.reduce((m, a) => (!m || a[campo] > m[campo] ? a : m), null);
  const contar = (lista, n) => Object.entries(lista.reduce((c, k) => (c[k] = (c[k] || 0) + 1, c), {}))
    .sort((x, y) => y[1] - x[1]).slice(0, n);

  return {
    total: avioes.length, no_ar: noAr.length, no_solo: avioes.length - noAr.length,
    subindo: noAr.filter(a => a.subindo > 100).length,
    descendo: noAr.filter(a => a.subindo < -100).length,
    mais_alto: resumo(maior("alt")), mais_rapido: resumo(maior("veloc")),
    paises: contar(avioes.map(a => `${a.bandeira}|${a.pais}`), 8)
      .map(([k, qtd]) => { const [b, nome] = k.split("|"); return { bandeira: b, nome, qtd }; }),
    companhias: contar(avioes.map(a => companhia(a.callsign)).filter(Boolean), 6)
      .map(([nome, qtd]) => ({ nome, qtd })),
    emergencias: avioes.filter(a => a.emergencia).map(a => ({ callsign: a.callsign, squawk: a.squawk })),
    raio: CENTRO_ESTAT.raio,
    hora: new Date().toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" }),
  };
}

// ───────── Busca de voo ─────────
function candidatos(cs) {
  cs = cs.toUpperCase().replace(/[\s-]/g, "");
  const lista = [cs];
  const m = cs.match(/^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/);
  if (m && IATA_ICAO[m[1]]) lista.push(IATA_ICAO[m[1]] + m[2]);
  return [...new Set(lista)];
}

async function acharVoo(cs) {
  // 1) agregadores ADS-B em paralelo
  const [a, b, c] = await Promise.all([
    getJson(`https://api.adsb.lol/v2/callsign/${cs}`),
    getJson(`https://opendata.adsb.fi/api/v2/callsign/${cs}`),
    getJson(`https://api.airplanes.live/v2/callsign/${cs}`),
  ]);
  let ac = juntar([["adsb.lol", listaAc(a)], ["adsb.fi", listaAc(b)], ["airplanes.live", listaAc(c)]]);
  // 2) OpenSky (mundo todo, filtrando pelo callsign)
  if (!ac.length) {
    const { lista } = await openSky(new URLSearchParams({ extended: "1" }));
    ac = lista.filter(x => x.flight.toUpperCase() === cs);
  }
  return ac;
}

// ───────── Foto ─────────
function extrairFoto(j) {
  const f = (j?.photos || [])[0];
  if (!f) return {};
  return { thumb: (f.thumbnail_large || f.thumbnail || {}).src || "", link: f.link || "",
           autor: f.photographer || "" };
}

// ───────── Diagnóstico ─────────
async function testar(nome, fn) {
  const t0 = Date.now();
  try {
    const { qtd, status } = await fn();
    return { fonte: nome, ok: qtd > 0, qtd, status, ms: Date.now() - t0 };
  } catch (e) {
    return { fonte: nome, ok: false, qtd: 0, status: String(e), ms: Date.now() - t0 };
  }
}
const st = j => j?._status || (j?._erro ? "erro/timeout" : 200);

async function diagnostico() {
  const { lat, lon, raio } = CENTRO_ESTAT;
  const fontes = await Promise.all([
    testar("adsb.lol", async () => { const j = await getJson(`https://api.adsb.lol/v2/point/${lat}/${lon}/${raio}`);
      return { qtd: listaAc(j).length, status: st(j) }; }),
    testar("adsb.fi", async () => { const j = await getJson(`https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${raio}`);
      return { qtd: listaAc(j).length, status: st(j) }; }),
    testar("airplanes.live", async () => { const j = await getJson(`https://api.airplanes.live/v2/point/${lat}/${lon}/${raio}`);
      return { qtd: listaAc(j).length, status: st(j) }; }),
    testar("opensky", async () => { const r = await openSky(caixa(lat, lon, raio));
      return { qtd: r.lista.length, status: `${st(r.resp)} (${r.autenticado ? "com token" : "anônimo"})` }; }),
  ]);
  return {
    hora: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    opensky_credenciais: !!(process.env.OPENSKY_CLIENT_ID && process.env.OPENSKY_CLIENT_SECRET),
    fontes,
  };
}

// ───────── Roteador ─────────
export default async (req) => {
  const url = new URL(req.url);
  const [, , rota, param = ""] = url.pathname.split("/").map(decodeURIComponent);
  const q = url.searchParams;

  switch (rota) {
    case "rj":
      return json(AERO.filter(a => a.iso_region === "BR-RJ" && a.type !== "closed_airport"), 86400);

    case "busca":
      return json(q.get("q") ? buscar(q.get("q")) : [], 86400);

    case "aeroporto": {
      const d = detalhes(param);
      if (!d) return json({ erro: "Aeroporto não encontrado" }, 0, 404);
      const id = encodeURIComponent(d.aero.ident);
      const [m, t] = await Promise.all([
        getJson(`https://aviationweather.gov/api/data/metar?ids=${id}&format=json`, CAB, 12000),
        getJson(`https://aviationweather.gov/api/data/taf?ids=${id}&format=json`, CAB, 12000),
      ]);
      const primeiro = j => Array.isArray(j) && j.length ? j[0] : null;
      return json({ d, metar: primeiro(m), taf: primeiro(t) }, 300);
    }

    case "trafego": {
      const lat = parseFloat(q.get("lat")) || CENTRO_PADRAO.lat;
      const lon = parseFloat(q.get("lon")) || CENTRO_PADRAO.lon;
      const raio = parseFloat(q.get("raio")) || CENTRO_PADRAO.raio;
      return json(await obterTrafego(lat, lon, raio), 8);
    }

    case "estatisticas": {
      const av = await obterTrafego(CENTRO_ESTAT.lat, CENTRO_ESTAT.lon, CENTRO_ESTAT.raio);
      return json(estatisticas(av), 15);
    }

    case "voo": {
      const lista = candidatos(param.trim());
      if (!lista[0]) return json({ erro: "Informe um número de voo." });
      for (const cs of lista) {
        const ac = await acharVoo(cs);
        if (ac.length) return json(montarAviao(ac.find(x => x.lat != null) || ac[0]));
      }
      return json({ erro: `Voo não encontrado no ar agora (tentado: ${lista.join(", ")}).` });
    }

    case "rota": { // recebe o CALLSIGN
      const cs = param.trim().toUpperCase();
      const j = await getJson(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(cs)}`);
      const fr = falhou(j) ? null : j?.response?.flightroute;
      const ap = x => x ? { codigo: x.icao_code,
        nome: x.name + (x.municipality ? ` — ${x.municipality}` : "") } : null;
      return json({ origem: ap(fr?.origin), destino: ap(fr?.destination) }, 600);
    }

    case "aviao": {
      const d = await getJson(`https://hexdb.io/api/v1/aircraft/${param.toLowerCase()}`);
      if (falhou(d)) return json({});
      return json({ registro: d.Registration || "", modelo: d.Type || d.ICAOTypeCode || "",
                    fabricante: d.Manufacturer || "", dono: d.RegisteredOwners || "" }, 7 * 86400);
    }

    case "foto": {
      const icao = param.toLowerCase(), reg = (q.get("reg") || "").trim().toUpperCase();
      let j = await getJson(`https://api.planespotters.net/pub/photos/hex/${icao}`, UA_FOTO, 10000);
      let erroRede = falhou(j), foto = extrairFoto(j);
      if (!foto.thumb && reg) {
        j = await getJson(`https://api.planespotters.net/pub/photos/reg/${encodeURIComponent(reg)}`, UA_FOTO, 10000);
        if (!falhou(j)) { erroRede = false; foto = extrairFoto(j); }
      }
      if (erroRede && !foto.thumb) return json({});
      return json(foto, foto.thumb ? 7 * 86400 : 6 * 3600);
    }

    case "diagnostico":
      return json(await diagnostico());

    default:
      return json({ erro: "Rota não encontrada" }, 0, 404);
  }
};

export const config = { path: "/api/*" };
