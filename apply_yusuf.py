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
def find(sura,ayah,word,rule=None):
    hits=[r for r in S[sura]['rows'] if r['v']==ayah and base(word)==base(r.get('w') or '') and (rule is None or (r.get('r') or '')==rule)]
    if len(hits)!=1:
        hits=[r for r in S[sura]['rows'] if r['v']==ayah and base(word) in base(r.get('w') or '') and (rule is None or (r.get('r') or '')==rule)]
    return hits
n=0; problems=[]
for e in json.load(io.open('/downloads/patch_yusuf-255d4392.json',encoding='utf-8'))['corrections']:
    shx=[874,875] if (e['sura']==20 and e['ayah']==58) else e['shx']
    hits=find(e['sura'],e['ayah'],e['word'],e['rule'])
    if len(hits)!=1: problems.append(('patch',e['sura'],e['ayah'],e['word'],len(hits))); continue
    r=hits[0]; r['shx']=[entry(x) for x in shx]; r['sh']=entry(shx[0]); n+=1
v2=json.load(io.open('/downloads/shawahid_fill_final_v2-510ed0d2.json',encoding='utf-8'))['rows']
for su,ay in [(2,136),(2,177),(2,213),(5,44),(17,55),(19,58),(2,31)]:
    if su==2 and ay==31:
        cand=[x for x in v2 if x['sura']==2 and x['ayah']==31 and 'نبي' in base(x['word'])]
    else:
        cand=[x for x in v2 if x['sura']==su and x['ayah']==ay and 458 in x.get('shx',[])]
    if len(cand)!=1: problems.append(('v2',su,ay,len(cand))); continue
    e=cand[0]
    hits=find(e['sura'],e['ayah'],e['word'])
    if len(hits)!=1: problems.append(('row',su,ay,e['word'],len(hits))); continue
    r=hits[0]; r['shx']=[entry(x) for x in e['shx']]; r['sh']=entry(e['sh']); n+=1
print('اتغير:',n,'| مشاكل:',problems)
if not problems:
    for s in range(1,115):
        io.open('assets/farsh/s%d.json'%s,'w',encoding='utf-8').write(json.dumps(S[s],ensure_ascii=False,separators=(',',':')))
    print('SAVED')
