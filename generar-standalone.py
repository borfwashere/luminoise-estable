#!/usr/bin/env python3
"""Incrusta CSS, tipografia e imagenes dentro de tesis-luminoise.html.

Deja el HTML como un unico archivo autocontenido: se abre con doble clic,
sin servidor local y sin depender de las carpetas assets/ ni styles/.

    python generar-standalone.py
"""

import base64
import os
import re
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
ORIGEN = os.path.join(BASE, "tesis-luminoise.html")

CSS_ORDEN = ["tokens.css", "fonts.css", "base.css", "components.css"]
CSS_DIR = os.path.join(BASE, "styles", "sisifo")

MIME = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
}


def data_uri(ruta):
    ext = os.path.splitext(ruta)[1].lower()
    mime = MIME.get(ext)
    if not mime:
        raise SystemExit("tipo sin MIME conocido: %s" % ext)
    with open(ruta, "rb") as f:
        raw = f.read()
    return "data:%s;base64,%s" % (mime, base64.b64encode(raw).decode("ascii"))


def leer_css(nombre):
    with open(os.path.join(CSS_DIR, nombre), "r", encoding="utf-8") as f:
        return f.read()


def incrustar_fuente(css):
    """Sustituye cada url(../fonts/...) por su propio data URI.

    Resolver la ruta por coincidencia es imprescindible: con mas de una
    fuente, incrustar siempre la misma sustituiria una por otra en silencio.
    """
    cache = {}

    def reemplazar(m):
        ruta_rel = m.group(2)
        if ruta_rel not in cache:
            cache[ruta_rel] = data_uri(os.path.join(CSS_DIR, ruta_rel))
        return "url(%s)" % cache[ruta_rel]

    nuevo, n = re.subn(
        r"url\(\s*(['\"]?)(\.\./fonts/[^'\"]+)\1\s*\)",
        reemplazar,
        css,
    )
    if n == 0:
        raise SystemExit("no se encontro la url del woff2 en los CSS")
    if len(set(cache.values())) != len(cache):
        raise SystemExit("dos rutas distintas resuelven al mismo binario")
    return nuevo, sorted(cache)


def incrustar_links(html, css):
    """Quita los <link rel=stylesheet> y mete un <style> con el CSS unido."""
    patron = re.compile(
        r'[ \t]*<link\s+rel="stylesheet"\s+href="styles/sisifo/([^"]+)"\s*>\s*\n',
        re.IGNORECASE,
    )
    bloque = "<style>\n%s\n</style>\n" % css.strip()
    encontrados = patron.findall(html)
    faltan = [c for c in CSS_ORDEN if c not in encontrados]
    if faltan:
        raise SystemExit(
            "faltan <link> esperados: %s\n"
            "El HTML ya esta incrustado (no tiene <link> a styles/sisifo/).\n"
            "Este script solo corre sobre la version con CSS externo: no se puede\n"
            "volver a aplicar encima de un archivo ya autocontenido."
            % ", ".join(faltan)
        )

    # subn() insertaria el bloque completo en cada coincidencia: el CSS debe
    # aparecer una sola vez, y el resto de <link> desaparecer.
    estado = {"hecho": False}

    def reemplazar(m):
        if estado["hecho"]:
            return ""
        estado["hecho"] = True
        return bloque

    html = patron.sub(reemplazar, html)
    return html, len(encontrados)


def incrustar_imagenes(html):
    """Sustituye cada src="assets/..." por un data URI.

    Se conservan los atributos posteriores (alt, loading, etc.): el patron los
    captura en `rest` y hay que reinsertarlos. Descartarlos rompia el HTML y
    dejaba que el parser se tragase la etiqueta siguiente, p. ej. <figcaption>.
    """
    rutas = []

    def limpiar(resto):
        """Quita loading=lazy (innecesario con data URI) y normaliza espacios."""
        resto = re.sub(r'\s+loading="[^"]*"', "", resto)
        return " " + resto.strip() if resto.strip() else ""

    def reemplazar(m):
        ruta_rel = m.group(1)
        ruta_abs = os.path.join(BASE, ruta_rel.replace("/", os.sep))
        if not os.path.isfile(ruta_abs):
            raise SystemExit("no existe la imagen: %s" % ruta_rel)
        rutas.append(ruta_rel)
        # `rest` no incluye el '>' final del tag (queda fuera del patron),
        # asi que hay que cerrarlo explicitamente aqui.
        return 'src="%s"%s>' % (data_uri(ruta_abs), limpiar(m.group("rest")))

    patron = re.compile(r'src="(assets/[^"]+)"(?P<rest>[^>]*)>')
    html, n = patron.subn(reemplazar, html)
    if n == 0:
        raise SystemExit("no se encontro ninguna imagen para incrustar")
    return html, n, rutas


