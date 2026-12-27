# Fiscal Observatory

**An interactive exploration of Brazil's public finances**

[Visit the live dashboard — fiscalobservatory.org](https://fiscalobservatory.org/) · [Methodology](https://fiscalobservatory.org/metodologia.html)

**Conceived and directed by Luis Felipe Paulinyi**  
First published in December 2026. An independent project, not an official government publication.

## Motivation

How much revenue does the Brazilian government collect? Where does that money go? How do deficits, interest costs and economic growth affect public debt? What might happen if the government collected more of a particular tax or reduced a category of expenditure?

Drawing on my professional experience in tax administration and fiscal policy analysis, I wanted to make these questions easier to explore through an accessible, interactive visualization. I developed and launched the first version in less than a week, with the assistance of generative AI, as a demonstration of initiative for my application to Yale's Tobin Pre-Doctoral Fellows Program, with particular interest in The Budget Lab.

The Observatory brings together publicly available fiscal statistics, a visual representation of government financial flows and a simplified scenario model. It is intended as an exploratory and educational tool for citizens, students, researchers and anyone interested in fiscal policy.

## What the dashboard shows

| Feature | Meaning |
| --- | --- |
| **Revenue and expenditure (Sankey diagram)** | Shows how federal primary revenue is collected and allocated, including transfers, expenditure categories, nominal interest and financing needs. Expandable categories reveal the composition of revenue and expenditure. |
| **Primary balance** | The difference between net primary revenue and primary expenditure, before nominal interest. |
| **Nominal balance** | The primary balance adjusted for methodological differences between Treasury and Central Bank statistics and for nominal interest. A deficit implies a financing requirement. |
| **Public debt** | Historical net debt of the federal government and Central Bank and gross debt of general government, both expressed relative to GDP. These measures have different institutional coverage and accounting concepts. |
| **Fiscal simulator** | Allows users to change selected revenue and expenditure amounts and observe the resulting change in the fiscal balance. Essential mode uses broad categories; Advanced mode exposes individual revenue and expenditure items. The official observations remain unchanged. |
| **Debt trajectory** | Compares the observed history with illustrative future paths for the net-debt-to-GDP ratio, under different fiscal and macroeconomic assumptions. |
| **Economic indicators** | Places the fiscal results in context using the Selic policy rate, the tax burden relative to GDP and the BRL/USD exchange rate. Each indicator has its own reference date. |
| **Time series** | Shows the evolution of Treasury revenue, expenditure and fiscal balances through time. Monthly, year-to-date, trailing-twelve-month and completed calendar-year views are available, in current or inflation-adjusted prices. |

The interface is available in Portuguese, English and Hungarian. The Hungarian translation is preliminary.

## Fiscal methodology

The dashboard combines two complementary official perspectives:

- **National Treasury (STN) — Resultado do Tesouro Nacional (RTN):** above-the-line primary revenue and expenditure of the central government, based principally on Tables 1.2 and 1.2-A.
- **Central Bank of Brazil (BCB):** below-the-line fiscal balances, nominal interest and debt statistics, including SGS series 4606 (nominal interest), 4639 (primary financing requirement) and 4573 (nominal financing requirement).

The two statistical frameworks do not necessarily produce identical primary balances. Rather than treating them as interchangeable, the Observatory explicitly displays a reconciliation item.

With surpluses expressed as positive amounts:

```text
RTN primary balance = net primary revenue − primary expenditure

Reconciliation adjustment = BCB primary balance − official RTN primary balance

Nominal balance = RTN primary balance + reconciliation adjustment − nominal interest
```

Nominal interest is recorded on an accrual basis in the BCB statistics. It is not the same as cash debt service, and repayment or refinancing of debt principal is not treated as expenditure in the nominal fiscal balance.

The full definitions, sources and reconciliation are available on the [methodology page](https://fiscalobservatory.org/metodologia.html).

## Scenario analysis and debt dynamics

The simulator is designed to help users understand how fiscal choices interact with debt dynamics. Revenue and expenditure adjustments change the reference primary balance. The debt model combines this balance with assumptions about real GDP growth, the GDP deflator and the effective nominal cost of debt.

The simplified annual debt equation is:

```text
g = (1 + real GDP growth) × (1 + GDP deflator growth) − 1

d[t] = ((1 + i) / (1 + g)) × d[t−1] − p[t]
```

Here, d is net debt relative to GDP, i is the effective nominal cost of debt, g is nominal GDP growth, and p is the primary surplus relative to GDP. The model uses fractions consistently within this equation. It is anchored to the observed net debt and the fiscal flows of the preceding twelve months, rather than annualizing a single monthly observation.

The historical gross-debt measure is provided for comparison, but is not projected by this version of the model.

## Data and transparency

The project uses public statistical sources. The repository separates the underlying data from the model and interface to make the calculations easier to inspect.

| Dataset | Source and purpose |
| --- | --- |
| `data/rtn-mensal.csv` | Monthly primary revenue and expenditure, National Treasury |
| `data/rtn-rubricas.csv` | Classification and hierarchy of the Treasury's fiscal categories |
| `data/rtn-historico.csv` | Historical fiscal aggregates and selected time series |
| `data/bcb-mensal.csv` | Central Bank debt stocks, fiscal balances, interest and nominal GDP |
| `data/indicadores.csv` | Macroeconomic indicators, dates, units and source references |

Official sources: [National Treasury — RTN](https://www.tesourotransparente.gov.br/publicacoes/boletim-resultado-do-tesouro-nacional-rtn/2026/10), [Central Bank — fiscal statistics](https://www.bcb.gov.br/estatisticas/estatisticasfiscais) and [BCB Open Data](https://dadosabertos.bcb.gov.br/). The general-government tax-burden indicator uses the National Treasury estimate documented in the dataset.

The CSV files contain the reference data; corresponding JavaScript files provide a browser-readable representation of the same data. The model is separated from the user interface in `js/model.js`. The current release is based on a dated data snapshot, not an automatically updated feed.

## Authorship and use of artificial intelligence

I conceived the Fiscal Observatory, defined its purpose and scope, and directed its development. My contribution draws on my experience in Brazilian tax administration and the analysis of tax and fiscal policies. Specifically, I:

- identified the fiscal questions the dashboard should address;
- selected the public statistical sources, fiscal aggregates and relevant economic indicators;
- specified the conceptual organization of revenue, expenditure, nominal interest and debt;
- identified the need to reconcile Treasury and Central Bank results and distinguish primary and nominal balances;
- defined the interactive scenario-analysis requirements and the connection between fiscal choices and future debt trajectories;
- reviewed the visualizations, questioned the treatment of key fiscal variables, and directed successive revisions of the prototype.

I used **ChatGPT (OpenAI)** as a development assistant. The AI assisted with the elaboration of the computational approach, implementation of the HTML, CSS and JavaScript, data transformations and consistency checks, visualizations, documentation, and translation. I reviewed the results iteratively and made the substantive decisions about the project's direction and fiscal interpretation.

This project is therefore an example of **AI-assisted development under subject-matter direction**, not a claim that I independently wrote every line of the code. It is distinct from the historical, independently authored programming samples in my other repositories.

## Limitations and future development

The model is a preliminary educational and analytical prototype, not an official forecast or a full behavioral, macroeconomic or microsimulation model.

- The sliders change revenue and expenditure amounts, not statutory tax rates. Behavioral responses, tax-base elasticities and distributional effects are not modeled.
- Debt projections assume a constant primary balance as a share of GDP and simplified interest and growth dynamics. They omit valuation and other stock-flow adjustments.
- Observed tax burden is an indicator, not yet an endogenous projection.
- The data and methodology remain subject to further verification and revision; the displayed historical series may also be revised by their original publishers.
- Potential future work includes more detailed expenditure and tax-policy modeling, reconciled tax-burden projections, behavioral responses and automated updates.

Feedback, criticism and suggestions are welcome.

**Luis Felipe Paulinyi**  
[contact@fiscalobservatory.org](mailto:contact@fiscalobservatory.org)
