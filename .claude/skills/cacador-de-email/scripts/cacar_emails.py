#!/usr/bin/env python3
"""Procura e-mails PUBLICADOS por cada lead (bio, botão de contato, link na bio, site da empresa). Gera lista.csv."""
import json, re, csv, sys, time, argparse, pathlib, html, urllib.request, urllib.parse, urllib.robotparser

RE_EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
RE_OFUSC = re.compile(r"([A-Za-z0-9._%+-]+)\s*[\[\(\{]\s*(?:at|arroba)\s*[\]\)\}]\s*([A-Za-z0-9-]+(?:\s*[\[\(\{]?\s*(?:dot|ponto|\.)\s*[\]\)\}]?\s*[A-Za-z0-9-]+)+)", re.I)
RUIM = re.compile(r"(\.(png|jpe?g|gif|webp|svg)$|@2x|@3x|example\.|exemplo\.|sentry|wixpress|no-?reply|noreply|donotreply|@email\.com$|@dominio|@seudominio|@empresa\.com)", re.I)
CONTATO = ["/contato", "/fale-conosco", "/contact", "/contato/", "/fale-conosco/", "/contact/"]
UA = "Mozilla/5.0 (compatible; lead-finder; +respeita robots.txt)"
_robots, _ultimo = {}, {}

def emails_em(texto):
    t = html.unescape(texto or "")
    achados = set(m.group(0).strip(".").lower() for m in RE_EMAIL.finditer(t))
    for m in RE_OFUSC.finditer(t):
        dom = re.sub(r"\s*[\[\(\{]?\s*(?:dot|ponto)\s*[\]\)\}]?\s*", ".", m.group(2), flags=re.I).replace(" ", "")
        achados.add(f"{m.group(1)}@{dom}".lower())
    return sorted(e for e in achados if not RUIM.search(e))

def pode_ler(url):
    base = "{0.scheme}://{0.netloc}".format(urllib.parse.urlparse(url))
    if base not in _robots:
        rp = urllib.robotparser.RobotFileParser(); rp.set_url(base + "/robots.txt")
        try: rp.read()
        except Exception: rp = None
        _robots[base] = rp
    rp = _robots[base]
    return True if rp is None else rp.can_fetch(UA, url)

def baixar(url):
    if not url or not url.startswith(("http://", "https://")) or not pode_ler(url):
        return None
    host = urllib.parse.urlparse(url).netloc
    espera = 1 - (time.time() - _ultimo.get(host, 0))
    if espera > 0: time.sleep(espera)
    _ultimo[host] = time.time()
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "pt-BR,pt;q=0.9"})
        with urllib.request.urlopen(req, timeout=15) as r:
            if "text/html" not in (r.headers.get("Content-Type") or "text/html"): return None
            return r.read(800_000).decode("utf-8", "ignore"), r.geturl()
    except Exception:
        return None

def links_contato(pagina, base):
    out = []
    for href, txt in re.findall(r'<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', pagina, re.I | re.S):
        if re.search(r"contat|fale|contact", href + " " + re.sub(r"<[^>]+>", " ", txt), re.I) and not href.startswith("mailto:"):
            out.append(urllib.parse.urljoin(base, href))
    return out

def procurar(p):
    for e in emails_em(p.get("bio")):
        return e, "bio do perfil"
    if p.get("email_publico"):
        es = emails_em(p["email_publico"])
        if es: return es[0], "botão de contato do perfil"
    link = (p.get("link_bio") or "").strip()
    if not link: return None, None
    r = baixar(link)
    if not r: return None, None
    pag, final = r
    es = emails_em(pag)
    if es: return es[0], f"link na bio ({final})"
    # site da empresa: links externos da página de links, página inicial e páginas de contato
    # o link na bio pode ser o próprio site ou uma página de links: tenta ele e até 2 sites que ele aponta
    candidatas = [final]
    for href in re.findall(r'href=["\']([^"\'#]+)["\']', pag)[:30]:
        u = urllib.parse.urljoin(final, href)
        h = urllib.parse.urlparse(u).netloc
        if u.startswith("http") and u.rstrip("/") != final.rstrip("/") and not re.search(r"instagram|tiktok|facebook|youtube|wa\.me|whatsapp|twitter|x\.com|linkedin|t\.me|spotify", h) and u not in candidatas:
            candidatas.append(u)
    for site in candidatas[:3]:
        r2 = baixar(site) if site != final else (pag, final)
        if not r2: continue
        home, fhome = r2
        es = emails_em(home)
        if es: return es[0], f"site da empresa ({fhome})"
        base = "{0.scheme}://{0.netloc}".format(urllib.parse.urlparse(fhome))
        tentativas = list(dict.fromkeys(links_contato(home, fhome) + [base + c for c in CONTATO]))[:3]
        for u in tentativas:
            r3 = baixar(u)
            if r3:
                es = emails_em(r3[0])
                if es: return es[0], f"página de contato ({r3[1]})"
    return None, None

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("perfis"); ap.add_argument("--saida", default="leads/lista.csv")
    a = ap.parse_args()
    perfis = json.loads(pathlib.Path(a.perfis).read_text(encoding="utf-8"))
    cit = lambda v: f"\"{(v or {}).get('citacao')}\" ({(v or {}).get('url')})" if (v or {}).get("citacao") else ""
    linhas, com = [], 0
    for p in perfis:
        if p.get("descartado"): continue
        e, fonte = procurar(p)
        p["email"], p["email_fonte"] = (e or "sem contato"), (fonte or "")
        com += bool(e)
        linhas.append([p["perfil"], p["rede"], p["link"], p.get("negocio", ""), cit(p.get("dor")), cit(p.get("sonho")), cit(p.get("objecao")), p["email"], p["email_fonte"]])
        print(f"@{p['perfil']}: {e or 'sem contato'}{' · ' + fonte if fonte else ''}")
    pathlib.Path(a.perfis).write_text(json.dumps(perfis, ensure_ascii=False, indent=1), encoding="utf-8")
    with open(a.saida, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f); w.writerow(["nome do perfil", "rede", "link", "negócio", "dor", "sonho", "objeção", "e-mail", "fonte do e-mail"]); w.writerows(linhas)
    print(f"\n{len(linhas)} lead(s) · {com} com e-mail · {len(linhas) - com} sem contato · {a.saida}")

if __name__ == "__main__":
    main()
