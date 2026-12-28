import json,io,unicodedata
matn={int(k):v for k,v in json.load(io.open('matn_bayts.json',encoding='utf-8')).items()}
def base(t):
    t=''.join(c for c in (t or '') if not unicodedata.combining(c) and c not in '\u0670\u0640 ')
    for a,b in (('أ','ا'),('إ','ا'),('آ','ا'),('ٱ','ا'),('ى','ي'),('ة','ه'),('ؤ','و'),('ئ','ي')):
        t=t.replace(a,b)
    return t
def entry(n):
    b=matn[n]; return {'n':n,'s1':b['s1'],'s2':b['s2'],'src':'حرز الأماني (الشاطبية)، البيت %d — الوافي ص%s'%(n,b.get('p',''))}
S={s:json.load(io.open('assets/farsh/s%d.json'%s,encoding='utf-8')) for s in range(1,115)}
d=json.load(io.open('/downloads/final_audit_all-5459cbbc.json',encoding='utf-8'))
seen=set(); n=0; prob=[]
for k in ('eight_rows','family_flags','hamza_fixes','other_flags'):
    for e in d[k]:
        shx=e.get('shx')
        if not shx: continue
        key=(e['sura'],e['ayah'],tuple(shx))
        if key in seen: continue
        seen.add(key)
        w0=e['word'].split('/')[0].strip()
        def b2(t):
            for ch in 'ءؤئ': t=t.replace(ch,'')
            return base(t)
        rows=S[e['sura']]['rows']
        hits=[r for r in rows if r['v']==e['ayah'] and (r.get('w') or '')==w0]
        if len(hits)!=1:
            hits=[r for r in rows if r['v']==e['ayah'] and b2(r.get('w') or '')==b2(w0)]
        if len(hits)!=1:
            hits=[r for r in rows if r['v']==e['ayah'] and (r.get('r') or '')==e.get('rule')]
        if len(hits)!=1:
            prob.append((e['sura'],e['ayah'],e['word'][:22],len(hits))); continue
        r=hits[0]
        r['shx']=[entry(x) for x in shx]; r['sh']=entry(shx[0]); n+=1
print('هيتغير:',n,'| مشاكل:',len(prob))
for p in prob: print('  !',p)
if not prob:
    for s in range(1,115):
        io.open('assets/farsh/s%d.json'%s,'w',encoding='utf-8').write(json.dumps(S[s],ensure_ascii=False,separators=(',',':')))
    print('SAVED')
