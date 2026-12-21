# Generuje geometry.js (monolit + przestrzenie cięć) z oryginalnego wektora logo. Uruchom w tym folderze: python3 build-geometry.py (wymaga shapely, svgpathtools).
import re,json
from svgpathtools import parse_path
from shapely.geometry import Polygon
from shapely.ops import unary_union
src=open('../../../lib/brand/owo-mark.ts').read()
g=lambda n:re.search('export const '+n+' = "([^"]+)"',src).group(1)
def poly(d,n=900):
    p=parse_path(d);pts=[p.point(i/n) for i in range(n)];return Polygon([(z.real,z.imag) for z in pts]).buffer(0)
top,S,bot=poly(g('MARK_TOP')),poly(g('MARK_S'),2400),poly(g('MARK_BOTTOM'))
# заполнение верхнего зазора (как в монолите): нижняя грань клина идёт прямо к выемке S
fill_d="M161 422.6 L236.5 447.5 L316.4 452 L316.4 394 Q316.4 368.12 290 368.12 L248 368.12 L200 395 Z"
F=poly(fill_d,400)
def mirror(P):
    from shapely.affinity import scale
    return scale(P,1,-1,origin=(0,498.5))
Fb=mirror(F)
final=unary_union([top,S,bot])
mono=unary_union([final,F,Fb]).buffer(0.6).buffer(-0.6)
# зазоры = монолит минус финальный знак
gaps=mono.difference(final).buffer(-0.2).buffer(0.2)
gs=sorted([p for p in getattr(gaps,'geoms',[gaps]) if p.area>20],key=lambda p:p.centroid.y)
def path(P,tol=0.15):
    P=P.simplify(tol)
    rings=[P.exterior]+list(P.interiors)
    return ' '.join('M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in list(r.coords)[:-1])+'Z' for r in rings)
print('mono type',mono.geom_type,len(list(mono.interiors)) if mono.geom_type=='Polygon' else '', 'gaps',[round(p.area) for p in gs])
json.dump({'mono':path(mono),'gapTop':path(gs[0]),'gapBottom':path(gs[-1])},open('geo.json','w'))
s=open('../../../docs/brand/logo/owo_logo_black.svg').read()
d=re.findall(r' d="([^"]+)"',s)[0]
subs=['M'+x.strip() for x in d.split('M') if x.strip()]
grp={'owo':[11,12,13,14,15],'ads':[2,5,6,9,10],'reg':[0,3,7,8]}
out=json.load(open('geo.json'))
for k,ix in grp.items(): out[k]=' '.join(subs[i] for i in ix)
for k in ('MARK_TOP','MARK_S','MARK_BOTTOM'): out[k]=g(k)
json.dump(out,open('geo.json','w'))
open('geometry.js','w').write('/* Geometria znaku OWO Ads (generowana: build-geometry.py). mono = monolityczna maskotka, gapTop/gapBottom = przestrzenie usuwane cięciami. */\nwindow.OWO_GEO='+json.dumps(out)+';\n')
import os; os.remove('geo.json')
