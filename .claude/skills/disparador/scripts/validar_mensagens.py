#!/usr/bin/env python3
"""Confere as regras de cada mensagem antes de mostrar ao usuário e antes de enviar."""
import json, re, sys, pathlib, unicodedata

RODAPE = "Se não quiser receber mais, é só responder SAIR."
def n(t): return re.sub(r"\s+", " ", unicodedata.normalize("NFC", str(t or "")).replace("“", '"').replace("”", '"')).strip()

def checar(m, dores):
    erros, txt = [], n(m.get("mensagem"))
    dor = n(dores.get(str(m.get("perfil", "")).lower()) or m.get("dor"))
    if not dor: erros.append("lead sem DOR: não deve receber mensagem")
    elif not (txt.startswith(f'"{dor}"') or txt.startswith(dor)): erros.append("não começa com a frase exata da dor")
    if re.search(r"https?://|www\.|\b[\w-]+\.(com|com\.br|net|br|io)\b", txt.replace(RODAPE, ""), re.I): erros.append("tem link")
    if re.search(r"R\$\s*\d|\d[\d.,]*\s*(mil\s*)?reais|\bpor apenas\b|\ba partir de\s*\d|\d+\s*%\s*(de )?(desconto|off)|\btaxa de \d|\bgr[aá]tis\b", txt, re.I): erros.append("fala de preço ou valor")
    if re.search(r"vi (o )?seu perfil|vi teu perfil|encontrei seu perfil|achei seu perfil", txt, re.I): erros.append('usa "vi seu perfil"')
    if not txt.endswith(RODAPE): erros.append("falta a última linha de saída (SAIR)")
    corpo = txt[: -len(RODAPE)].strip() if txt.endswith(RODAPE) else txt
    if not corpo.rstrip().endswith("?"): erros.append("o corpo não termina com uma pergunta")
    if len(corpo.split()) > 90: erros.append(f"longa demais ({len(corpo.split())} palavras; máximo 90)")
    if not m.get("email") or "@" not in str(m.get("email")): erros.append("sem e-mail válido")
    a = str(m.get("assunto") or "")
    if not a or len(a.split()) > 7 or a.isupper() or re.search(r"urgente", a, re.I): erros.append("assunto vazio, longo, em caixa alta ou com 'urgente'")
    return erros

def main(msgs_arq, perfis_arq=None):
    msgs = json.loads(pathlib.Path(msgs_arq).read_text(encoding="utf-8"))
    dores = {}
    if perfis_arq:
        for p in json.loads(pathlib.Path(perfis_arq).read_text(encoding="utf-8")):
            dores[str(p.get("perfil", "")).lower()] = ((p.get("dor") or {}).get("citacao") or "")
    ruins = 0
    for m in msgs:
        e = checar(m, dores)
        if e: ruins += 1; print(f"@{m.get('perfil')}: " + "; ".join(e))
    print(f"{len(msgs)} mensagem(ns) · {len(msgs) - ruins} dentro das regras · {ruins} para corrigir")
    return ruins

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit("uso: validar_mensagens.py leads/mensagens.json [leads/perfis.json]")
    sys.exit(1 if main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None) else 0)
