#!/usr/bin/env python3
"""Build the Fiesoli Capital static site.

Sources            -> Output (committed, served by GitHub Pages)
src/pages/*.html   -> /<out>            (front matter: title, description, path, out, ...)
content/blog/*.md  -> /blog/<slug>.html (front matter: title, date, description, category)
blog index         -> /blog/index.html
sitemap            -> /sitemap.xml

Spanish: src/pages/es/*.html -> /es/..., content/blog/es/*.md -> /es/blog/<slug>.html.
Partials in src/partials/es/ override the English ones for Spanish pages.
Give each page `alt:` (the other language's path) so the EN/ES switch and hreflang tags work.

Usage:  python3 scripts/build.py          (no dependencies, Python 3.8+)
To publish a blog post: add content/blog/YYYY-MM-DD-slug.md, run this script, commit, push.
"""
import datetime as dt
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
SITE = "https://www.fiesolicapital.com"
VERSION = dt.datetime.now().strftime("%Y%m%d%H%M")  # cache-busting stamp, changes every build

INDUSTRIES = [
    ("Restaurants & food", "M7 3v8a2 2 0 0 0 4 0V3M9 3v18M16 21V3c-2 1.5-3 4-3 8h3"),
    ("Construction", "M3 18h18M5 18v-3a7 7 0 0 1 14 0v3M10 9V5h4v4"),
    ("Trucking & transport", "M2 7h12v9H2zM14 10h4l3 3v3h-7M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"),
    ("Retail", "M4 8h16l-1.5 12h-13zM8 8a4 4 0 0 1 8 0"),
    ("Healthcare", "M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11zM12 10v5M9.5 12.5h5"),
    ("Auto repair", "M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8 6.2 21l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"),
    ("Beauty & salons", "M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8.5 7.5 20 19M8.5 16.5 20 5"),
    ("E-commerce", "M3 4h2l2.5 11h11l2-8H6.5M10 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z"),
    ("Manufacturing", "M3 21V10l6 4V10l6 4V5h6v16zM7 18h2M12 18h2M17 18h2"),
    ("Professional services", "M4 8h16v12H4zM9 8V5h6v3M4 13h16"),
    ("Real estate", "M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6"),
    ("Wholesale & distribution", "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"),
]


INDUSTRIES_ES = [
    "Restaurantes y comida", "Construcción", "Transporte y camiones", "Comercio minorista", "Salud",
    "Taller mecánico", "Belleza y salones", "Comercio electrónico", "Manufactura",
    "Servicios profesionales", "Bienes raíces", "Mayoreo y distribución",
]
MONTHS_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
             "septiembre", "octubre", "noviembre", "diciembre"]
TEXT = {
    "en": {"prefix": "", "read": "min read", "more": "Read article →",
           "blog_title": "Business Funding Blog | Fiesoli Capital",
           "blog_desc": "Guides on working capital, business credit, equipment financing and running a stronger small business."},
    "es": {"prefix": "/es", "read": "min de lectura", "more": "Leer artículo →",
           "blog_title": "Blog de financiamiento para negocios | Fiesoli Capital",
           "blog_desc": "Guías sobre capital de trabajo, crédito comercial, financiamiento de equipos y cómo fortalecer su pequeño negocio."},
}


def read_front_matter(text):
    meta, body = {}, text
    if text.startswith("---"):
        _, fm, body = text.split("---", 2)
        for line in fm.strip().splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip()
    return meta, body.lstrip("\n")


def partial(name, lang="en"):
    local = SRC / "partials" / lang / f"{name}.html"
    if lang != "en" and local.exists():
        return local.read_text()
    return (SRC / "partials" / f"{name}.html").read_text()


def render(tpl, ctx):
    lang = ctx.get("lang", "en")
    tpl = re.sub(r"\{\{>\s*(\w+)\s*\}\}", lambda m: partial(m.group(1), lang), tpl)
    return re.sub(r"\{\{(\w+)\}\}", lambda m: str(ctx.get(m.group(1), "")), tpl)


