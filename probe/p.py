import sys,json,time
sys.path.insert(0,'collector')
import sources as s
out={}
def t(n,f):
    try: out[n]=f()
    except Exception as e: out[n]=type(e).__name__+': '+str(e)[:300]
P=s.tiktok_posts()[:4]
def exact():
    r={}
    for p in P:
        i=s.tiktok_page(p['url'],'webapp.video-detail')['itemInfo']['itemStruct']; r[p['id']]=[i['stats'],i.get('statsV2')]
    return r
t('exact',exact); t('counts',lambda:s.tiktok_counts(P)); t('spotify',s.spotify_listeners); t('followers',s.tiktok_followers); t('ig',s.instagram_followers)
json.dump(out,open('probe/out.json','w'),ensure_ascii=False,indent=1)
