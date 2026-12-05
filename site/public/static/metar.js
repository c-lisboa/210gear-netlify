(function () {
  const NUVENS = { FEW: "Poucas nuvens (1-2/8)", SCT: "Nuvens esparsas (3-4/8)", BKN: "Nublado (5-7/8)",
    OVC: "Encoberto (8/8)", CLR: "Céu limpo", SKC: "Céu limpo", NSC: "Sem nuvens significativas",
    NCD: "Sem nuvens detectadas" };
  const TIPO_NUVEM = { CB: "Cumulonimbus (tempestade)", TCU: "Torre cumulus (crescimento vertical)" };
  const DESCRITOR = { MI: "raso", PR: "parcial", BC: "bancos", DR: "baixo (arrastando)", BL: "soprando",
    SH: "pancadas de", TS: "trovoada com", FZ: "congelante" };
  const FENOMENO = { DZ: "chuvisco", RA: "chuva", SN: "neve", SG: "grãos de neve", IC: "cristais de gelo",
    PL: "pelotas de gelo", GR: "granizo", GS: "granizo pequeno/neve granular", UP: "precipitação desconhecida",
    BR: "névoa úmida", FG: "nevoeiro", FU: "fumaça", VA: "cinza vulcânica", DU: "poeira generalizada",
    SA: "areia", HZ: "névoa seca (haze)", PY: "borrifo", PO: "redemoinhos de poeira/areia",
    SQ: "rajada (squall)", FC: "nuvem funil / tornado", SS: "tempestade de areia", DS: "tempestade de poeira" };
  const ESTILO = { TS: ["⛈️","#c0392b"], RA: ["🌧️","#2980b9"], DZ: ["🌦️","#5dade2"], SN: ["❄️","#5dade2"],
    GR: ["🧊","#c0392b"], GS: ["🧊","#e67e22"], FG: ["🌫️","#7f8c8d"], BR: ["🌫️","#95a5a6"],
    HZ: ["🌫️","#95a5a6"], FU: ["💨","#7f8c8d"], FC: ["🌪️","#c0392b"], SQ: ["💨","#e67e22"],
    SS: ["🏜️","#e67e22"], DS: ["🏜️","#e67e22"] };
  const MUDANCA = { FM: ["A partir de","🔄","#2980b9"], BECMG: ["Tornando-se gradualmente","📈","#8e44ad"],
    TEMPO: ["Temporariamente","⏳","#e67e22"], PROB30: ["Probabilidade 30%","🎲","#f39c12"],
    PROB40: ["Probabilidade 40%","🎲","#e67e22"] };

  const L = (texto, icone = "ℹ️", cor = "#34495e") => ({ texto, icone, cor });
  const dig = s => /^\d+$/.test(s);

  function fenomeno(tk) {
    const partes = [];
    if (tk.startsWith("+")) { partes.push("forte"); tk = tk.slice(1); }
    else if (tk.startsWith("-")) { partes.push("fraca"); tk = tk.slice(1); }
    else if (tk.startsWith("VC")) { partes.push("nas proximidades"); tk = tk.slice(2); }
    const d = [], f = [], c = [];
    for (let i = 0; i < tk.length; i += 2) {
      const p = tk.slice(i, i + 2);
      if (DESCRITOR[p]) { d.push(DESCRITOR[p]); c.push(p); }
      else if (FENOMENO[p]) { f.push(FENOMENO[p]); c.push(p); }
      else return null;
    }
    if (!d.length && !f.length) return null;
    let t = [...d, ...f].join(" ");
    if (partes.length) t += ` (${partes.join(", ")})`;
    let [icone, cor] = ["🌡️", "#34495e"];
    for (const x of c) if (ESTILO[x]) { [icone, cor] = ESTILO[x]; if (x === "TS") break; }
    return { texto: "Fenômeno: " + t, icone, cor };
  }

  function vento(p) {
    if (!(p.endsWith("KT") && p.length >= 7)) return null;
    const dir = p.slice(0, 3), v = parseInt(p.slice(3, 5), 10);
    let extra = "", cor = "#16a085";
    const g = p.indexOf("G");
    if (g >= 0) { extra = `, rajadas de ${p.slice(g + 1, p.indexOf("KT"))} nós`; cor = "#e67e22"; }
    return L(`Vento: ${dir === "VRB" ? "variável" : dir + "°"} a ${v} nós${extra}`, "💨", cor);
  }

  function nuvem(p) {
    if (!NUVENS[p.slice(0, 3)] || p.startsWith("VV")) return null;
    const alt = p.slice(3, 6), base = dig(alt) ? ` a ${parseInt(alt, 10) * 100} pés` : "";
    let tipo = "", cor = "#2980b9", icone = "☁️";
    for (const [cod, nome] of Object.entries(TIPO_NUVEM))
      if (p.endsWith(cod)) { tipo = ` — ${nome}`; cor = "#c0392b"; icone = "⛈️"; }
    return L(`${NUVENS[p.slice(0, 3)]}${base}${tipo}`, icone, cor);
  }

  function visib(p) {
    if (!(dig(p) && p.length === 4)) return null;
    const n = parseInt(p, 10);
    return L(`Visibilidade: ${p === "9999" ? "10 km ou mais" : n + " metros"}`, "👁️",
             p === "9999" || n >= 5000 ? "#27ae60" : "#e67e22");
  }

  function decodificar(raw) {
    if (!raw) return [];
    const out = [];
    for (const p of raw.replace(/=/g, "").split(/\s+/).filter(Boolean)) {
      let r = null;
      if (!out.length && p.length === 4 && /^[A-Z]+$/i.test(p)) r = L(`Estação: ${p}`, "📍");
      else if (p.endsWith("Z") && p.length === 7 && dig(p.slice(0, 6)))
        r = L(`Observação: dia ${p.slice(0, 2)}, ${p.slice(2, 4)}:${p.slice(4, 6)} UTC`, "🕒");
      else if ((r = vento(p))) {}
      else if (p.length === 7 && p[3] === "V" && dig(p.replace("V", "")))
        r = L(`Direção do vento variando entre ${p.slice(0, 3)}° e ${p.slice(4)}°`, "🧭", "#16a085");
      else if (p.includes("/") && (/\d/.test(p[0]) || p[0] === "M") && p.length <= 7) {
        const s = p.split("/");
        if (s.length === 2) {
          const conv = x => x.startsWith("M") ? "-" + x.slice(1) : x;
          r = L(`Temperatura: ${conv(s[0])}°C | Ponto de orvalho: ${conv(s[1])}°C`, "🌡️", "#e67e22");
        }
      }
      else if (p.startsWith("Q") && dig(p.slice(1))) r = L(`Pressão (QNH): ${p.slice(1)} hPa`, "📊", "#8e44ad");
      else if (p.startsWith("A") && dig(p.slice(1)) && p.length === 5)
        r = L(`Pressão: ${p.slice(1, 3)}.${p.slice(3)} inHg`, "📊", "#8e44ad");
      else if (p === "CAVOK")
        r = L("CAVOK: visibilidade ≥10 km, sem nuvens baixas nem tempo significativo", "☀️", "#27ae60");
      else if (p === "NOSIG") r = L("NOSIG: sem mudança significativa prevista", "✅", "#27ae60");
      else if ((r = nuvem(p))) {}
      else if (p.startsWith("VV")) {
        const alt = p.slice(2);
        r = L(`Céu obscurecido${dig(alt) ? ` a ${parseInt(alt, 10) * 100} pés` : ""}`, "🌫️", "#7f8c8d");
      }
      else if ((r = visib(p))) {}
      else if (p.endsWith("SM"))
        r = L(`Visibilidade: ${p.replace("SM", "")} milhas terrestres`, "👁️", "#27ae60");
      else r = fenomeno(p);
      if (r) out.push(r);
    }
    return out;
  }

  function resumo(raw) {
    if (!raw) return null;
    const t = raw.toUpperCase(), partes = t.split(/\s+/);
    if (["TS", "GR", "FC", "SS", "DS", "+SN", "VA"].some(g => t.includes(g)))
      return { texto: "CONDIÇÕES ADVERSAS", cor: "#c0392b", icone: "⛈️" };
    const baixaVis = partes.some(p => dig(p) && p.length === 4 && parseInt(p, 10) < 5000);
    const rajada = partes.some(p => p.includes("G") && p.endsWith("KT"));
    if (t.includes("+RA") || t.includes("FG") || t.includes("SH") || baixaVis || rajada)
      return { texto: "CONDIÇÕES DE ATENÇÃO", cor: "#e67e22", icone: "🌧️" };
    if (["RA", "DZ", "BR", "HZ", "BKN", "OVC"].some(x => t.includes(x)))
      return { texto: "CONDIÇÕES MODERADAS", cor: "#f39c12", icone: "🌥️" };
    return { texto: "CONDIÇÕES BOAS", cor: "#27ae60", icone: "☀️" };
  }

  function periodo(t) {
    if (t.includes("/") && t.length === 9) {
      const [i, f] = t.split("/");
      return `do dia ${i.slice(0, 2)} às ${i.slice(2)}h até dia ${f.slice(0, 2)} às ${f.slice(2)}h UTC`;
    }
    if (t.length === 6 && dig(t)) return `dia ${t.slice(0, 2)} às ${t.slice(2, 4)}:${t.slice(4)} UTC`;
    return null;
  }

  function grupoTaf(p) {
    return vento(p) || visib(p)
      || (p.endsWith("SM") ? L(`Visibilidade: ${p.replace("SM", "")} milhas`, "👁️", "#27ae60") : null)
      || (p === "CAVOK" ? L("CAVOK: visibilidade e teto excelentes", "☀️", "#27ae60") : null)
      || nuvem(p) || fenomeno(p);
  }

  function decodificarTaf(raw) {
    if (!raw) return [];
    const blocos = [];
    let at = { titulo: "Previsão principal", icone: "📋", cor: "#34495e", periodo: "", itens: [] };
    for (const t of raw.replace(/=/g, "").split(/\s+/).filter(Boolean)) {
      const ch = t === "PROB30" || t === "PROB40" ? t
        : t.startsWith("BECMG") || t.startsWith("TEMPO") ? t.slice(0, 5)
        : t.startsWith("FM") ? "FM" : null;
      if (ch && MUDANCA[ch]) {
        blocos.push(at);
        const [titulo, icone, cor] = MUDANCA[ch];
        at = { titulo, icone, cor, periodo: ch === "FM" ? (periodo(t.slice(2)) || "") : "", itens: [] };
        continue;
      }
      const per = periodo(t);
      if (per && !at.itens.length) { at.periodo = per; continue; }
      const it = grupoTaf(t);
      if (it) at.itens.push(it);
    }
    blocos.push(at);
    return blocos.filter(b => b.itens.length || b.periodo);
  }

  window.Metar = { decodificar, resumo, decodificarTaf };
})();
