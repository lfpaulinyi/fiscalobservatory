"use strict";

/*
 * Modelo independente da interface.
 * Dinheiro: R$ milhões. Percentuais: pontos percentuais (não frações).
 * Juros nominais BCB são apropriados por competência; NFSP tem sinal de déficit.
 */
const FiscalModel = (() => {
  const monthly = new Map(BCB_MONTHLY.map((row) => [row.mes, row]));
  const bcbSum = (key, dates) => {
    const values = dates.map((date) => monthly.get(date)?.[key]);
    return values.every(Number.isFinite)
      ? values.reduce((a, b) => a + b, 0)
      : null;
  };

  // Concilia os fluxos observados acima da linha (RTN) e abaixo da linha (BCB).
  function reconcile(dates, rtnOfficialBalance, simulatedBalance) {
    const interest = bcbSum("juros_nominais_milhoes_4606", dates);
    const deficitPrimary = bcbSum("deficit_primario_milhoes_4639", dates);
    const deficitNominal = bcbSum("deficit_nominal_milhoes_4573", dates);
    if ([interest, deficitPrimary, deficitNominal].some((v) => v === null))
      return null;
    const bridge = -deficitPrimary - rtnOfficialBalance;
    return {
      interest,
      bridge,
      primaryBCB: -deficitPrimary + (simulatedBalance - rtnOfficialBalance),
      nominal: simulatedBalance + bridge - interest,
      officialNominal: -deficitNominal,
    };
  }

  // Calcula a variação de arrecadação/despesas para outro intervalo, sem
  // modificar os nós e controles do período exibido na tela.
  function annualChange(dates, changes, sharing) {
    if (dates.length !== 12) return null;
    const indices = dates.map((date) => DATES.indexOf(date));
    if (indices.some((i) => i < 0)) return null;
    const byId = Object.fromEntries(
      ROWS.map((r) => [r.k, { ...r, children: [] }]),
    );
    ROWS.forEach((r) => {
      if (r.p) byId[r.p].children.push(r.k);
    });
    const baseline = {};
    for (const r of ROWS) {
      if (!indices.every((i) => Number.isFinite(r.series[i]))) return null;
      baseline[r.k] = indices.reduce((a, i) => a + r.series[i], 0);
    }
    function delta(k) {
      const r = byId[k];
      return r.children.length
        ? r.children.reduce((a, c) => a + delta(c), 0)
        : !r.round && baseline[k] > 0
          ? (baseline[k] * (changes[k] || 0)) / 100
          : 0;
    }
    const transferDelta = ["ir", "ipi"].reduce(
      (sum, k) => sum + (delta(k) * (sharing[k] || 0)) / 100,
      0,
    );
    const grossDelta = ["tax", "incentives", "social", "other"].reduce(
      (sum, k) => sum + delta(k),
      0,
    );
    const expenseDelta = [
      "benefits",
      "payroll",
      "mandatory",
      "executive",
    ].reduce((sum, k) => sum + delta(k), 0);
    return {
      primaryDelta: grossDelta - transferDelta - expenseDelta,
      grossDelta,
      expenseDelta,
      transferDelta,
    };
  }

  // Faixa de exatamente 12 meses, independente do tipo de período no Sankey.
  function trailingDates(end) {
    const i = DATES.indexOf(end);
    return i >= 11 ? DATES.slice(i - 11, i + 1) : [];
  }

  function yearBefore(iso) {
    return Number(iso.slice(0, 4)) - 1 + iso.slice(4);
  }

  // Calibração observada: juros acumulados em 12 meses / estoque inicial.
  // Não confundir este coeficiente contábil simplificado com a meta Selic.
  function anchor(end, changes, sharing) {
    const row = monthly.get(end);
    const opening = monthly.get(yearBefore(end));
    const dates = trailingDates(end);
    if (!row || !opening || dates.length !== 12) return null;
    const annualInterest = bcbSum("juros_nominais_milhoes_4606", dates);
    const annualPrimary = bcbSum("deficit_primario_milhoes_4639", dates);
    const diff = annualChange(dates, changes, sharing);
    const gdp = row.pib_12m_milhoes_4382,
      debt = row.divida_liquida_milhoes_4468;
    if (
      !diff ||
      !Number.isFinite(annualInterest) ||
      !Number.isFinite(annualPrimary) ||
      !(gdp > 0) ||
      !(opening.divida_liquida_milhoes_4468 > 0)
    )
      return null;
    return {
      end,
      debt,
      gdp,
      ratio: row.divida_liquida_pct_pib_4503,
      effectiveCost:
        (100 * annualInterest) / opening.divida_liquida_milhoes_4468,
      primaryBase: -annualPrimary,
      primaryScenario: -annualPrimary + diff.primaryDelta,
      annualDelta: diff.primaryDelta,
    };
  }

  /*
   * d[t+1] = (1+i)/(1+g_nominal)*d[t] - p[t+1]
   * d e p em % do PIB; p positivo é superávit.
   * g_nominal = (1+g_real)*(1+deflator)-1.
   * Modelo parcial: sem ajustes patrimoniais, reação comportamental,
   * endogeneidade de inflação/juros ou alterações na composição do estoque.
   */
  function project(a, assumptions, years, scenario) {
    if (!a) return null;
    const rate = assumptions.interest;
    const nominalGrowth =
      (1 + assumptions.growth / 100) * (1 + assumptions.inflation / 100) - 1;
    const primary =
      ((scenario ? a.primaryScenario : a.primaryBase) / a.gdp) * 100;
    const factor = (1 + rate / 100) / (1 + nominalGrowth);
    const values = [a.ratio];
    for (let t = 1; t <= years; t++)
      values.push(values[t - 1] * factor - primary);
    return {
      values,
      primary,
      nominalGrowth: nominalGrowth * 100,
      stabilizer: a.ratio * (factor - 1),
      factor,
    };
  }

  return { monthly, bcbSum, reconcile, anchor, project };
})();
