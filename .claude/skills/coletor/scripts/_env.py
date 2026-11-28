"""Lê o .env da raiz do projeto sem dependências externas."""
import os, pathlib

def carregar_env():
    raiz = pathlib.Path.cwd()
    for p in [raiz, *raiz.parents]:
        f = p / ".env"
        if f.exists():
            for linha in f.read_text(encoding="utf-8").splitlines():
                linha = linha.strip()
                if linha and not linha.startswith("#") and "=" in linha:
                    k, v = linha.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
            return f
    return None
