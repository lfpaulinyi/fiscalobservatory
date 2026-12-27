// ARQUIVO GERADO — altere os CSVs e execute tools/gerar-dados.py.
// Últimas observações disponíveis: Selic meta, dólar venda e estimativa da carga tributária do governo geral.
// As datas/unidades de referência são próprias de cada indicador; não são dados simulados.

const INDICATORS = [
  {
    "id": "selic",
    "valor": 13.75,
    "data_referencia": "18/12/2026",
    "unidade": "% a.a.",
    "fonte": "BCB SGS 432",
    "url": "https://dadosabertos.bcb.gov.br/dataset/432-taxa-de-juros---meta-selic-definida-pelo-copom"
  },
  {
    "id": "ctb",
    "valor": 32.4,
    "data_referencia": "2025",
    "unidade": "% PIB",
    "fonte": "STN — estimativa CTB governo geral",
    "url": "https://www.tesourotransparente.gov.br/publicacoes/carga-tributaria-do-governo-geral/2025/114"
  },
  {
    "id": "fx",
    "valor": 5.6779,
    "data_referencia": "24/12/2026",
    "unidade": "BRL/USD",
    "fonte": "BCB SGS 1",
    "url": "https://dadosabertos.bcb.gov.br/dataset/1-taxa-de-cambio---livre---dolar-americano-venda---diario"
  }
];

