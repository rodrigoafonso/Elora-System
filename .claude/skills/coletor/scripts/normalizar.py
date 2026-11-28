#!/usr/bin/env python3
"""Junta resultados de atores da Apify (Instagram e TikTok) em leads/bruto.json.

Aceita os formatos dos atores de posts, comentários e perfis mais comuns. Cada perfil sai com:
perfil, rede, link, nome, bio, link_bio, verificado, seguidores, posts[{url, texto}], comentarios[{url, texto}].
"""
import json, sys, argparse, pathlib, glob

def g(d, *chaves):
    """Primeiro valor não vazio entre as chaves (aceita caminho com ponto)."""
    for c in chaves:
        v = d
        for p in c.split("."):
            v = v.get(p) if isinstance(v, dict) else None
        if v not in (None, "", []):
            return v
    return None

def rede_de(item, ator):
    t = json.dumps(item)[:4000].lower() + " " + (ator or "").lower()
    return "tiktok" if "tiktok" in t else "instagram"

def link_perfil(rede, user):
    return f"https://www.tiktok.com/@{user}" if rede == "tiktok" else f"https://www.instagram.com/{user}/"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("arquivos", nargs="+")
    ap.add_argument("--max-perfis", type=int, default=300)
    ap.add_argument("--saida", default="leads/bruto.json")
    a = ap.parse_args()
    perfis = {}

    def perfil(rede, user):
        user = str(user).lstrip("@").strip()
        k = f"{rede}:{user.lower()}"
        if k not in perfis:
            perfis[k] = {"perfil": user, "rede": rede, "link": link_perfil(rede, user), "nome": "", "bio": "", "link_bio": "",
                         "verificado": False, "seguidores": None, "posts": [], "comentarios": []}
        return perfis[k]

    arquivos = [f for padrao in a.arquivos for f in glob.glob(padrao)]
    for arq in arquivos:
        dado = json.loads(pathlib.Path(arq).read_text(encoding="utf-8"))
        ator, itens = (dado.get("ator"), dado.get("itens", [])) if isinstance(dado, dict) else ("", dado)
        for it in itens:
            rede = rede_de(it, ator)
            # comentário (texto + autor do comentário + link do post)
            if g(it, "text") is not None and g(it, "ownerUsername", "uniqueId", "user.uniqueId", "author.username") and g(it, "postUrl", "videoWebUrl", "url", "post.url") and not g(it, "caption", "biography", "authorMeta.name"):
                u = g(it, "ownerUsername", "uniqueId", "user.uniqueId", "author.username")
                p = perfil(rede, u)
                p["comentarios"].append({"url": g(it, "postUrl", "videoWebUrl", "url", "post.url"), "texto": g(it, "text")})
                continue
            # perfil
            if g(it, "biography", "authorMeta.signature", "signature") is not None or g(it, "followersCount", "fans") is not None:
                u = g(it, "username", "authorMeta.name", "uniqueId")
                if u:
                    p = perfil(rede, u)
                    p["nome"] = p["nome"] or g(it, "fullName", "authorMeta.nickName", "nickname") or ""
                    p["bio"] = p["bio"] or g(it, "biography", "authorMeta.signature", "signature") or ""
                    p["link_bio"] = p["link_bio"] or g(it, "externalUrl", "authorMeta.bioLink", "bioLink.link") or ""
                    p["verificado"] = bool(g(it, "verified", "authorMeta.verified")) or p["verificado"]
                    p["seguidores"] = g(it, "followersCount", "authorMeta.fans", "fans") or p["seguidores"]
                    p["email_publico"] = g(it, "businessEmail", "publicEmail") or p.get("email_publico")
                    for post in (it.get("latestPosts") or [])[:10]:
                        if g(post, "caption") and g(post, "url"):
                            p["posts"].append({"url": g(post, "url"), "texto": g(post, "caption")})
                    if not g(it, "caption", "text"):
                        continue
            # post (legenda + autor) e comentários embutidos
            u = g(it, "ownerUsername", "authorMeta.name")
            url = g(it, "url", "webVideoUrl")
            if u and url:
                p = perfil(rede, u)
                txt = g(it, "caption", "text")
                if txt:
                    p["posts"].append({"url": url, "texto": txt})
                if not p["bio"] and g(it, "authorMeta.signature"):
                    p["bio"] = g(it, "authorMeta.signature")
                for c in (it.get("latestComments") or [])[:30]:
                    cu = g(c, "ownerUsername", "owner.username")
                    if cu and g(c, "text"):
                        perfil(rede, cu)["comentarios"].append({"url": url, "texto": g(c, "text")})

    for p in perfis.values():
        for k in ("posts", "comentarios"):
            vistos, unicos = set(), []
            for x in p[k]:
                ch = (x["url"], x["texto"])
                if ch not in vistos:
                    vistos.add(ch); unicos.append(x)
            p[k] = unicos
    lista = sorted(perfis.values(), key=lambda p: -(len(p["comentarios"]) + len(p["posts"])))[: a.max_perfis]
    pathlib.Path(a.saida).parent.mkdir(parents=True, exist_ok=True)
    pathlib.Path(a.saida).write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding="utf-8")
    por = {}
    for p in lista: por[p["rede"]] = por.get(p["rede"], 0) + 1
    print(f"{len(lista)} perfil(is) em {a.saida} · por rede: {por} · posts: {sum(len(p['posts']) for p in lista)} · comentários: {sum(len(p['comentarios']) for p in lista)}")

if __name__ == "__main__":
    main()
