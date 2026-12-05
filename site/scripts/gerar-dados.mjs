// Baixa o OurAirports e gera data/db.json compacto (roda no build)
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "https://davidmegginson.github.io/ourairports-data";

function csv(txt) {
  const linhas = []; let campo = "", linha = [], aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (aspas) {
      if (c === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else aspas = false; }
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") { linha.push(campo); campo = ""; }
    else if (c === "\n") { linha.push(campo); linhas.push(linha); linha = []; campo = ""; }
    else if (c !== "\r") campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  const [cab, ...resto] = linhas;
  return resto.map(l => Object.fromEntries(cab.map((k, i) => [k, l[i] ?? ""])));
}

const baixar = async n => {
  const r = await fetch(`${BASE}/${n}`);
  if (!r.ok) throw new Error(`${n}: ${r.status}`);
  return csv(await r.text());
};

const [ap, rw, fq] = await Promise.all(
  ["airports.csv", "runways.csv", "airport-frequencies.csv"].map(baixar));

const db = {
  a: ap.map(a => [a.ident, a.type, a.name, Number(a.latitude_deg), Number(a.longitude_deg),
                  a.elevation_ft, a.iso_country, a.iso_region, a.iata_code]),
  r: {}, f: {},
};
for (const r of rw) (db.r[r.airport_ident.toUpperCase()] ??= [])
  .push([r.le_ident, r.he_ident, r.length_ft, r.width_ft, r.surface]);
for (const f of fq) (db.f[f.airport_ident.toUpperCase()] ??= [])
  .push([f.type, f.description, f.frequency_mhz]);

mkdirSync("data", { recursive: true });
writeFileSync("data/db.json", JSON.stringify(db));
console.log(`db.json: ${ap.length} aeroportos, ${rw.length} pistas, ${fq.length} frequências`);
