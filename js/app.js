"use strict";
const OFFICIAL = {};
const revenueRoots = ["tax", "incentives", "social", "other"],
  expenseRoots = ["benefits", "payroll", "mandatory", "executive"];
const ROOTS = [...revenueRoots, "transfer", ...expenseRoots];
const nodes = Object.fromEntries(
  ROWS.map((r) => [r.k, { ...r, children: [] }]),
);
ROWS.forEach((r) => {
  if (r.p) nodes[r.p].children.push(r.k);
});
// Estado compartilhado pelos controles, pelos dois gráficos e pelo simulador.
let debtType = "net",
  horizon = 10;
const macro = { growth: 2, inflation: 4, interest: null };
// O link entre o painel e a metodologia preserva a língua escolhida.
const requestedLang = new URLSearchParams(location.search).get("lang");
let lang = ["pt", "en", "hu"].includes(requestedLang) ? requestedLang : "pt",
  view = "overview",
  mode = "essential",
  periodType = "ytd",
  periodEnd = DATES.length - 1,
  periodChosen = false,
  historyMetric = "balance",
  historyPrices = "nominal";
const expanded = new Set(),
  changes = {},
  sharing = { ir: 0, ipi: 0 };
const $ = (id) => document.getElementById(id),
  t = (k) => nodes[k]?.[lang] || I[lang][k] || k;