def page(body, meta):
    lang = meta.get("lang", "en")
    path = meta.get("path", "/")
    alt = meta.get("alt", "/es/" if lang == "en" else "/")
    en_path, es_path = (path, alt) if lang == "en" else (alt, path)
    hreflang = (f'<link rel="alternate" hreflang="en" href="{SITE}{en_path}">'
                f'<link rel="alternate" hreflang="es" href="{SITE}{es_path}">'
                f'<link rel="alternate" hreflang="x-default" href="{SITE}{en_path}">')
    ctx = {
        "lang": lang, "alt": alt, "hreflang": hreflang,
        "og_locale": "es_US" if lang == "es" else "en_US",
        "title": html.escape(meta.get("title", "Fiesoli Capital"), quote=True),
        "description": html.escape(meta.get("description", ""), quote=True),
        "path": meta.get("path", "/"),
        "og_type": meta.get("og_type", "website"),
        "body_class": meta.get("body_class", ""),
        "extra_head": meta.get("extra_head", "").replace("{{version}}", VERSION),
        "extra_scripts": meta.get("extra_scripts", "").replace("{{version}}", VERSION),
        "version": VERSION,
    }
    full = partial("head", lang) + partial("header", lang) + body + partial("footer", lang)
    return render(full, {**ctx, **meta.get("ctx", {})})


# ---------- minimal Markdown (headings, paragraphs, lists, quotes, bold, italic, links) ----------
def inline(s):
    s = html.escape(s, quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", s)
    s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)",
               lambda m: f'<a href="{html.escape(m.group(2), quote=True)}">{m.group(1)}</a>', s)
    return s


def markdown(md):
    out, para, lst, ltype = [], [], [], None

    def flush():
        nonlocal para, lst, ltype
        if para:
            out.append("<p>" + inline(" ".join(para)) + "</p>")
            para = []
        if lst:
            out.append(f"<{ltype}>" + "".join(f"<li>{inline(i)}</li>" for i in lst) + f"</{ltype}>")
            lst, ltype = [], None

    for raw in md.splitlines():
        line = raw.rstrip()
        if not line.strip():
            flush()
            continue
        m = re.match(r"^(#{2,4})\s+(.*)", line)
        if m:
            flush()
            n = len(m.group(1))
            out.append(f"<h{n}>{inline(m.group(2))}</h{n}>")
            continue
        m = re.match(r"^\s*[-*]\s+(.*)", line)
        if m:
            if para or ltype == "ol":
                flush()
            ltype = "ul"
            lst.append(m.group(1))
            continue
        m = re.match(r"^\s*\d+[.)]\s+(.*)", line)
        if m:
            if para or ltype == "ul":
                flush()
            ltype = "ol"
            lst.append(m.group(1))
            continue
        if line.startswith(">"):
            flush()
            out.append("<blockquote><p>" + inline(line.lstrip("> ")) + "</p></blockquote>")
            continue
        if lst:
            flush()
        para.append(line.strip())
    flush()
    return "\n".join(out)


def human_date(d, lang="en"):
    if lang == "es":
        return f"{d.day} de {MONTHS_ES[d.month - 1]} de {d.year}"
    return f"{d.strftime('%B')} {d.day}, {d.year}"


def card(p, lang="en"):
    t = TEXT[lang]
    return (
        f'<a class="post-card" href="{t["prefix"]}/blog/{p["slug"]}.html">'
        f'<span class="post-card__cat">{html.escape(p["category"])}</span>'
        f'<h3>{html.escape(p["title"])}</h3>'
        f'<p>{html.escape(p["description"])}</p>'
        f'<span class="post-card__meta">{human_date(p["date"], lang)} · {p["read_time"]} {t["read"]}</span>'
        f'<span class="post-card__more">{t["more"]}</span></a>'
    )


def load_posts(lang="en"):
    posts = []
    today = dt.date.today()
    folder = ROOT / "content" / "blog" / ("es" if lang == "es" else "")
    for f in sorted(folder.glob("*.md")):
        meta, body = read_front_matter(f.read_text())
        m = re.match(r"(\d{4}-\d{2}-\d{2})-(.+)\.md$", f.name)
        if not m:
            raise SystemExit(f"Bad post filename (use YYYY-MM-DD-slug.md): {f.name}")
        date = dt.date.fromisoformat(meta.get("date", m.group(1)))
        if date > today:  # scheduled for later
            continue
        words = len(re.findall(r"\w+", body))
        posts.append({
            "slug": m.group(2), "date": date, "body": body,
            "title": meta.get("title", m.group(2).replace("-", " ").title()),
            "description": meta.get("description", ""),
            "category": meta.get("category", "Funding"),
            "read_time": max(1, round(words / 220)),
        })
    posts.sort(key=lambda p: p["date"], reverse=True)
    return posts


