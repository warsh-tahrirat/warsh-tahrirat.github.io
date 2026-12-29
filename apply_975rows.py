import json,io,re
S1='وَعَالِمِ قُلْ عَلَّامِ شَاعَ وَرَفْعُ خَفْضِهِ'; S2='عَمَّ مِنْ رِجْزٍ أَلِيمٍ مَعًا وَلَا'
n=0
for s in (34,45):
    p='assets/farsh/s%d.json'%s
    d=json.load(io.open(p,encoding='utf-8'))
    for r in d['rows']:
        o=r.get('sh')
        if o and o.get('n')==975 and ('...' in (o.get('s2') or '') or '...' in (o.get('s1') or '')):
            print('قبل s%d:%s'%(s,r['v']),o['s1'],'/',o['s2'])
            o['s1']=S1; o['s2']=S2; n+=1
    io.open(p,'w',encoding='utf-8').write(json.dumps(d,ensure_ascii=False,separators=(',',':')))
print('صفوف متغيرة:',n)
# بيت ٩٢٢
sh=json.load(io.open('assets/shatibiyya.json',encoding='utf-8'))
good=sh['922']
p='matn_bayts.json'; t=io.open(p,encoding='utf-8').read()
i=t.index('"922": {'); j=t.index('"923": {')
blk=t[i:j]
nb=re.sub(r'"s1": "[^"]*"','"s1": "%s"'%good[0],blk,count=1)
nb=re.sub(r'"s2": "[^"]*"','"s2": "%s"'%good[1],nb,count=1)
print('922 قبل:',blk[:160]); print('922 بعد:',nb[:160])
t=t[:i]+nb+t[j:]
io.open(p,'w',encoding='utf-8').write(t)
