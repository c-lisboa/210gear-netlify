// OpenSky consultada pelo navegador (a OpenSky bloqueia IPs do Netlify/AWS)
const OS_URL = "https://opensky-network.org/api/states/all";

const OS_PAISES = {
  "Brazil":["Brasil","BR"], "Argentina":["Argentina","AR"], "Chile":["Chile","CL"],
  "Uruguay":["Uruguai","UY"], "Paraguay":["Paraguai","PY"], "Bolivia":["Bolívia","BO"],
  "Peru":["Peru","PE"], "Colombia":["Colômbia","CO"], "Panama":["Panamá","PA"],
  "Mexico":["México","MX"], "United States":["Estados Unidos","US"], "Canada":["Canadá","CA"],
  "United Kingdom":["Reino Unido","GB"], "Germany":["Alemanha","DE"], "France":["França","FR"],
  "Spain":["Espanha","ES"], "Portugal":["Portugal","PT"], "Italy":["Itália","IT"],
  "Kingdom of the Netherlands":["Holanda","NL"], "Netherlands":["Holanda","NL"],
  "Switzerland":["Suíça","CH"], "Turkey":["Turquia","TR"], "Ireland":["Irlanda","IE"],
  "United Arab Emirates":["Emirados Árabes","AE"], "Qatar":["Catar","QA"], "Ethiopia":["Etiópia","ET"],
};
const OS_IATA_ICAO = {
  LA:"TAM", JJ:"TAM", G3:"GLO", AD:"AZU", "2Z":"PTB", AR:"ARG", AA:"AAL", UA:"UAL", DL:"DAL",
  TP:"TAP", AF:"AFR", KL:"KLM", BA:"BAW", LH:"DLH", IB:"IBE", EK:"UAE", QR:"QTR", CM:"CMP",
  AV:"AVA", AZ:"ITY", LX:"SWR", TK:"THY", ET:"ETH", H2:"SKU", JA:"JAT", XL:"LNE",
};

function osBandeira(iso) {
  return iso ? String.fromCodePoint(...[...iso].map(c => c.charCodeAt(0) + 127397)) : "🏳️";
}

// Vetor de estado → mesmo formato da /api (metros→pés, m/s→nós)
function osConverter(s) {
  const p = OS_PAISES[s[2]];
  const sq = s[14] || "";
  return {
    icao: (s[0] || "").toLowerCase(), callsign: (s[1] || "").trim() || "N/D",
    pais: p ? p[0] : (s[2] || "Desconhecido"), bandeira: osBandeira(p && p[1]),
    lon: s[5], lat: s[6],
    alt: Math.round((s[7] ?? s[13] ?? 0) * 3.28084), solo: !!s[8],
    veloc: (s[9] || 0) * 1.94384, rumo: s[10] || 0, subindo: (s[11] || 0) * 196.85,
    squawk: sq, emergencia: ["7500", "7600", "7700"].includes(sq),
    registro: "", tipo: "", modelo: "", categoria: "", fonte: "opensky",
  };
}

const OS_CACHE = {};
async function osGet(params, cacheMs) {
  const chave = params.toString(), c = OS_CACHE[chave];
  if (c && Date.now() - c.hora < cacheMs) return c.lista;
  try {
    const r = await fetch(`${OS_URL}?${chave}`, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) return c ? c.lista : [];
    const j = await r.json();
    const lista = (j.states || []).filter(s => s[5] != null && s[6] != null).map(osConverter);
    OS_CACHE[chave] = { hora: Date.now(), lista };
    return lista;
  } catch { return c ? c.lista : []; }
}

function osCaixa(lat, lon, dLat, dLon) {
  return new URLSearchParams({ lamin: (lat - dLat).toFixed(3), lamax: (lat + dLat).toFixed(3),
                               lomin: (lon - dLon).toFixed(3), lomax: (lon + dLon).toFixed(3) });
}

// Área circular (raio em milhas náuticas) – 1 crédito
async function osArea(lat, lon, raioNm) {
  const dLat = raioNm / 60, dLon = raioNm / (60 * Math.cos(lat * Math.PI / 180));
  const lista = await osGet(osCaixa(lat, lon, dLat, dLon), 30000);
  const centro = L.latLng(lat, lon);
  return lista.filter(a => centro.distanceTo([a.lat, a.lon]) <= raioNm * 1852);
}

// Avião já conhecido: caixa pequena em volta da última posição – 1 crédito
async function osPorIcao(icao, lat, lon) {
  const p = osCaixa(lat, lon, 1.5, 1.5);
  p.set("icao24", icao.toLowerCase());
  return (await osGet(p, 9000))[0] || null;
}

// Busca no mundo todo pelo callsign (aceita IATA: LA3456 → TAM3456) – 4 créditos
async function osCallsign(cs) {
  cs = cs.toUpperCase().replace(/[\s-]/g, "");
  const cand = [cs], m = cs.match(/^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/);
  if (m && OS_IATA_ICAO[m[1]]) cand.push(OS_IATA_ICAO[m[1]] + m[2]);
  const todos = await osGet(new URLSearchParams(), 30000);
  return todos.find(a => cand.includes(a.callsign.toUpperCase())) || null;
}

// OpenSky é a base; adsb completa os campos vazios e acrescenta os que faltarem
function osMesclar(osLista, adsbLista) {
  const resto = new Map(adsbLista.map(a => [String(a.icao).toLowerCase(), a]));
  const res = osLista.map(o => {
    const a = resto.get(o.icao);
    if (!a) return o;
    resto.delete(o.icao);
    const m = { ...o, fonte: "opensky+adsb" };
    for (const k of ["registro", "tipo", "modelo", "categoria", "squawk"]) if (!m[k]) m[k] = a[k];
    if (m.callsign === "N/D") m.callsign = a.callsign;
    if (a.pais && a.pais !== "Desconhecido") { m.pais = a.pais; m.bandeira = a.bandeira; }
    m.emergencia = o.emergencia || a.emergencia;
    return m;
  });
  return [...res, ...resto.values()];
}