const num = (v, d = 1) =>
  v.toLocaleString({ pt: "pt-BR", en: "en-US", hu: "hu-HU" }[lang], {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
const b = (v) => num(v / 1000);
const money = (v) =>
  (v < -0.00001 ? "−" : "") +
  "R$ " +
  num(Math.abs(v) / 1000) +
  " " +
  (lang === "pt" ? "bi" : lang === "hu" ? "mrd" : "B");
const signed = (v) => (v > 0.00001 ? "+" : "") + money(v);
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const sum = (a) => a.reduce((s, r) => s + r[1], 0);
const active = () =>
  Object.values(changes).some((v) => v !== 0) ||
  Object.values(sharing).some((v) => v !== 0) ||
  macro.growth !== 2 ||
  macro.inflation !== 4 ||
  macro.interest !== null;
const isAdjustable = (k) =>
  !nodes[k].children.length && !nodes[k].round && nodes[k].v > 0;
function baseCalc(k) {
  const n = nodes[k];
  return n.children.length
    ? n.v + n.children.reduce((a, c) => a + baseCalc(c) - nodes[c].v, 0)
    : n.v * (1 + (isAdjustable(k) ? changes[k] || 0 : 0) / 100);
}
function calculate() {
  const shareDelta = ["ir", "ipi"].reduce(
    (s, k) => s + ((baseCalc(k) - nodes[k].v) * sharing[k]) / 100,
    0,
  );
  const values = {};
  function calc(k) {
    const n = nodes[k];
    let v = n.children.length
      ? n.v + n.children.reduce((s, c) => s + calc(c) - nodes[c].v, 0)
      : baseCalc(k);
    if (k === "fpm") v += shareDelta;
    values[k] = v;
    return v;
  }
  ROOTS.forEach(calc);
  const gross = revenueRoots.reduce((s, k) => s + values[k], 0),
    transfer = values.transfer,
    expense = expenseRoots.reduce((s, k) => s + values[k], 0),
    net = gross - transfer,
    balance = net - expense;
  const finance = FiscalModel.reconcile(
    selectedIndices().map((i) => DATES[i]),
    OFFICIAL.balance,
    balance,
  );
  return { values, gross, transfer, expense, net, balance, ...finance };
}

const monthsBack = (i, n) => Array.from({ length: n }, (_, j) => i - n + 1 + j);
function indicesFor(kind, i) {
  if (kind === "month") return [i];
  if (kind === "ltm") return i >= 11 ? monthsBack(i, 12) : null;
  if (kind === "year")
    return DATES[i].endsWith("-12") && i >= 11 ? monthsBack(i, 12) : null;
  return monthsBack(i, Number(DATES[i].slice(5)));
}
function selectedIndices() {
  return indicesFor(periodType, periodEnd);
}
function aggregate(series, idx) {
  return idx && idx.every((i) => typeof series[i] === "number")
    ? idx.reduce((a, i) => a + series[i], 0)
    : null;
}
function dateLabel(i) {
  return new Date(DATES[i] + "-15T12:00:00").toLocaleDateString(
    { pt: "pt-BR", en: "en-US", hu: "hu-HU" }[lang],
    { month: "short", year: "numeric" },
  );
}
function rangeLabel() {
  let idx = selectedIndices();
  return idx.length === 1
    ? dateLabel(idx[0])
    : dateLabel(idx[0]) + " – " + dateLabel(idx.at(-1));
}
function eligibleEnds() {
  return DATES.map((_, i) => i).filter(
    (i) => indicesFor(periodType, i) !== null,
  );
}
function options(el, items, value) {
  el.innerHTML = items
    .map(([k, n]) => '<option value="' + esc(k) + '">' + esc(n) + "</option>")
    .join("");
  el.value = String(value);
}
function selectPeriod(p, i) {
  periodType = p;
  let eligible = eligibleEnds();
  periodEnd = eligible.includes(i) ? i : eligible.at(-1);
  const idx = selectedIndices();
  for (const r of ROWS) nodes[r.k].v = aggregate(r.series, idx);
  for (const [k, v] of Object.entries(TOTALS)) OFFICIAL[k] = aggregate(v, idx);
  periodUI();
  buildSliders();
  renderHistory();
  render();
}
function periodUI() {
  options(
    $("periodType"),
    ["month", "ytd", "ltm", "year"].map((k) => [k, t(k)]),
    periodType,
  );
  options(
    $("periodEnd"),
    eligibleEnds()
      .slice()
      .reverse()
      .map((i) => [
        i,
        periodType === "year" ? DATES[i].slice(0, 4) : dateLabel(i),
      ]),
    periodEnd,
  );
  $("referencePeriod").textContent = rangeLabel() + " · " + t("periodText");
  $("referenceDates").textContent =
    rangeLabel() +
    " · " +
    selectedIndices().length +
    " " +
    (lang === "pt"
      ? selectedIndices().length === 1
        ? "mês"
        : "meses"
      : lang === "hu"
        ? "hónap"
        : selectedIndices().length === 1
          ? "month"
          : "months");
  $("gaugePeriod").textContent = rangeLabel() + " · " + t(periodType);
}
const essentials = {
  revenue: [
    "ir",
    "ii",
    "ipi",
    "iof",
    "cofins",
    "pis",
    "csll",
    "social",
    "other",
  ],
  expenses: [
    "benefits",
    "payroll",
    "bolsa",
    "bpc",
    "fundeb",
    "unemployment",
    "healthM",
    "healthD",
    "educationM",
    "educationD",
    "discretionary",
  ],
};
// Discretionary is kept in advanced instead of overlapping the two essential discretionary subitems.
essentials.expenses = essentials.expenses.filter((k) => k !== "discretionary");
function leaves(k) {
  return nodes[k].children.length ? nodes[k].children.flatMap(leaves) : [k];
}
function editableLeaves(k) {
  return leaves(k).filter(isAdjustable);
}
function groupPercent(k) {
  let a = editableLeaves(k),
    base = a.reduce((s, c) => s + nodes[c].v, 0);
  return base
    ? a.reduce((s, c) => s + nodes[c].v * (changes[c] || 0), 0) / base
    : 0;
}
function setGroup(k, v) {
  editableLeaves(k).forEach((c) => (changes[c] = v));
}

function card(id, baseId, value, baseline) {
  $(id).textContent = money(value);
  $(baseId).textContent =
    t("base") +
    ": " +
    money(baseline) +
    (active() ? " · " + t("difference") + ": " + signed(value - baseline) : "");
}
function renderCards(s) {
  card("net", "netbase", s.net, OFFICIAL.net);
  card("expense", "expensebase", s.expense, OFFICIAL.expense);
  card("balance", "balancebase", s.balance, OFFICIAL.balance);
  $("balance").className = "value " + (s.balance < 0 ? "red" : "green");
  card("nominalBalance", "nominalBase", s.nominal, s.officialNominal);
  $("nominalBalance").className = "value " + (s.nominal < 0 ? "red" : "green");
  const sim = active();
  document.body.classList.toggle("scenario-mode", sim);
  $("status").textContent = t(sim ? "scenario" : "official");
  $("status").className = "status" + (sim ? " sim" : "");
  $("scenarioBanner").hidden = !sim;
  document.querySelector("[data-t=scenarioNote]").textContent =
    t("scenarioNote") + " " + t("periodApplied");
  $("gaugeReset").hidden = !sim;
  $("gaugeTitle").textContent = t(sim ? "gaugeSim" : "gaugeOfficial");
  $("gaugeMode").textContent = t(sim ? "scenarioWarning" : "noChange");
}
function flatten(keys, values) {
  return keys.flatMap((k) =>
    expanded.has(k) && nodes[k].children.length
      ? flatten(nodes[k].children, values)
      : [[k, values[k]]],
  );
}
function toggle(k) {
  if (expanded.has(k)) {
    expanded.delete(k);
    for (const a of [...expanded]) {
      let p = nodes[a].p;
      while (p) {
        if (p === k) {
          expanded.delete(a);
          break;
        }
        p = nodes[p].p;
      }
    }
  } else expanded.add(k);
  render();
}
// Sankey RTN: fluxo primário + juros e conciliação do BCB; sem amortização.
function draw(s) {
  $("fiscalCards").hidden = false;
  $("flowSubtitle").textContent =
    (active() ? t("scenarioWarning") + " · " : "") + t("flowHelp");
  $("flowNote").textContent = t("flowNote");
  let rawL = flatten(revenueRoots, s.values),
    rawR = flatten(["transfer", ...expenseRoots], s.values);
  rawL.push(["methodGap", s.bridge]);
  rawR.push(["nominalInterest", s.interest]);
  if (s.nominal < -0.00001) rawL.push(["deficit", -s.nominal]);
  if (s.nominal > 0.00001) rawR.push(["surplus", s.nominal]);
  let left = rawL
    .filter((x) => x[1] > 1e-6)
    .map((x) => [...x, false])
    .concat(rawR.filter((x) => x[1] < -1e-6).map(([k, v]) => [k, -v, true]));
  let right = rawR
    .filter((x) => x[1] > 1e-6)
    .map((x) => [...x, false])
    .concat(rawL.filter((x) => x[1] < -1e-6).map(([k, v]) => [k, -v, true]));
  const total = Math.max(sum(left), sum(right)),
    gap = 29,
    H = Math.max(520, 230 + Math.max(left.length, right.length) * gap),
    scale = (H - 100 - (Math.max(left.length, right.length) - 1) * gap) / total,
    cy = 50 + (H - 90 - total * scale) / 2;
  let svg = `<text x="10" y="22" fill="#157e66" font-weight="700" font-size="14">${t("resources")}</text><text x="1090" y="22" text-anchor="end" fill="#a66b31" font-weight="700" font-size="14">${t("allocation")}</text><text x="550" y="22" text-anchor="middle" fill="#647789" font-size="12">${t("billion")}</text>`;
  function side(items, L) {
    let y = 50 + (H - 90 - total * scale - (items.length - 1) * gap) / 2,
      mid = cy;
    items.forEach(([k, v, offset], i) => {
      const h = v * scale,
        col = offset
          ? "#8b7195"
          : k === "deficit"
            ? "#b54747"
            : k === "transfer"
              ? "#8295a7"
              : k === "nominalInterest"
                ? "#a45343"
                : k === "methodGap"
                  ? "#8b7195"
                  : L || k === "surplus"
                    ? "#159579"
                    : "#b67a36",
        action = nodes[k]?.children.length ? k : "",
        label = (offset ? t("offset") + ": " : "") + t(k),
        short = label.length > 34 ? label.slice(0, 32) + "…" : label,
        ly = y + h / 2;
      let path = L
        ? `M 249 ${y} C 360 ${y},415 ${mid},535 ${mid} L 535 ${mid + h} C 415 ${mid + h},360 ${y + h},249 ${y + h} Z`
        : `M 565 ${mid} C 665 ${mid},755 ${y},851 ${y} L 851 ${y + h} C 755 ${y + h},665 ${mid + h},565 ${mid + h} Z`;
      svg += `<g ${action ? `class="interactive" tabindex="0" role="button" data-action="${action}" aria-expanded="false" aria-label="${esc(label)}"` : ""}><title>${esc(label)}: ${offset ? "−" : ""}${b(v)} ${t("billion")}</title>${action ? `<rect x="${L ? 0 : 851}" y="${ly - 14}" width="249" height="28" fill="transparent"/>` : ""}<path class="flow" d="${path}" fill="${col}" opacity="${i % 2 ? 0.3 : 0.44}"/><rect x="${L ? 235 : 851}" y="${y}" width="14" height="${Math.max(h, 0.3)}" rx="2" fill="${col}"/><text x="${L ? 224 : 876}" y="${ly - 3}" text-anchor="${L ? "end" : "start"}" fill="#213c4c" font-size="${short.length > 30 ? 11.5 : 14}" font-weight="600">${esc(short)}${action ? " +" : ""}</text><text x="${L ? 224 : 876}" y="${ly + 12}" text-anchor="${L ? "end" : "start"}" font-size="14" fill="${col}">${offset ? "−" : ""}${b(v)}</text></g>`;
      y += h + gap;
      mid += h;
    });
  }
  side(left, true);
  side(right, false);
  svg += `<rect x="535" y="${cy}" width="30" height="${total * scale}" rx="3" fill="#173d53"/><rect x="478" y="${cy + (total * scale) / 2 - 29}" width="144" height="58" rx="7" fill="#173d53"/><text x="550" y="${cy + (total * scale) / 2 - 7}" text-anchor="middle" fill="white" font-size="11" font-weight="700">${t("central")}</text><text x="550" y="${cy + (total * scale) / 2 + 15}" text-anchor="middle" fill="white" font-size="18" font-weight="700">${b(total)}</text>`;
  $("chart").setAttribute("viewBox", `0 0 1100 ${H}`);
  $("chart").innerHTML = svg;
  $("chart")
    .querySelectorAll("[data-action]")
    .forEach((el) => {
      const fn = () => toggle(el.dataset.action);
      el.onclick = fn;
      el.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          fn();
        }
      };
    });
  $("collapseAll").hidden = !expanded.size;
  $("groupControls").innerHTML = expanded.size
    ? `<span class="muted">${t("expandedGroups")}</span>` +
      [...expanded]
        .map(
          (k) =>
            `<button class="open-group" data-collapse="${k}" aria-expanded="true">− ${esc(t(k))}</button>`,
        )
        .join("")
    : "";
  $("groupControls")
    .querySelectorAll("[data-collapse]")
    .forEach((el) => (el.onclick = () => toggle(el.dataset.collapse)));
}
function makeSlider(k, v, isShare = false) {
  const id = (isShare ? "share-" : "change-") + k;
  return `<div class="slider-row" id="row-${id}"><div class="slider-head"><label for="${id}">${esc(t(isShare ? (k === "ir" ? "shareIR" : "shareIPI") : k))}</label><output id="${id}-value" for="${id}"></output></div><input type="range" id="${id}" min="${isShare ? 0 : -30}" max="${isShare ? 100 : 30}" step="${isShare ? 1 : 0.5}" value="${isShare ? sharing[k] : changes[k] || 0}"><div class="slider-caption"><span>${isShare ? "0%" : t("base") + ": " + money(v)}</span><strong id="${id}-note"></strong></div></div>`;
}
function tree(k, openSet) {
  const n = nodes[k];
  if (n.round) return "";
  if (n.children.length)
    return `<details class="tree-group" data-group="${k}" ${openSet.has(k) ? "open" : ""}><summary>${esc(t(k))}<b id="group-${k}">${money(n.v)}</b></summary><div class="tree-inner">${n.children.map((c) => tree(c, openSet)).join("")}</div></details>`;
  if (!isAdjustable(k))
    return `<div class="row-zero">${esc(t(k))} · ${money(n.v)} · ${t("noSlider")}</div>`;
  return makeSlider(k, n.v);
}
let slidersBuilt = false,
  savedGroups = new Set([
    "tax",
    "executive",
    "flowControlled",
    "discretionary",
  ]);
