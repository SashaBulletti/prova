#!/usr/bin/env python3
"""Crea stampa.html: le 100 carte impaginate su fogli A4, 9 per foglio (3 x 3), con i segni per tagliare.
Poi fai_pdf.js lo trasforma in carte_da_stampare.pdf.
Stampa al 100% (dimensione reale, NON "adatta alla pagina"): ogni carta viene 63 x 88 mm.
"""
import os
from azioni import AZIONI
from genera_carte import carta_html, retro_html, STILE, QUI

W, H = 63, 88                     # mm, carta
MX, MY = (210 - 3 * W) / 2, (297 - 3 * H) / 2   # margini del foglio

def disegno(i):
    for ext in ("png", "jpg"):
        p = os.path.join(QUI, "disegni", f"{i:03d}.{ext}")
        if os.path.exists(p):
            return p
    return None

carte = [carta_html(i, g, t, c, disegno(i), e) for i, (g, t, c, e) in enumerate(AZIONI, start=1)]

def segni():
    """Trattini fuori dalla griglia, in corrispondenza di ogni taglio."""
    s = []
    for k in range(4):
        x, y = MX + k * W, MY + k * H
        s.append(f'<i class="v" style="left:{x}mm;top:{MY - 7}mm"></i><i class="v" style="left:{x}mm;top:{MY + 3 * H + 2}mm"></i>')
        s.append(f'<i class="o" style="top:{y}mm;left:{MX - 7}mm"></i><i class="o" style="top:{y}mm;left:{MX + 3 * W + 2}mm"></i>')
    return "".join(s)

import sys
# Spostamento del retro in mm (x verso destra, y verso il basso, guardando il retro), se la stampante non e' precisa.
# Si misura con il foglio di prova:  python3 stampa.py --prova   poi   python3 stampa.py --sposta 1.5,-1
SPOSTA = (0.0, 0.0)
if "--sposta" in sys.argv:
    SPOSTA = tuple(float(x) for x in sys.argv[sys.argv.index("--sposta") + 1].split(","))
ABBONDA = 4                       # il viola del retro esce di 4 mm dalle carte: uno spostamento piccolo non lascia bianco
RETRO = retro_html()
sx, sy = SPOSTA
retro = (f'<section class="foglio"><div class="abbonda" style="left:{MX - ABBONDA + sx}mm;top:{MY - ABBONDA + sy}mm;'
         f'width:{3 * W + 2 * ABBONDA}mm;height:{3 * H + 2 * ABBONDA}mm"></div>'
         f'<div class="griglia" style="left:{MX + sx}mm;top:{MY + sy}mm">{RETRO * 9}</div>'
         '<div class="nota">Mostrometro · retro delle carte</div></section>')
SOLO_RETRO = "--solo-retro" in sys.argv
PROVA = "--prova" in sys.argv

fogli = []
for f in range(0, len(carte), 9):
    gruppo = carte[f:f + 9]
    fogli.append(f'<section class="foglio">{segni()}<div class="griglia">{"".join(gruppo)}</div>'
                 f'<div class="nota">Mostrometro · foglio {f // 9 + 1} di {(len(carte) + 8) // 9} · stampa al 100%, poi taglia lungo i segni</div></section>')
    fogli.append(retro)          # dopo ogni fronte il suo retro: stampa fronte-retro, lato lungo
if SOLO_RETRO:
    fogli = [retro]

def righello(orizz):
    """Sul retro: tacche da -6 a +6 mm al centro del foglio. Sul fronte c'e' una sola linea al centro."""
    t = []
    for k in range(-6, 7):
        lung = 9 if k % 2 == 0 else 5
        if orizz:
            t.append(f'<i class="tk" style="left:{105 + k}mm;top:{60 - lung / 2}mm;width:.25mm;height:{lung}mm"></i>')
            if k % 2 == 0: t.append(f'<b class="nm" style="left:{105 + k - 2}mm;top:{65.5 + (3 if k % 4 else 0)}mm">{k}</b>')
        else:
            t.append(f'<i class="tk" style="top:{148.5 + k}mm;left:{150 - lung / 2}mm;height:.25mm;width:{lung}mm"></i>')
            if k % 2 == 0: t.append(f'<b class="nm" style="top:{148.5 + k - 1}mm;left:{155.5 + (4 if k % 4 else 0)}mm">{k}</b>')
    return "".join(t)
if PROVA:
    fronte = ('<section class="foglio"><div class="istr-p">FRONTE · Stampa queste 2 pagine fronte-retro (lato lungo, 100%), '
              'poi guarda il foglio controluce dal lato del RETRO.</div>'
              '<i class="tk" style="left:105mm;top:48mm;width:.35mm;height:24mm"></i>'
              '<i class="tk" style="top:148.5mm;left:138mm;height:.35mm;width:24mm"></i></section>')
    dietro = ('<section class="foglio"><div class="istr-p">RETRO · Guarda controluce: la linea nera del fronte cade su un numero.<br>'
              'Numero sul righello in alto = X, numero sul righello a destra = Y. Se cadono tutti e due sullo 0 va gia\' bene.</div>'
              f'<div class="et" style="left:80mm;top:44mm">X</div>{righello(True)}'
              f'<div class="et" style="left:170mm;top:146mm">Y</div>{righello(False)}</section>')
    fogli = [fronte, dietro]

PAGINA = STILE + f'''
@page{{size:A4;margin:0}}
body{{display:block;padding:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.foglio{{position:relative;width:210mm;height:297mm;overflow:hidden;page-break-after:always;break-after:page}}
.griglia{{position:absolute;left:{MX}mm;top:{MY}mm;display:grid;grid-template-columns:repeat(3,{W}mm);grid-auto-rows:{H}mm}}
.carta{{border-radius:0;box-shadow:none}}
.v,.o{{position:absolute;background:#000}} .v{{width:.2mm;height:5mm}} .o{{height:.2mm;width:5mm}}
.nota{{position:absolute;left:0;right:0;bottom:4mm;text-align:center;font-size:2.6mm;color:#888}}
.abbonda{{position:absolute;background:#4a1fa8}}
.tk{{position:absolute;background:#000}} .nm{{position:absolute;font-size:2.3mm;line-height:2mm;width:4mm;text-align:center;font-weight:600}}
.et{{position:absolute;font-size:6mm;font-weight:700}} .istr-p{{position:absolute;left:15mm;right:15mm;top:200mm;font-size:4mm;text-align:center;color:#333}}
'''
html = '<!doctype html><meta charset="utf-8"><title>Carte da stampare</title><style>' + PAGINA + "</style>\n" + "\n".join(fogli)
nome = "prova_allineamento.html" if PROVA else ("stampa_retro.html" if SOLO_RETRO else "stampa.html")
open(os.path.join(QUI, nome), "w", encoding="utf8").write(html)
print("scritto:", len(fogli), "fogli,", sum(1 for i in range(1, 101) if disegno(i)), "carte con disegno")
