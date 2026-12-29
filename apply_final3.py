import json,io
W='يَا صَالِحُ ائْتِنَا'; R='وصلاً إبدال الهمزة واواً، ابتداءً: كحفص'
d=json.load(io.open('assets/farsh/s7.json',encoding='utf-8'))
h=[r for r in d['rows'] if r['v']==77]
assert len(h)==1
r=h[0]; print('قبل:',r['w'],'|',r['r']); r['w']=W; r['r']=R; print('بعد:',r['w'],'|',r['r'])
io.open('assets/farsh/s7.json','w',encoding='utf-8').write(json.dumps(d,ensure_ascii=False,separators=(',',':')))
idx=json.load(io.open('assets/farsh_index.json',encoding='utf-8'))
n=0
for row in idx:
    if row[0]==7 and row[1]==77:
        print('فهرس قبل:',row); row[2]=R; row[3]=W; print('فهرس بعد:',row); n+=1
print('فهرس متغير:',n)
io.open('assets/farsh_index.json','w',encoding='utf-8').write(json.dumps(idx,ensure_ascii=False,separators=(',',':')))
S1='وَعَالِمِ قُلْ عَلَّامِ شَاعَ وَرَفْعُ خَفْضِهِ'; S2='عَمَّ مِنْ رِجْزٍ أَلِيمٍ مَعًا وَلَا'
m=json.load(io.open('matn_bayts.json',encoding='utf-8'))
print('matn975 قبل:',m['975']['s1'],'/',m['975']['s2'])
m['975']['s1']=S1; m['975']['s2']=S2
io.open('matn_bayts.json','w',encoding='utf-8').write(json.dumps(m,ensure_ascii=False,separators=(',',':')))
sh=json.load(io.open('assets/shatibiyya.json',encoding='utf-8'))
print('shat975 قبل:',sh['975'])
sh['975']=[S1,S2]
io.open('assets/shatibiyya.json','w',encoding='utf-8').write(json.dumps(sh,ensure_ascii=False,separators=(',',':')))
d=json.load(io.open('assets/farsh/s34.json',encoding='utf-8'))
h=[r for r in d['rows'] if r['v']==3 and r['w']=='عَلِمُ']; assert len(h)==1
r=h[0]; r['sh']['s1']=S1; r['sh']['s2']=S2
for x in r.get('shx') or []:
    x['s1']=S1; x['s2']=S2
print('صف ٣٤:٣ ش:',json.dumps(r['sh'],ensure_ascii=False))
io.open('assets/farsh/s34.json','w',encoding='utf-8').write(json.dumps(d,ensure_ascii=False,separators=(',',':')))
print('تم')