function buildSliders() {
  if (document.querySelector(".tree-group"))
    savedGroups = new Set(
      [...document.querySelectorAll(".tree-group[open]")].map(
        (e) => e.dataset.group,
      ),
    );
  $("advancedControls").hidden = mode !== "advanced";
  $("simModeNote").textContent = t(
    mode === "essential" ? "essentialNote" : "advancedNote",
  );
  $("essential").setAttribute("aria-pressed", mode === "essential");
  $("advanced").setAttribute("aria-pressed", mode === "advanced");
  if (mode === "essential") {
    $("taxSliders").innerHTML = essentials.revenue
      .filter((k) => editableLeaves(k).length)
      .map((k) => makeSlider(k, nodes[k].v))
      .join("");
    $("expenseSliders").innerHTML = essentials.expenses
      .filter((k) => editableLeaves(k).length)
      .map((k) => makeSlider(k, nodes[k].v))
      .join("");
  } else {
    $("taxSliders").innerHTML = revenueRoots
      .map((k) => tree(k, savedGroups))
      .join("");
    $("expenseSliders").innerHTML = expenseRoots
      .map((k) => tree(k, savedGroups))
      .join("");
  }
  $("shareSliders").innerHTML = ["ir", "ipi"]
    .map((k) => makeSlider(k, 0, true))
    .join("");
  document.querySelectorAll('input[id^="change-"]').forEach((el) => {
    const k = el.id.slice(7);
    el.oninput = (e) => {
      periodChosen = true;
      setGroup(k, Number(e.target.value));
      render();
    };
  });
  ["ir", "ipi"].forEach(
    (k) =>
      ($("share-" + k).oninput = (e) => {
        periodChosen = true;
        sharing[k] = Number(e.target.value);
        render();
      }),
  );
  slidersBuilt = true;
}
function sliderValues(s) {
  Object.keys(nodes).forEach((k) => {
    const el = $("change-" + k);
    if (el) {
      const n = groupPercent(k);
      el.value = n;
      $("change-" + k + "-value").textContent =
        (n > 0 ? "+" : "") + num(n, 1) + "%";
      $("change-" + k + "-note").textContent = money(s.values[k]);
      $("row-change-" + k).classList.toggle(
        "changed",
        editableLeaves(k).some((c) => (changes[c] || 0) !== 0),
      );
    }
    const g = $("group-" + k);
    if (g) g.textContent = money(s.values[k]);
  });
  ["ir", "ipi"].forEach((k) => {
    const id = "share-" + k;
    $(id).value = sharing[k];
    $(id + "-value").textContent = sharing[k] + "%";
    $(id + "-note").textContent = "100%";
    $("row-" + id).classList.toggle("changed", sharing[k] !== 0);
  });
  const impact = [
    ["grossChange", s.gross - OFFICIAL.gross],
    ["transferChange", s.transfer - OFFICIAL.transfer],
    ["netChange", s.net - OFFICIAL.net],
    ["expenseChange", s.expense - OFFICIAL.expense],
    ["balanceChange", s.balance - OFFICIAL.balance],
  ];
  $("impact").innerHTML = impact
    .map(
      ([k, v]) =>
        `<div class="summary-line"><span>${t(k)}</span><b>${signed(Math.abs(v) < 0.00001 ? 0 : v)}</b></div>`,
    )
    .join("");
}
function renderHistory() {
  options(
    $("historyMetric"),
    Object.keys(HIST).map((k) => [k, t(k)]),
    historyMetric,
  );
  options(
    $("historyPrices"),
    ["nominal", "real"].map((k) => [k, t(k)]),
    historyPrices,
  );
  let series = HIST[historyMetric][historyPrices],
    points = [];
  for (let i = 0; i < DATES.length; i++) {
    let idx = indicesFor(periodType, i);
    if (idx) {
      let v = aggregate(series, idx);
      if (v !== null) points.push({ i, v: v / 1000 });
    }
  }
  const W = 1000,
    H = 280,
    L = 72,
    R = 984,
    T = 18,
    B = 235,
    values = points.map((p) => p.v),
    lo = Math.min(0, ...values),
    hi = Math.max(0, ...values),
    pad = (hi - lo) * 0.08 || 1,
    min = lo - pad,
    max = hi + pad,
    x = (i) => L + ((R - L) * i) / Math.max(1, DATES.length - 1),
    y = (v) => B - ((v - min) / (max - min)) * (B - T);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t(historyMetric))}"><title>${esc(t(historyMetric) + " · " + t(periodType) + " · " + t(historyPrices))}</title>`;
  for (let i = 0; i < 5; i++) {
    let v = min + ((max - min) * i) / 4,
      py = y(v);
    svg += `<line x1="${L}" x2="${R}" y1="${py}" y2="${py}" stroke="#dce5e9"/><text x="${L - 9}" y="${py + 4}" text-anchor="end" font-size="11" fill="#647789">${num(v, 0)}</text>`;
  }
  svg += `<line x1="${L}" x2="${R}" y1="${y(0)}" y2="${y(0)}" stroke="#8295a7" stroke-dasharray="4 4"/>`;
  for (let i = 0; i < DATES.length; i += 12)
    svg += `<text x="${x(i)}" y="256" text-anchor="middle" font-size="11" fill="#647789">${DATES[i].slice(0, 4)}</text>`;
  svg += `<path d="${points.map((p, i) => (i ? "L" : "M") + x(p.i) + " " + y(p.v)).join(" ")}" fill="none" stroke="#157e66" stroke-width="2.5" stroke-linejoin="round"/>`;
  for (const p of points)
    svg += `<circle cx="${x(p.i)}" cy="${y(p.v)}" r="${p.i === periodEnd ? 5 : 3}" fill="${p.i === periodEnd ? "#173d53" : "#157e66"}"><title>${esc(dateLabel(p.i))} · ${num(p.v)} ${t("billion")}</title></circle>`;
  let selected = points.find((p) => p.i === periodEnd);
  $("historyPlot").innerHTML = svg + "</svg>";
  $("historyUnit").textContent =
    t("billion") + " · " + t(historyPrices) + " · " + t(periodType);
  $("historyLatest").textContent = selected
    ? dateLabel(selected.i) + ": " + money(selected.v * 1000)
    : "n.d.";
}