def validar(html, orig):
    """Comprueba que el HTML sigue bien formado antes de sobrescribirlo.

    Sin esto, un error al reinsertar atributos pasaba desapercibido y rompia
    el DOM en silencio (el navegador se comia la etiqueta siguiente).
    """
    problemas = []

    # 1. Tags img bien cerrados: deben terminar en '>' y no contener '<' interno.
    img_orig = re.findall(r'<img[^>]*>', orig)
    img_new = re.findall(r'<img[^>]*>', html)
    if len(img_orig) != len(img_new):
        problemas.append("numero de img distinto: %d -> %d" % (len(img_orig), len(img_new)))
    for tag in img_new:
        if not tag.endswith(">"):
            problemas.append("img sin cierre >: %s" % tag[:60])

    # 1b. El fallo que ocurrio: <img ... <figcaption> — el '>' del img se perdia
    # y el parser se comia la etiqueta siguiente. Se detecta buscando un '<'
    # entre el inicio del img y su primer '>'.
    for m in re.finditer(r"<img\b", html):
        resto = html[m.end():]
        cierre = resto.find(">")
        if cierre == -1:
            problemas.append("img sin cerrar en absoluto")
        elif "<" in resto[:cierre]:
            problemas.append("img malformado: hay un '<' dentro del tag -> %s" % resto[:60])

    # 2. figcaption conservados
    if orig.count("<figcaption") != html.count("<figcaption"):
        problemas.append("figcaption: %d -> %d" % (orig.count("<figcaption"), html.count("<figcaption")))

    # 3. alt conservados
    alts_orig = len(re.findall(r'<img[^>]*\salt="', orig))
    alts_new = len(re.findall(r'<img[^>]*\salt="', html))
    if alts_orig != alts_new:
        problemas.append("alt perdidos: %d -> %d" % (alts_orig, alts_new))

    return problemas


def main():
    with open(ORIGEN, "r", encoding="utf-8") as f:
        original = f.read()

    html = original

    css = "\n".join(leer_css(n) for n in CSS_ORDEN)
    css, fuentes = incrustar_fuente(css)
    html, n_links = incrustar_links(html, css)
    html, n_imgs, rutas = incrustar_imagenes(html)

    problemas = validar(html, original)
    if problemas:
        print("ABORTADO: el HTML generado no es valido. No se escribio nada.")
        for p in problemas:
            print("  - %s" % p)
        raise SystemExit(1)

    restantes = re.findall(r'(?:src|href)="(?!#|https?:|data:|mailto:)([^"]+)"', html)
    externos = [r for r in restantes if r.endswith((".png", ".jpg", ".css", ".js", ".woff2", ".woff"))]

    with open(ORIGEN, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)

    kb = os.path.getsize(ORIGEN) / 1024.0
    print("tesis-luminoise.html regenerado")
    print("  <link> -> <style> : %d" % n_links)
    print("  tipografias incrustadas : %d" % len(fuentes))
    for f in fuentes:
        print("      %s" % f)
    print("  imagenes incrustadas : %d (alt conservados)" % n_imgs)
    for r in rutas:
        print("      %s" % r)
    if externos:
        print("AVISO: quedan referencias externas: %s" % ", ".join(sorted(set(externos))))
    else:
        print("  referencias externas restantes: 0 (archivo autocontenido)")
    print("  peso final: %.1f KB" % kb)


if __name__ == "__main__":
    main()