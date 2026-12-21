"""Converte as tabelas CSV editáveis em módulos JS lidos offline pelo index.html.

Use Python 3: python tools/gerar-dados.py
CSV: UTF-8 com BOM, separador ponto e vírgula, decimal vírgula ou ponto;
sem separadores de milhares. Não editar os .js gerados à mão.
Um valor vazio permanece null, nunca zero.
"""
from pathlib import Path
import csv
import json
import math
import runpy

# Não sobrescrever as bases de visualização quando uma conciliação falhar.
runpy.run_path(str(Path(__file__).with_name("validar-dados.py")))

D = Path(__file__).resolve().parents[1] / "data"

def read(name):
    with (D / name).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f, delimiter=";"))

def number(x):
    if x is None or x == "":
        return None
    v = float(x.replace(",", "."))
    if not math.isfinite(v):
        raise ValueError(f"Valor não finito: {x}")
    return v

def js(x):
    return json.dumps(x, ensure_ascii=False, indent=2, allow_nan=False)

def write(name, note, declarations):
    # Arrays de registros: cada observação fica em uma linha; demais objetos indentados.
    with (D / name).open("w", encoding="utf-8") as f:
        f.write("// ARQUIVO GERADO — altere os CSVs e execute tools/gerar-dados.py.\n")
        f.write("// " + note.replace("\n", "\n// ") + "\n\n")
        for var, value in declarations.items():
            if isinstance(value, list) and len(value) > 15:
                f.write(f"const {var} = [\n")
                for e in value:
                    f.write("  " + json.dumps(e, ensure_ascii=False, allow_nan=False) + ",\n")
                f.write("];\n\n")
            else:
                f.write(f"const {var} = {js(value)};\n\n")

# RTN: tabela 1.2, todos os meses do recorte atual, mais os controles históricos 1.2-A.
rubrics = read("rtn-rubricas.csv")
months = read("rtn-mensal.csv")
histrows = read("rtn-historico.csv")
dates = [r["mes"] for r in months]
if [r["mes"] for r in histrows] != dates or len(set(dates)) != len(dates) or dates != sorted(dates):
    raise ValueError("Datas inconsistentes ou duplicadas nas tabelas RTN.")
rows = []
for r in rubrics:
    row = dict(k=r["id"], p=r["pai"], code=r["codigo_rtn"], pt=r["pt"], en=r["en"], hu=r["hu"])
    if r["ajuste_arredondamento"] == "1":
        row["round"] = True
    row["series"] = [number(m[row["k"]]) for m in months]
    rows.append(row)
if len({r["k"] for r in rows}) != len(rows):
    raise ValueError("Duplicidade no dicionário de rubricas.")
totals = {}
historical = {}
for key in histrows[0]:
    if key == "mes":
        continue
    metric, basis = key.split("__", 1)
    values = [number(r[key]) for r in histrows]
    if basis == "total":
        totals[metric] = values
    else:
        historical.setdefault(metric, {})[basis] = values
write("rtn.js", "RTN STN, edição outubro/2026, publicada 27/11/2026. Valores em R$ milhões.\nDatas ISO AAAA-MM; cada posição de uma série corresponde a DATES.\nROWS: código, pai, rótulos e observações mensais. TOTALS: totais oficiais. HIST: séries nominal e real (IPCA, out/2026).", {"DATES":dates,"ROWS":rows,"TOTALS":totals,"HIST":historical})

# Dados mensais BCB. Sinais de NFSP: déficit positivo, superávit negativo.
bcb = [{k:(v if k=="mes" else number(v)) for k,v in r.items()} for r in read("bcb-mensal.csv")]
write("bcb.js","Banco Central, SGS: 4468 estoque líquido Gov. Federal + BC (R$ milhões); 4503 mesma dívida (% PIB);\n13762 dívida bruta Governo Geral (% PIB); 4606 juros nominais; 4639 resultado primário; 4573 resultado nominal.\nAs três séries de fluxo são em R$ milhões; sinal BCB: déficit positivo. 4382 PIB nominal em 12 meses (R$ milhões).\nRecorte 2006-12 a 2026-10. Observações obtidas em 19/12/2026; séries sujeitas a revisão.", {"BCB_MONTHLY":bcb})

ind = [{**r,"valor":number(r["valor"])} for r in read("indicadores.csv")]
write("indicadores.js","Últimas observações disponíveis: Selic meta, dólar venda e estimativa da carga tributária do governo geral.\nAs datas/unidades de referência são próprias de cada indicador; não são dados simulados.", {"INDICATORS":ind})

print("Dados JavaScript gerados com sucesso.")
