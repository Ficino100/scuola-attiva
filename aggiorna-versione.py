#!/usr/bin/env python3
"""Da lanciare prima di ogni pubblicazione: segna una versione nuova del sito.
Chi ha il sito o l'app aperti la riceve appena ci torna (si ricarica da solo)."""
import json, re, time
v = time.strftime('%Y%m%d%H%M%S')
s = open('index.html').read()
s = re.sub(r'<meta name="sad-version" content="[^"]*">', f'<meta name="sad-version" content="{v}">', s)
# Il codice di votazioni e proposte porta la versione nel nome: nessun browser può tenerne una copia vecchia.
s = re.sub(r'src="fb\.js(\?v=[^"]*)?"', f'src="fb.js?v={v}"', s)
open('index.html', 'w').write(s)
json.dump({'v': v}, open('version.json', 'w'))
w = open('sw.js').read()
w = re.sub(r"const C='sad-[^']*';", f"const C='sad-{v}';", w)
open('sw.js', 'w').write(w)
print('versione', v)
