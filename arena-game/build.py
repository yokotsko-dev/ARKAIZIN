import re
files = ['engine/config','engine/abilities','engine/home','engine/styles','engine/levels','engine/missions','engine/goals','engine/banners','engine/gacha','engine/draft','data/banners','ui/clock','ui/sfx','engine/deck','ui/save','ui/cardface','ui/coin','ui/detail','ui/gacha','engine/match','engine/events','engine/ai','data/names','data/reasons','data/sample','ui/battle','ui/online','ui/draft','ui/decks','ui/artstatus','ui/app']
js = '\n'.join(open(f'src/{f}.js').read() for f in files)
js = re.sub(r'^import .*\n', '', js, flags=re.M)
js = re.sub(r'^export ', '', js, flags=re.M)
js = js.replace('const PROPOSED', 'const PROPOSED', 1).replace('// Pure rules', 'const C = CONFIRMED, P = PROPOSED, E = ELEMENT;\n// Pure rules', 1)
html = open('index.html').read().replace('<script type="module" src="src/ui/app.js"></script>', f'<script type="module">\n{js}</script>')
open(__import__('sys').argv[1] if len(__import__('sys').argv) > 1 else '/mnt/user-data/outputs/three-gates.html','w').write(html)
