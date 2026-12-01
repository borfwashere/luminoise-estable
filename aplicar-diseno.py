#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Aplica las correcciones de diseno a tesis-luminoise.html preservando UTF-8.

Se ejecuta ANTES de generar-standalone.py. Todas las sustituciones son
 literales y se verifican: si un patron no aparece exactamente una vez, aborta.
"""

import io
import os
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
F = os.path.join(BASE, "tesis-luminoise.html")

CAMBIO = [
    # -- contraste: opacidades demasiado bajas sobre azul
    ("--muted: rgba(245, 245, 245, 0.55);",
     "--muted: rgba(245, 245, 245, 0.82);"),
    ("    color: rgba(245, 245, 245, 0.7);\n    max-width: 740px;",
     "    color: rgba(245, 245, 245, 0.9);\n    max-width: 66ch;"),
    ("  nav.toc a {\n    color: rgba(245, 245, 245, 0.65);",
     "  nav.toc a {\n    color: rgba(245, 245, 245, 0.88);"),
    ("    color: rgba(245, 245, 245, 0.55);\n    font-weight: 400;",
     "    color: rgba(245, 245, 245, 0.88);\n    font-weight: 400;"),
    ("  footer.site {", "  footer.site {"),  # marcador, no-op
    # .muted e figcaption compartian opacidad; se suben explicitamente
    ("  .muted { color: rgba(245, 245, 245, 0.5); font-size: .92rem; }",
     "  .muted { color: rgba(245, 245, 245, 0.82); font-size: .92rem; }"),
    # -- medida de lectura
    ("  .wrap { max-width: 1100px; margin: 0 auto; padding: 32px 20px 80px; }",
     "  .wrap { max-width: 1100px; margin: 0 auto; padding: 32px 20px 80px; }\n"
     "  /* Medida de lectura: 66ch. Sin esto los parrafos llegaban a 89 caracteres,\n"
     "     por encima del rango comodo (65-75) para texto corrido. */\n"
     "  .wrap p, .thesis p, .card p { max-width: 66ch; }"),
    # -- text-wrap
    ("    text-transform: uppercase;\n  }\n  .sub {",
     "    text-transform: uppercase;\n    text-wrap: balance;\n  }\n  .sub {"),
    ("    line-height: 1.45;\n  }\n  .hero-actions",
     "    line-height: 1.45;\n    text-wrap: pretty;\n  }\n  .hero-actions"),
    ("    margin: 0 0 16px;\n    color: #f5f5f5;\n  }\n  h3 {",
     "    margin: 0 0 16px;\n    color: #f5f5f5;\n    text-wrap: balance;\n  }\n  h3 {"),
    ("    color: #edff45;\n    margin: 28px 0 10px;\n  }\n  p { color: rgba(245, 245, 245, 0.88); }",
     "    color: #edff45;\n    margin: 28px 0 10px;\n    text-wrap: balance;\n  }\n"
     "  p { color: rgba(245, 245, 245, 0.92); text-wrap: pretty; }"),
    # -- figcaption: padding y contraste
    ("  .fig figcaption {\n    padding: 10px 12px;\n    font-size: .88rem;\n"
     "    color: rgba(245, 245, 245, 0.55);",
     "  .fig figcaption {\n    padding: 12px 14px;\n    font-size: .88rem;\n"
     "    color: rgba(245, 245, 245, 0.85);"),
    ("    text-transform: none;\n    line-height: 1.5;\n  }\n  .fig figcaption strong {",
     "    text-transform: none;\n    line-height: 1.55;\n    text-wrap: pretty;\n  }\n  .fig figcaption strong {"),
    # -- jerarquia: .card h4 -> .card h3.card-title
    ("  .card h4 {\n    margin: 0 0 8px;",
     "  .card h3.card-title {\n    margin: 28px 0 8px;"),
    ("    font-weight: 400;\n    color: #edff45;\n  }\n  .card p",
     "    font-weight: 400;\n    color: #edff45;\n    text-wrap: balance;\n  }\n  .card p"),
]


def main():
    with io.open(F, "r", encoding="utf-8") as f:
        txt = f.read()

    cambios = 0
    for viejo, nuevo in CAMBIO:
        if viejo == nuevo:
            continue
        n = txt.count(viejo)
        if n != 1:
            print("ABORTADO: patron encontrado %d veces (se esperaba 1):" % n)
            print("  %r" % viejo[:70])
            return 1
        txt = txt.replace(viejo, nuevo)
        cambios += 1

    # jerarquia h4 -> h3 dentro de .card
    h4 = txt.count("<h4>")
    if h4:
        txt = txt.replace("<h4>", '<h3 class="card-title">').replace("</h4>", "</h3>")
        print("  h4 -> h3.card-title: %d" % h4)

    with io.open(F, "w", encoding="utf-8", newline="\n") as f:
        f.write(txt)

    print("tesis-luminoise.html: %d reemplazos de CSS aplicados" % cambios)
    return 0


if __name__ == "__main__":
    sys.exit(main())