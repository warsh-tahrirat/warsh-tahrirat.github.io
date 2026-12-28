import json,io,sys,unicodedata
SRC='/downloads/shawahid_fill_final-06acc67d.json'
d=json.load(io.open(SRC,encoding='utf-8'))
items=d['rows']
start,end=int(sys.argv[1]),int(sys.argv[2])
matn={int(k):v for k,v in json.load(io.open('matn_bayts.json',encoding='utf-8')).items()}
def base(t):
    t=''.join(c for c in (t or '') if not unicodedata.combining(c) and c not in '\u0670\u0640 ')
    for a,b in (('أ','ا'),('إ','ا'),('آ','ا'),('ٱ','ا'),('ى','ي'),('ة','ه'),('ؤ','و'),('ئ','ي')):
        t=t.replace(a,b)
    return t
def entry(n):
    b=matn[n]; return {'n':n,'s1':b['s1'],'s2':b['s2'],'src':'حرز الأماني (الشاطبية)، البيت %d — الوافي ص%s'%(n,b.get('p',''))}
S={s:json.load(io.open('assets/farsh/s%d.json'%s,encoding='utf-8')) for s in range(1,115)}
done=0; skip=[]
for e in items[start:end]:
    m=[r for r in S[e['sura']]['rows'] if r['v']==e['ayah'] and base(r.get('w') or '')==base(e['word']) and (r.get('r') or '')==e['rule']]
    if len(m)>1:
        m2=[r for r in m if (r.get('i') or '')==e['id']]
        if len(m2)==1: m=m2
    if len(m)!=1: skip.append((e['sura'],e['ayah'],e['word'],len(m))); continue
    r=m[0]
    r['shx']=[entry(n) for n in e['shx']]; r['sh']=entry(e['sh'])
    done+=1
for s in {e['sura'] for e in items[start:end]}:
    io.open('assets/farsh/s%d.json'%s,'w',encoding='utf-8').write(json.dumps(S[s],ensure_ascii=False,separators=(',',':')))
print('اتطبق:',done,'| اتجاهل:',len(skip),skip[:5])