function renderGauge(s) {
  const value = s.balance / 1000;
  const bound = Math.max(100, Math.ceil(Math.abs(value) / 100) * 100);
  const pos = 50 + (50 * value) / bound;
  const color =
    value < 0 ? "var(--red)" : value > 0 ? "var(--green)" : "var(--navy)";
  $("gaugeValue").textContent = money(s.balance);
  $("gaugeValue").style.color = color;
  $("gaugeMarker").style.left = pos + "%";
  $("gaugeMarker").style.color = color;
  $("gaugeFill").style.left = Math.min(50, pos) + "%";
  $("gaugeFill").style.width = Math.abs(pos - 50) + "%";
  $("gaugeFill").style.background = color;
  $("gaugeMin").textContent = "−" + num(bound, 0) + " " + t("billion");
  $("gaugeMax").textContent = "+" + num(bound, 0) + " " + t("billion");
  const delta = s.balance - OFFICIAL.balance;
  $("gaugeDelta").textContent =
    t("base") +
    ": " +
    money(OFFICIAL.balance) +
    " · " +
    t("difference") +
    ": " +
    signed(Math.abs(delta) < 0.00001 ? 0 : delta) +
    " · " +
    t("nominalBalance") +
    ": " +
    signed(s.nominal);
  $("gaugeTrack").setAttribute("aria-valuemin", -bound);
  $("gaugeTrack").setAttribute("aria-valuemax", bound);
  $("gaugeTrack").setAttribute("aria-valuenow", value);
  $("gaugeTrack").setAttribute("aria-valuetext", money(s.balance));
}

