"""Valida a coerência interna das tabelas CSV, sem modificar seus valores.

As verificações não substituem a conferência humana das publicações originais.
Tolerâncias em R$ milhões: RTN 0,001 (= R$ 1 mil), BCB 0,1 (= R$ 100 mil).
"""
from pathlib import Path
import csv
import math
import re

D = Path(__file__).resolve().parents[1] / "data"


def read(name):
    with (D / name).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f, delimiter=";"))


def num(value):
    value = float(value.replace(",", "."))
    assert math.isfinite(value), "Valor não finito"
    return value


def check_dates(rows):
    dates = [r["mes"] for r in rows]
    assert dates == sorted(set(dates)), "Datas fora de ordem ou repetidas"
    assert all(re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", d) for d in dates)
    serial = [int(d[:4]) * 12 + int(d[5:]) for d in dates]
    assert all(b - a == 1 for a, b in zip(serial, serial[1:])), "Há meses faltantes"
    return dates


def check(label, x, y, tolerance):
    if abs(x - y) > tolerance:
        raise ValueError(f"{label}: {x:,.6f} != {y:,.6f}")


rubrics = read("rtn-rubricas.csv")
months = read("rtn-mensal.csv")
historical = read("rtn-historico.csv")
dates = check_dates(months)
assert check_dates(historical) == dates, "Períodos das duas bases RTN não coincidem"
ids = {r["id"] for r in rubrics}
assert len(ids) == len(rubrics), "IDs repetidos"
assert all(not r["pai"] or r["pai"] in ids for r in rubrics), "Pai inexistente"
children = {k: [r["id"] for r in rubrics if r["pai"] == k] for k in ids}
for row, h in zip(months, historical):
    d = row["mes"]
    v = {k: num(row[k]) for k in ids}
    for k, cs in children.items():
        if cs:
            check(f"{d} / {k}", v[k], sum(v[c] for c in cs), 0.001)
    g = sum(v[k] for k in ("tax", "incentives", "social", "other"))
    e = sum(v[k] for k in ("benefits", "payroll", "mandatory", "executive"))
    t = v["transfer"]
    for k, x in {"gross": g, "transfer": t, "net": g - t,
                 "expense": e, "balance": g - t - e}.items():
        check(f"{d} / RTN {k}", x, num(h[k + "__total"]), 0.001)
bcb = read("bcb-mensal.csv")
bdates = check_dates(bcb)
assert set(dates).issubset(set(bdates)), "Faltam meses BCB no intervalo RTN"
for r in bcb:
    fields = [r[k] for k in ("juros_nominais_milhoes_4606",
                              "deficit_primario_milhoes_4639",
                              "deficit_nominal_milhoes_4573")]
    if all(fields):
        i, p, n = map(num, fields)
        check(f"{r['mes']} / NFSP", i + p, n, 0.1)
    elif r["mes"] in dates:
        raise ValueError(f"Fluxo BCB incompleto: {r['mes']}")
for r in read("indicadores.csv"):
    num(r["valor"])
print(f"Validação OK: {len(dates)} meses RTN, {len(ids)} rubricas, {len(bcb)} meses BCB.")
