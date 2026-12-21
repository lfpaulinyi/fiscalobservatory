"use strict";

/* Idioma e auditoria da metodologia. Não modifica o modelo ou os dados. */
const methodText = {
  pt: {
    brand: "FINANÇAS PÚBLICAS · BRASIL",
    title: "Metodologia e fontes",
    back: "← Voltar ao painel",
    intro:
      "Como os dados fiscais são organizados, conciliados e usados nas simulações.",
    edition: "Versão 0.6 · Base fiscal: outubro de 2026",
    auditTitle: "7. Conferência dos valores de referência",
    auditNote:
      "A tabela demonstra a identidade contábil e sua conciliação com o BCB. A validação numérica não substitui a conferência da fonte original. Baixe as bases desta versão:",
    footer: "Projeto independente · dados públicos, sem vínculo institucional.",
    contact: "Contato:",
    fields: [
      "Receita primária total",
      "Transferências por repartição de receitas",
      "Receita primária líquida",
      "Despesas primárias",
      "Resultado primário RTN",
      "Ajuste RTN → BCB",
      "Resultado primário BCB",
      "Juros nominais BCB",
      "Resultado nominal calculado",
      "Resultado nominal oficial (SGS 4573)",
      "Diferença calculado − oficial",
    ],
    item: "Componente",
    value: "R$ milhões",
    period: "Acumulado no ano até",
  },
  en: {
    brand: "PUBLIC FINANCE · BRAZIL",
    title: "Methodology and sources",
    back: "← Back to dashboard",
    intro: "How fiscal data are organised, reconciled and used in simulations.",
    edition: "Version 0.6 · Fiscal data through October 2026",
    auditTitle: "7. Reference data reconciliation",
    auditNote:
      "The table demonstrates the accounting identity and reconciliation with the BCB. Numerical validation does not replace checking the original releases. Download this version's datasets:",
    footer: "Independent project · public data, no institutional affiliation.",
    contact: "Contact:",
    fields: [
      "Gross primary revenue",
      "Revenue-sharing transfers",
      "Net primary revenue",
      "Primary expenditure",
      "RTN primary balance",
      "RTN → BCB adjustment",
      "BCB primary balance",
      "BCB nominal interest",
      "Calculated nominal balance",
      "Official nominal balance (SGS 4573)",
      "Calculated − official",
    ],
    item: "Component",
    value: "BRL million",
    period: "Year to date through",
  },
  hu: {
    brand: "ÁLLAMHÁZTARTÁS · BRAZÍLIA",
    title: "Módszertan és források",
    back: "← Vissza a felületre",
    intro:
      "A költségvetési adatok rendszerezése, egyeztetése és felhasználása a szimulációban.",
    edition: "0.6 verzió · Költségvetési adatok: 2026. október",
    auditTitle: "7. A referenciaadatok egyeztetése",
    auditNote:
      "A táblázat bemutatja a számviteli azonosságot és a BCB-adatokkal való egyeztetést. A számszaki ellenőrzés nem helyettesíti az eredeti források ellenőrzését. Letölthető adatbázisok:",
    footer: "Független projekt · nyilvános adatok, intézményi kötődés nélkül.",
    contact: "Kapcsolat:",
    fields: [
      "Bruttó elsődleges bevétel",
      "Bevételmegosztási transzferek",
      "Nettó elsődleges bevétel",
      "Elsődleges kiadások",
      "RTN elsődleges egyenleg",
      "RTN → BCB korrekció",
      "BCB elsődleges egyenleg",
      "BCB nominális kamatok",
      "Számított nominális egyenleg",
      "Hivatalos nominális egyenleg (SGS 4573)",
      "Számított − hivatalos",
    ],
    item: "Tétel",
    value: "millió BRL",
    period: "Év elejétől",
  },
};
const locale = { pt: "pt-BR", en: "en", hu: "hu-HU" };

// Exemplo calculado automaticamente com o último ano disponível.
function audit(language) {
  const copy = methodText[language];
  const end = DATES.at(-1);
  const year = end.slice(0, 4);
  const indices = DATES.map((d, i) => (d.startsWith(year) ? i : -1)).filter(
    (i) => i >= 0,
  );
  const dates = indices.map((i) => DATES[i]);
  const total = (key) => indices.reduce((sum, i) => sum + TOTALS[key][i], 0);
  const gross = total("gross");
  const transfers = total("transfer");
  const net = total("net");
  const expenses = total("expense");
  const primary = total("balance");
  const finance = FiscalModel.reconcile(dates, primary, primary);
  const numbers = [
    gross,
    -transfers,
    net,
    -expenses,
    primary,
    finance.bridge,
    finance.primaryBCB,
    -finance.interest,
    finance.nominal,
    finance.officialNominal,
    finance.nominal - finance.officialNominal,
  ];
  const fmt = new Intl.NumberFormat(locale[language], {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const tbody = numbers
    .map(
      (v, i) =>
        '<tr class="' +
        (i === 8 ? "result" : [2, 4, 6, 9].includes(i) ? "subtotal" : "") +
        '"><td>' +
        copy.fields[i] +
        '</td><td class="numeric">' +
        fmt.format(Math.abs(v) < 0.005 ? 0 : v) +
        "</td></tr>",
    )
    .join("");
  document.getElementById("auditTable").innerHTML =
    '<table class="audit-table"><thead><tr><th scope="col">' +
    copy.item +
    '</th><th scope="col">' +
    copy.value +
    "</th></tr></thead><tbody>" +
    tbody +
    "</tbody></table>";
  const date = new Date(end + "-15T12:00:00").toLocaleDateString(
    locale[language],
    { month: "long", year: "numeric" },
  );
  document.getElementById("auditPeriod").textContent = copy.period + " " + date;
}
function setLanguage(language) {
  if (!methodText[language]) language = "pt";
  document.documentElement.lang = locale[language];
  document.title = methodText[language].title + " | Fiscal Observatory";
  for (const element of document.querySelectorAll("[data-language]"))
    element.hidden = element.dataset.language !== language;
  for (const element of document.querySelectorAll("[data-m]"))
    element.textContent = methodText[language][element.dataset.m];
  for (const element of document.querySelectorAll("[data-back]"))
    element.href = "index.html?lang=" + language;
  for (const key of ["pt", "en", "hu"])
    document
      .getElementById(key)
      .setAttribute("aria-pressed", String(key === language));
  audit(language);
}
for (const key of ["pt", "en", "hu"])
  document.getElementById(key).onclick = () => setLanguage(key);
setLanguage(new URLSearchParams(location.search).get("lang") || "pt");