function render() {
  const s = calculate();
  renderCards(s);
  renderGauge(s);
  renderDebt();
  draw(s);
  sliderValues(s);
  renderMacro();
  renderIndicators();
  syncDebtControls();
}

function translate() {
  document.documentElement.lang = { pt: "pt-BR", en: "en", hu: "hu" }[lang];
  $("methodologyLink").href = "metodologia.html?lang=" + lang;
  document
    .querySelectorAll("[data-t]")
    .forEach((el) => (el.textContent = t(el.dataset.t)));
  for (let k of ["pt", "en", "hu"])
    $(k).setAttribute("aria-pressed", lang === k);
  periodUI();
  buildSliders();
  renderHistory();
  render();
}
function show(v) {
  view = v;
  $("overview").hidden = false;
  $("simulator").hidden = v !== "simulator";
  document.body.classList.toggle("simulation-on", v === "simulator");
  document
    .querySelectorAll("[data-view]")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === v));
  if (v === "simulator") {
    debtType = "net";
  }
  if (!periodChosen && !active())
    selectPeriod(v === "simulator" ? "ltm" : "ytd", DATES.length - 1);
  else render();
}
function reset() {
  Object.keys(changes).forEach((k) => delete changes[k]);
  sharing.ir = sharing.ipi = 0;
  macro.growth = 2;
  macro.inflation = 4;
  macro.interest = null;
  render();
}
for (const k of ["pt", "en", "hu"])
  $(k).onclick = () => {
    lang = k;
    translate();
  };
