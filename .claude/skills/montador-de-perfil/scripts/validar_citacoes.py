#!/usr/bin/env python3
"""Confere se DOR, SONHO e OBJEÇÃO são citações literais do texto do link indicado. Apaga as que não conferem."""
import json, sys, re, pathlib, unicodedata

def norm(t):
    t = unicodedata.normalize("NFC", str(t or "")).replace("“", '"').replace("”", '"').replace("’", "'")
    return re.sub(r"\s+", " ", t).strip().lower()

def main(bruto_arq, perfis_arq):
    bruto = {f"{p['rede']}:{p['perfil'].lower()}": p for p in json.loads(pathlib.Path(bruto_arq).read_text(encoding="utf-8"))}
    perfis = json.loads(pathlib.Path(perfis_arq).read_text(encoding="utf-8"))
    ok = apagadas = 0; problemas = []
    for p in perfis:
        b = bruto.get(f"{p.get('rede')}:{str(p.get('perfil', '')).lower()}")
        if p.get("descartado"):
            continue
        textos = {}
        for x in (b or {}).get("posts", []) + (b or {}).get("comentarios", []):
            textos.setdefault(x["url"], []).append(norm(x["texto"]))
        for campo in ("dor", "sonho", "objecao"):
            v = p.get(campo) or {}
            cit, url = (v.get("citacao") or "").strip(), (v.get("url") or "").strip()
            if not cit:
                p[campo] = {"citacao": "", "url": ""}; continue
            palavras = len(cit.split())
            achou = b is not None and url in textos and any(norm(cit.strip('"')) in t for t in textos[url])
            if achou and 3 <= palavras <= 45:
                ok += 1; p[campo] = {"citacao": cit.strip('"'), "url": url}
            else:
                apagadas += 1; problemas.append(f"@{p.get('perfil')} {campo}: \"{cit[:60]}\" não está no texto de {url or '(sem link)'}")
                p[campo] = {"citacao": "", "url": ""}
    pathlib.Path(perfis_arq).write_text(json.dumps(perfis, ensure_ascii=False, indent=1), encoding="utf-8")
    ativos = [p for p in perfis if not p.get("descartado")]
    com = sum(1 for p in ativos if any((p.get(c) or {}).get("citacao") for c in ("dor", "sonho", "objecao")))
    print(f"{len(perfis)} perfis · {len(perfis) - len(ativos)} descartados · {com} com pelo menos uma citação · {ok} citações conferidas · {apagadas} apagadas")
    for x in problemas: print("  apagada:", x)

if __name__ == "__main__":
    if len(sys.argv) != 3: sys.exit("uso: validar_citacoes.py leads/bruto.json leads/perfis.json")
    main(sys.argv[1], sys.argv[2])