def industries_html(row, apply_href="/apply.html"):
    # 4 copies: the first is the real list, the rest are visual duplicates for the seamless marquee loop
    out = []
    for i, (n, d) in enumerate(row * 4):
        dup = i >= len(row)
        attrs = ' class="dup" aria-hidden="true"' if dup else ""
        tab = ' tabindex="-1"' if dup else ""
        out.append(f'<li{attrs}><a href="{apply_href}"{tab}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{html.escape(n)}</a></li>')
    return "".join(out)


def main():
    written = []

    def write(rel, content):
        path = ROOT / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content)
        written.append(rel)

    half = len(INDUSTRIES) // 2
    ctx_by_lang = {
        "en": {
            # each row repeated so the CSS marquee can loop seamlessly
            "industries_a": industries_html(INDUSTRIES[:half]),
            "industries_b": industries_html(INDUSTRIES[half:]),
        },
        "es": {
            "industries_a": industries_html([(n, d) for n, (_, d) in zip(INDUSTRIES_ES[:half], INDUSTRIES[:half])], "/es/apply.html"),
            "industries_b": industries_html([(n, d) for n, (_, d) in zip(INDUSTRIES_ES[half:], INDUSTRIES[half:])], "/es/apply.html"),
        },
    }

    page_urls = []
    for lang, folder in (("en", SRC / "pages"), ("es", SRC / "pages" / "es")):
        for f in sorted(folder.glob("*.html")):
            meta, body = read_front_matter(f.read_text())
            meta.setdefault("lang", lang)
            meta["ctx"] = ctx_by_lang[lang]
            write(meta["out"], page(body, meta))
            page_urls.append(meta["path"])

    posts_by_lang = {lang: load_posts(lang) for lang in ("en", "es")}
    slugs = {lang: {p["slug"] for p in ps} for lang, ps in posts_by_lang.items()}
    post_urls = []
    for lang, posts in posts_by_lang.items():
        t, other = TEXT[lang], ("es" if lang == "en" else "en")
        o = TEXT[other]
        tdir = SRC / "templates" / ("es" if lang == "es" else "")
        write(f"{t['prefix'].lstrip('/')}/blog/index.html".lstrip("/"), page((tdir / "blog.html").read_text(), {
            "title": t["blog_title"], "description": t["blog_desc"], "lang": lang,
            "path": f"{t['prefix']}/blog/", "alt": f"{o['prefix']}/blog/", "body_class": "page-blog",
            "ctx": {"post_cards": "".join(card(p, lang) for p in posts)},
        }))
        post_urls.append(f"{t['prefix']}/blog/")

        post_tpl = (tdir / "post.html").read_text()
        for p in posts:
            related = [q for q in posts if q["slug"] != p["slug"]][:3]
            url = f"{t['prefix']}/blog/{p['slug']}.html"
            alt = f"{o['prefix']}/blog/{p['slug']}.html" if p["slug"] in slugs[other] else f"{o['prefix']}/blog/"
            ld = json.dumps({
                "@context": "https://schema.org", "@type": "BlogPosting", "inLanguage": lang,
                "headline": p["title"], "description": p["description"],
                "datePublished": p["date"].isoformat(),
                "author": {"@type": "Organization", "name": "Fiesoli Capital"},
                "publisher": {"@type": "Organization", "name": "Fiesoli Capital",
                              "logo": {"@type": "ImageObject", "url": f"{SITE}/assets/img/logo.png"}},
                "mainEntityOfPage": f"{SITE}{url}",
            }, ensure_ascii=False)
            write(url.lstrip("/"), page(post_tpl, {
                "title": f"{p['title']} | Fiesoli Capital", "lang": lang, "alt": alt,
                "description": p["description"], "path": url,
                "og_type": "article", "body_class": "page-post",
                "extra_head": f'<script type="application/ld+json">{ld}</script>',
                "ctx": {
                    "post_title": html.escape(p["title"]), "category": html.escape(p["category"]),
                    "date": p["date"].isoformat(), "date_human": human_date(p["date"], lang),
                    "read_time": p["read_time"], "content": markdown(p["body"]),
                    "related_cards": "".join(card(q, lang) for q in related),
                },
            }))
            post_urls.append(url)

    urls = page_urls + post_urls
    sitemap = ['<?xml version="1.0" encoding="UTF-8"?>',
               '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sitemap += [f"  <url><loc>{SITE}{u}</loc></url>" for u in urls]
    sitemap.append("</urlset>")
    write("sitemap.xml", "\n".join(sitemap) + "\n")

    print(f"Built {len(written)} files ({len(posts_by_lang['en'])} EN + {len(posts_by_lang['es'])} ES blog posts):")
    for w in written:
        print("  " + w)


if __name__ == "__main__":
    main()
