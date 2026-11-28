#!/usr/bin/env python3
"""Envia as mensagens aprovadas pelo Gmail (senha de app), no máximo 20 por dia, sem repetir, com intervalo."""
import json, csv, sys, time, random, argparse, pathlib, datetime, smtplib, ssl, os
from email.message import EmailMessage
from email.utils import formataddr
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / "coletor" / "scripts"))
from _env import carregar_env
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from validar_mensagens import checar

LIMITE_DIA = 20
ENVIADOS, SAIR = pathlib.Path("leads/enviados.csv"), pathlib.Path("leads/sair.csv")

def ja_enviados():
    if not ENVIADOS.exists(): return [], set(), set()
    linhas = list(csv.DictReader(ENVIADOS.open(encoding="utf-8")))
    return linhas, {l["email"].lower() for l in linhas}, {(l["rede"], l["perfil"].lower()) for l in linhas}

def saiu():
    return {l.strip().lower() for l in SAIR.read_text(encoding="utf-8").splitlines() if "@" in l} if SAIR.exists() else set()

def registrar(m):
    novo = not ENVIADOS.exists(); ENVIADOS.parent.mkdir(parents=True, exist_ok=True)
    with ENVIADOS.open("a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if novo: w.writerow(["quando", "perfil", "rede", "email", "assunto"])
        w.writerow([datetime.datetime.now().isoformat(timespec="seconds"), m["perfil"], m["rede"], m["email"], m["assunto"]])

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("mensagens")
    ap.add_argument("--pode-enviar", action="store_true"); ap.add_argument("--simular", action="store_true")
    ap.add_argument("--intervalo-min", type=float, default=3); ap.add_argument("--intervalo-max", type=float, default=7)
    a = ap.parse_args()
    if not a.pode_enviar and not a.simular:
        sys.exit('Parado: envio só depois de o usuário dizer "pode enviar". Use --simular para conferir antes.')
    msgs = json.loads(pathlib.Path(a.mensagens).read_text(encoding="utf-8"))
    linhas, emails, perfis = ja_enviados(); fora = saiu()
    hoje = datetime.date.today().isoformat(); feitos_hoje = sum(1 for l in linhas if l["quando"].startswith(hoje))
    vaga = max(0, LIMITE_DIA - feitos_hoje)
    fila, pulados = [], []
    for m in msgs:
        e = str(m.get("email", "")).strip().lower()
        if e in emails or (m.get("rede"), str(m.get("perfil", "")).lower()) in perfis: pulados.append((m["perfil"], "já recebeu")); continue
        if e in fora: pulados.append((m["perfil"], "pediu para sair")); continue
        erros = checar(m, {})
        if erros: pulados.append((m["perfil"], "fora das regras: " + "; ".join(erros))); continue
        if any(x["email"].lower() == e for x in fila): pulados.append((m["perfil"], "e-mail repetido na lista")); continue
        fila.append(m)
    hoje_vai, fica = fila[:vaga], fila[vaga:]
    print(f"Hoje já foram {feitos_hoje}; limite {LIMITE_DIA}. Vão agora: {len(hoje_vai)} · ficam para outro dia: {len(fica)} · pulados: {len(pulados)}")
    for p, mot in pulados: print(f"  pulado @{p}: {mot}")
    if a.simular:
        for m in hoje_vai: print(f"\n[SIMULAÇÃO] Para: {m['email']} · Assunto: {m['assunto']}\n{m['mensagem']}")
        return
    carregar_env(); user, senha = os.environ.get("GMAIL_USER", ""), os.environ.get("GMAIL_APP_PASSWORD", "").replace(" ", "")
    if not user or not senha: sys.exit("Falta GMAIL_USER ou GMAIL_APP_PASSWORD no .env.")
    nome = os.environ.get("REMETENTE_NOME", "")
    for i, m in enumerate(hoje_vai):
        msg = EmailMessage(); msg["From"] = formataddr((nome, user)) if nome else user; msg["To"] = m["email"]; msg["Subject"] = m["assunto"]
        msg["List-Unsubscribe"] = f"<mailto:{user}?subject=SAIR>"; msg.set_content(m["mensagem"])
        with smtplib.SMTP_SSL("smtp.gmail.com", 465, context=ssl.create_default_context(), timeout=60) as s:
            s.login(user, senha); s.send_message(msg)
        registrar(m); print(f"enviado {i + 1}/{len(hoje_vai)} · {m['email']}")
        if i < len(hoje_vai) - 1:
            espera = random.uniform(a.intervalo_min, a.intervalo_max) * 60; print(f"  aguardando {round(espera / 60, 1)} min…"); time.sleep(espera)
    print("Pronto. Registro em leads/enviados.csv.")

if __name__ == "__main__":
    main()
