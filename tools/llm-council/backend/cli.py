"""Consulta o LLM Council pelo terminal, sem servidor nem front-end.

Uso:
    uv run python -m backend.cli "Sua pergunta ou decisão"
    echo "pergunta longa" | uv run python -m backend.cli
    uv run python -m backend.cli --full "pergunta"   # mostra também respostas e rankings
    uv run python -m backend.cli --json "pergunta"   # saída em JSON
"""

import argparse
import asyncio
import json
import sys

from .config import OPENROUTER_API_KEY, COUNCIL_MODELS, CHAIRMAN_MODEL
from .council import run_full_council


def main() -> int:
    parser = argparse.ArgumentParser(description="Consulta o LLM Council")
    parser.add_argument("question", nargs="*", help="Pergunta (ou via stdin)")
    parser.add_argument("--full", action="store_true", help="Mostra os 3 estágios")
    parser.add_argument("--json", action="store_true", help="Saída em JSON")
    args = parser.parse_args()

    question = " ".join(args.question).strip() or sys.stdin.read().strip()
    if not question:
        parser.error("informe uma pergunta")
    if not OPENROUTER_API_KEY:
        print("Erro: defina OPENROUTER_API_KEY (veja .env.example).", file=sys.stderr)
        return 2

    stage1, stage2, stage3, meta = asyncio.run(run_full_council(question))

    if args.json:
        print(json.dumps({"stage1": stage1, "stage2": stage2, "stage3": stage3,
                          "metadata": meta}, ensure_ascii=False, indent=2))
        return 0

    print(f"Conselho: {', '.join(COUNCIL_MODELS)} | Presidente: {CHAIRMAN_MODEL}\n")
    if args.full:
        for r in stage1:
            print(f"=== Estágio 1 — {r['model']} ===\n{r['response']}\n")
        for r in stage2:
            print(f"=== Estágio 2 — avaliação de {r['model']} ===\n{r['ranking']}\n")
    if meta.get("aggregate_rankings"):
        print("=== Ranking agregado (menor = melhor) ===")
        for i, r in enumerate(meta["aggregate_rankings"], 1):
            print(f"{i}. {r['model']} — posição média {r['average_rank']}")
        print()
    print(f"=== Resposta final ({stage3.get('model')}) ===\n{stage3.get('response')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
