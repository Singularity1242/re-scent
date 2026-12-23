import sys,re,json,base64,time
sys.path.insert(0,'collector')
import sources as s
out={}
def t(n,f):
    b=time.time()
    try: out[n]=f()
    except Exception as e: out[n]=type(e).__name__+': '+str(e)[:300]
    out[n+'_sec']=round(time.time()-b,1)
t('tt',lambda:[[r[0]['id'],r[0]['at'],r[0]['title'][:40],r[1],len(r[2])] for r in s.tiktok_listing(6)])
t('ttone',lambda:s.tiktok_row(s.yt_dlp('-J','--no-playlist','https://www.tiktok.com/@rescene_official/video/7722344029202943239'))[1])
def sp(url,h={}):
    x=s.get(url,h); r={'len':len(x),'title':re.findall('<title>(.*?)</title>',x)[:1],'near':[x[max(0,m.start()-120):m.end()+80] for m in re.finditer('(?i)monthly.?listeners',x)][:6]}
    for i,b in enumerate(re.findall(r'<script[^>]*>([A-Za-z0-9+/=\s]{200,})</script>',x)):
        d=base64.b64decode(b).decode('utf8','replace'); r['b%d'%i]=[len(d)]+[d[max(0,m.start()-80):m.end()+80] for m in re.finditer('(?i)listeners',d)][:4]
    return r
t('sp',lambda:sp(s.SPOTIFY))
t('sp_embed',lambda:sp(s.SPOTIFY.replace('/artist','/embed/artist')))
t('sp_plain',lambda:sp(s.SPOTIFY,{'User-Agent':'curl/8'}))
t('trends',lambda:s.google_trends('2026-12-22')['days'])
json.dump(out,open('probe/out.json','w'),ensure_ascii=False,indent=1)
