import json,io
matn={int(k):v for k,v in json.load(io.open('matn_bayts.json',encoding='utf-8')).items()}
def entry(n,src):
    b=matn[n]; return {'n':n,'s1':b['s1'],'s2':b['s2'],'src':src}
JOBS=[
 (11,66,'يَوْمَئِذٍ',761,'حرز الأماني (الشاطبية)، البيت ٧٦١ — نور النافع ص٣٣٢ · الوافي ص٢٩١'),
 (34,3,'عَلِمُ',975,'حرز الأماني (الشاطبية)، البيت ٩٧٥ — الوافي ص٣٤٦'),
]
changed=0
for s,v,w,n,src in JOBS:
    p='assets/farsh/s%d.json'%s
    d=json.load(io.open(p,encoding='utf-8'))
    hits=[r for r in d['rows'] if r['v']==v and (r.get('w') or '')==w]
    assert len(hits)==1, (s,v,w,len(hits))
    r=hits[0]
    before=(r.get('sh') or {}).get('n'), [x.get('n') for x in (r.get('shx') or [])]
    e=entry(n,src)
    r['sh']=e; r['shx']=[dict(e)]
    print('s%d:%d %s | قبل %s → بعد %s'%(s,v,w,before,(r['sh']['n'],[x['n'] for x in r['shx']])))
    io.open(p,'w',encoding='utf-8').write(json.dumps(d,ensure_ascii=False,separators=(',',':')))
    changed+=1
print('صفوف متغيرة:',changed)
