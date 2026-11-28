#!/usr/bin/env python3
"""Acesso à Apify (somente biblioteca padrão).

  loja  "<busca>"                         lista atores da Apify Store com uso e modelo de preço
  preco <autor~ator>                      mostra o preço detalhado de um ator
  rodar <autor~ator> entrada.json --max N --saida arquivo.json --confirmado
                                          roda o ator e salva os resultados (gasta crédito)
"""
import json, re, sys, urllib.request, urllib.error, urllib.parse, argparse, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from _env import carregar_env
import os

API = "https://api.apify.com/v2"

def _get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "lead-finder"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))

def _token():
    carregar_env()
    t = os.environ.get("APIFY_TOKEN", "").strip()
    if not t:
        sys.exit("Falta APIFY_TOKEN no .env (Apify Console > Settings > API & Integrations).")
    return t

def preco_resumo(info):
    """Resume o modelo de preço de um ator em texto, sem inventar valores."""
    if not info:
        return "preço não informado pela loja"
    m = info.get("pricingModel")
    if m == "PRICE_PER_DATASET_ITEM":
        u = info.get("pricePerUnitUsd")
        return f"US$ {u * 1000:.2f} por 1.000 resultados" if u is not None else "por resultado (valor não informado)"
    if m == "PAY_PER_EVENT":
        ev = (info.get("pricingPerEvent") or {}).get("actorChargeEvents") or {}
        por_exec = lambda k, v: re.search(r"start|init|in[ií]cio|run", f"{k} {v.get('eventTitle', '')}", re.I)
        partes = [f"{v.get('eventTitle') or k}: US$ {float(v.get('eventPriceUsd', 0)):.4f} por execução" if por_exec(k, v) else f"{v.get('eventTitle') or k}: US$ {float(v.get('eventPriceUsd', 0)) * 1000:.2f}/1.000" for k, v in ev.items()]
        return "por evento · " + "; ".join(partes) if partes else "por evento (valores na página do ator)"
    if m == "FLAT_PRICE_PER_MONTH":
        return f"mensalidade US$ {info.get('pricePerUnitUsd')} + uso da plataforma"
    if m == "FREE":
        return "grátis (paga só o uso da plataforma)"
    return m or "preço não informado"

def loja(busca):
    q = urllib.parse.urlencode({"search": busca, "limit": 10, "sortBy": "popularity"})
    itens = _get(f"{API}/store?{q}").get("data", {}).get("items", [])
    for a in itens:
        oficial = "OFICIAL" if a.get("username") == "apify" else ""
        usuarios = (a.get("stats") or {}).get("totalUsers30Days")
        print(f"{a.get('username')}~{a.get('name')} | {a.get('title')} | {oficial} | usuários 30d: {usuarios} | {preco_resumo(a.get('currentPricingInfo'))}")

def preco(ator):
    d = _get(f"{API}/acts/{urllib.parse.quote(ator, safe='~')}?token={_token()}").get("data", {})
    infos = d.get("pricingInfos") or []
    atual = infos[-1] if infos else None
    print(json.dumps({"ator": ator, "titulo": d.get("title"), "preco": preco_resumo(atual), "bruto": atual}, ensure_ascii=False, indent=1))

def rodar(ator, entrada, maximo, saida, confirmado):
    if not confirmado:
        sys.exit("Parado: rodar um ator gasta crédito. Peça o ok do usuário e rode de novo com --confirmado.")
    corpo = json.loads(pathlib.Path(entrada).read_text(encoding="utf-8"))
    q = urllib.parse.urlencode({"token": _token(), "maxItems": int(maximo), "timeout": 600})
    req = urllib.request.Request(f"{API}/acts/{urllib.parse.quote(ator, safe='~')}/run-sync-get-dataset-items?{q}",
                                 data=json.dumps(corpo).encode("utf-8"), headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=660) as r:
        itens = json.loads(r.read().decode("utf-8"))
    itens = itens[: int(maximo)]
    pathlib.Path(saida).parent.mkdir(parents=True, exist_ok=True)
    pathlib.Path(saida).write_text(json.dumps({"ator": ator, "itens": itens}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(itens)} resultado(s) salvos em {saida}")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("acao", choices=["loja", "preco", "rodar"])
    ap.add_argument("alvo")
    ap.add_argument("entrada", nargs="?")
    ap.add_argument("--max", type=int, default=10)
    ap.add_argument("--saida", default="leads/apify/resultado.json")
    ap.add_argument("--confirmado", action="store_true")
    a = ap.parse_args()
    try:
        if a.acao == "loja": loja(a.alvo)
        elif a.acao == "preco": preco(a.alvo)
        else:
            if not a.entrada: sys.exit("Informe o arquivo de entrada do ator.")
            rodar(a.alvo, a.entrada, min(a.max, 300), a.saida, a.confirmado)
    except urllib.error.HTTPError as e:
        sys.exit(f"A Apify respondeu {e.code}: {e.read().decode('utf-8', 'ignore')[:300]}")
    except urllib.error.URLError as e:
        sys.exit(f"Não consegui acessar a Apify ({e.reason}). Confira a internet e o APIFY_TOKEN.")
