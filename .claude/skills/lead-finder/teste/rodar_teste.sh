#!/usr/bin/env bash
# Teste da cadeia inteira com 10 perfis fictícios, sem Apify e sem Gmail (nada é gasto nem enviado).
set -e
S="$(cd "$(dirname "$0")/../.." && pwd)"; T="$(mktemp -d)"; cd "$T"; mkdir -p leads/apify
cp "$S/lead-finder/teste/apify/"*.json leads/apify/
(cd "$S/lead-finder/teste/site" && python3 -m http.server 8765 --bind 127.0.0.1 >/dev/null 2>&1 & echo $! > "$T/srv.pid"); sleep 1
export NO_PROXY=127.0.0.1 no_proxy=127.0.0.1
echo "== 1. coletor";            python3 "$S/coletor/scripts/normalizar.py" 'leads/apify/*.json' --saida leads/bruto.json
echo "== 2. montador-de-perfil"; cp "$S/lead-finder/teste/perfis_escritos.json" leads/perfis.json; python3 "$S/montador-de-perfil/scripts/validar_citacoes.py" leads/bruto.json leads/perfis.json
echo "== 3. cacador-de-email";   python3 "$S/cacador-de-email/scripts/cacar_emails.py" leads/perfis.json --saida leads/lista.csv
echo "== 4. disparador";         cp "$S/lead-finder/teste/mensagens_escritas.json" leads/mensagens.json; python3 "$S/disparador/scripts/validar_mensagens.py" leads/mensagens.json leads/perfis.json
python3 "$S/disparador/scripts/enviar.py" leads/mensagens.json --simular
kill "$(cat srv.pid)" 2>/dev/null || true; echo "Arquivos do teste em $T/leads"