for (const k of ["essential", "advanced"])
  $(k).onclick = () => {
    mode = k;
    if (k === "advanced") {
      expanded.add("tax");
      expanded.add("executive");
    } else expanded.clear();
    buildSliders();
    render();
  };
$("periodType").onchange = (e) => {
  periodChosen = true;
  selectPeriod(e.target.value, periodEnd);
};
$("periodEnd").onchange = (e) => {
  periodChosen = true;
  selectPeriod(periodType, Number(e.target.value));
};
$("historyMetric").onchange = (e) => {
  historyMetric = e.target.value;
  renderHistory();
};
$("historyPrices").onchange = (e) => {
  historyPrices = e.target.value;
  renderHistory();
};
document
  .querySelectorAll("[data-view]")
  .forEach((b) => (b.onclick = () => show(b.dataset.view)));
$("collapseAll").onclick = () => {
  expanded.clear();
  render();
};
$("reset").onclick = reset;
$("gaugeReset").onclick = reset;
$("openGroups").onclick = () =>
  document.querySelectorAll(".tree-group").forEach((e) => (e.open = true));
$("closeGroups").onclick = () =>
  document.querySelectorAll(".tree-group").forEach((e) => (e.open = false));

/* ------------------------- NOVAS VISUALIZAÇÕES ------------------------- */

// A dívida bruta fica disponível somente para consulta histórica.
function syncDebtControls() {
  const simulate = view === "simulator" || active();
  if (simulate) debtType = "net";
  $("debtType").value = debtType;
  $("debtType").disabled = simulate;
}

// Gráfico de dívida: série observada oficial, com projeções anuais tracejadas.
function currentAnchor() {
  return FiscalModel.anchor(DATES[periodEnd], changes, sharing);
}

function forecastSet() {
  const a = currentAnchor();
  if (!a) return null;
  const defaults = { growth: 2, inflation: 4, interest: a.effectiveCost };
  const inputs = {
    growth: macro.growth,
    inflation: macro.inflation,
    interest: macro.interest ?? a.effectiveCost,
  };
  return {
    a,
    inputs,
    defaults,
    base: FiscalModel.project(a, defaults, horizon, false),
    scenario: FiscalModel.project(a, inputs, horizon, true),
  };
}

function renderDebt() {
  const sim = view === "simulator" || active();
  if (sim) debtType = "net";
  const key =
    debtType === "net"
      ? "divida_liquida_pct_pib_4503"
      : "divida_bruta_gg_pct_pib_13762";
  const end = DATES[periodEnd];
  const actual = BCB_MONTHLY.filter(
    (r) => r.mes <= end && Number.isFinite(r[key]),
  );
  const last = actual.at(-1);
  $("debtSubtitle").textContent =
    t(debtType === "net" ? "debtNet" : "debtGross") + " · " + t("pctGDP");
  $("debtLabel").textContent = t("debtReference");
  $("debtCurrent").textContent = last ? num(last[key], 2) + "%" : "—";
  $("debtDate").textContent = last
    ? dateLabel(periodEnd) +
      (debtType === "net"
        ? " · " + money(last.divida_liquida_milhoes_4468)
        : "")
    : "—";
  const set = sim ? forecastSet() : null;
  $("projectionSummary").hidden = !set;
  const legends = [["", t("debtHistory")]];
  if (set) {
    const v = set.scenario.values.at(-1),
      base = set.base.values.at(-1);
    $("projectionDate").textContent =
      t("projectionEnd") + " · " + (Number(end.slice(0, 4)) + horizon);
    $("projectionValue").textContent = num(v, 1) + "%";
    $("projectionDelta").textContent =
      t("projectionChange") +
      ": " +
      (v - base > 0 ? "+" : "") +
      num(v - base, 1) +
      " p.p.";
    legends.push(["dashed", t("baseProjection")]);
    if (active()) legends.push(["scenario", t("yourProjection")]);
  }
  $("debtLegend").innerHTML = legends
    .map(
      ([style, name]) =>
        '<span class="legend-item"><i class="legend-line ' +
        style +
        '"></i>' +
        esc(name) +
        "</span>",
    )
    .join("");
  $("debtNote").textContent = sim
    ? set
      ? t("debtSimNote")
      : t("insufficient")
    : t("debtNote") + " " + t("noProjection");
  if (!last) {
    $("debtPlot").textContent = "—";
    return;
  }
  const W = 640,
    H = 320,
    L = 55,
    R = 615,
    T = 14,
    B = 277;
  const months = actual.length - 1 + (set ? horizon * 12 : 0);
  const vals = actual
    .map((r) => r[key])
    .concat(set ? [...set.base.values, ...set.scenario.values] : []);
  const min = Math.floor((Math.min(...vals) - 3) / 10) * 10,
    max = Math.ceil((Math.max(...vals) + 3) / 10) * 10;
  const x = (i) => L + ((R - L) * i) / Math.max(1, months),
    y = (v) => B - ((v - min) / (max - min)) * (B - T);
  let svg =
    '<svg viewBox="0 0 ' +
    W +
    " " +
    H +
    '" role="img" aria-label="' +
    esc(t("debtTitle")) +
    '">';
  for (let j = 0; j <= 5; j++) {
    const v = min + ((max - min) * j) / 5;
    svg +=
      '<line x1="' +
      L +
      '" x2="' +
      R +
      '" y1="' +
      y(v) +
      '" y2="' +
      y(v) +
      '" stroke="#dce5e9"/><text x="' +
      (L - 8) +
      '" y="' +
      (y(v) + 4) +
      '" text-anchor="end" fill="#647789" font-size="12">' +
      num(v, 0) +
      "%</text>";
  }
  if (set) {
    const split = x(actual.length - 1);
    svg +=
      '<rect x="' +
      split +
      '" y="' +
      T +
      '" width="' +
      (R - split) +
      '" height="' +
      (B - T) +
      '" fill="#f5efe4" opacity=".5"/><line x1="' +
      split +
      '" x2="' +
      split +
      '" y1="' +
      T +
      '" y2="' +
      B +
      '" stroke="#b6a48b" stroke-dasharray="3 4"/>';
  }
  function path(values, indices, color, dash = "", width = 3) {
    return (
      '<path d="' +
      values
        .map((v, i) => (i ? "L" : "M") + " " + x(indices[i]) + " " + y(v))
        .join(" ") +
      '" stroke="' +
      color +
      '" stroke-width="' +
      width +
      '" stroke-dasharray="' +
      dash +
      '" stroke-linejoin="round" stroke-linecap="round" fill="none"/>'
    );
  }
  svg += path(
    actual.map((r) => r[key]),
    actual.map((_, i) => i),
    "#315d85",
  );
  const lastX = x(actual.length - 1);
  svg +=
    '<circle cx="' +
    lastX +
    '" cy="' +
    y(last[key]) +
    '" r="4.5" fill="#315d85"><title>' +
    esc(last.mes + " · " + num(last[key], 2) + "%") +
    "</title></circle>";
  // Ponto invisível por mês: valor oficial consultável ao passar o cursor.
  actual.forEach((r, i) => {
    svg +=
      '<circle cx="' +
      x(i) +
      '" cy="' +
      y(r[key]) +
      '" r="5" fill="transparent"><title>' +
      esc(r.mes + " · " + num(r[key], 2) + "%") +
      "</title></circle>";
  });
  const ticks = [{ i: 0, label: actual[0].mes.slice(0, 4) }];
  for (let i = 0; i < actual.length; i++) {
    if (
      i > 20 &&
      actual[i].mes.endsWith("-12") &&
      Number(actual[i].mes.slice(0, 4)) % 5 === 0 &&
      actual.length - i > 17
    )
      ticks.push({ i, label: actual[i].mes.slice(0, 4) });
  }
  ticks.push({ i: actual.length - 1, label: end.slice(0, 4) });
  if (set) {
    const forecastIndices = set.base.values.map(
      (_, i) => actual.length - 1 + i * 12,
    );
    svg += path(set.base.values, forecastIndices, "#94a2ad", "6 5", 2.5);
    if (active())
      svg += path(set.scenario.values, forecastIndices, "#b85b4c", "7 4", 3);
    const vals2 = active() ? set.scenario.values : set.base.values;
    vals2.forEach((v, i) => {
      if (i > 0)
        svg +=
          '<circle cx="' +
          x(forecastIndices[i]) +
          '" cy="' +
          y(v) +
          '" r="5" fill="transparent"><title>' +
          esc(Number(end.slice(0, 4)) + i + " · " + num(v, 2) + "%") +
          "</title></circle>";
    });
    ticks.push({ i: months, label: String(Number(end.slice(0, 4)) + horizon) });
  }
  for (const tick of ticks)
    svg +=
      '<text x="' +
      x(tick.i) +
      '" y="' +
      (B + 23) +
      '" font-size="12" fill="#647789" text-anchor="' +
      (tick.i === 0 ? "start" : tick.i === months ? "end" : "middle") +
      '">' +
      tick.label +
      "</text>";
  $("debtPlot").innerHTML = svg + "</svg>";
}

// Indicadores preservam suas datas próprias: nunca são reescritos por uma hipótese.
function renderIndicators() {
  $("indicators").innerHTML = INDICATORS.map((d) => {
    const val = d.id === "fx" ? "R$ " + num(d.valor, 4) : num(d.valor, 2) + "%";
    const source = d.id === "ctb" ? "STN · 2025" : d.fonte;
    return (
      '<article class="card"><div class="eyebrow">' +
      esc(t(d.id)) +
      '</div><div class="value">' +
      esc(val) +
      '</div><div class="muted">' +
      esc(t(d.id + "Note")) +
      " · " +
      esc(d.data_referencia) +
      '</div><a href="' +
      esc(d.url) +
      '" target="_blank" rel="noopener">' +
      esc(source) +
      "</a></article>"
    );
  }).join("");
}

// Controles macro apenas no modo Advanced. As linhas ficam sempre visíveis.
function renderMacro() {
  $("macroControls").hidden = mode !== "advanced";
  const set = forecastSet();
  const rate = set?.inputs.interest;
  $("macroGrowth").value = macro.growth;
  $("macroInflation").value = macro.inflation;
  $("macroGrowthValue").textContent = num(macro.growth, 2) + "%";
  $("macroInflationValue").textContent = num(macro.inflation, 2) + "%";
  $("macroInterest").disabled = !set;
  $("macroInterest").max = set
    ? Math.max(30, Math.ceil(rate || 0), Math.ceil(set.defaults.interest))
    : 30;
  if (set) $("macroInterest").value = rate;
  $("macroInterestValue").textContent = set ? num(rate, 2) + "%" : "—";
  $("horizon").value = String(horizon);
  $("macroResults").innerHTML = set
    ? [
        [t("macroGDP"), num(set.scenario.nominalGrowth, 2) + "%"],
        [t("macroPrimary"), num(set.scenario.primary, 2) + " " + t("pctGDP")],
        [
          t("stabilization"),
          num(set.scenario.stabilizer, 2) + " " + t("pctGDP"),
        ],
      ]
        .map(
          ([name, value]) =>
            '<div><span class="muted">' +
            esc(name) +
            "</span><br><strong>" +
            esc(value) +
            "</strong></div>",
        )
        .join("")
    : esc(t("insufficient"));
}

/* Controles da projeção; não alteram a base oficial. */
$("debtType").onchange = (e) => {
  debtType = e.target.value;
  render();
};
$("macroGrowth").oninput = (e) => {
  periodChosen = true;
  macro.growth = Number(e.target.value);
  render();
};
$("macroInflation").oninput = (e) => {
  periodChosen = true;
  macro.inflation = Number(e.target.value);
  render();
};
$("macroInterest").oninput = (e) => {
  periodChosen = true;
  macro.interest = Number(e.target.value);
  render();
};
$("horizon").onchange = (e) => {
  horizon = Number(e.target.value);
  render();
};

// Inicialização: período padrão acumulado no ano, sem hipóteses alteradas.
selectPeriod("ytd", DATES.length - 1);
translate();
show("overview");
