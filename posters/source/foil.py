# Makes the foil masks (white shines, black is plain print). Needs Pillow, numpy and scipy. Run it from the top folder of the site: python posters/source/foil.py
from PIL import Image, ImageFilter, ImageChops; import numpy as np, os
P='media/synesthesia/posters/'; O='posters/'; os.makedirs(O,exist_ok=True)
names=['glass','designathon','kirigami','wallcarpet','scrap','gear','concept']
from scipy import ndimage as nd
for n in names:
    im=Image.open(P+n+'-full.webp').convert('RGB').resize((1488,2105),1); a=np.asarray(im).astype(float)/255; H,W=a.shape[:2]; y=np.arange(H)[:,None]/H; x=np.arange(W)[None]/W
    mn=a.min(2); mx=a.max(2); m=np.zeros((H,W))
    # the two flower strips
    beige=np.abs(a-np.array([.878,.851,.8])).sum(2)
    # end of the top strip = first row that is mostly the pale header
    rows=(beige<.2).mean(1); top=int(np.argmax(rows>.5)); bot=H-int(np.argmax((np.abs(a[::-1]-a[::-1][:1]).sum(2)*0+0)==1)) if False else int(H*.9665)
    m[:top]=1; m[bot:]=1
    # the wordmark: the clean one from the glass poster, moved to where it fits best on this poster
    def out(a):
        r=a[int(H*.12):int(H*.33)]; bg=np.stack([nd.median_filter(r[::6,::6,c],size=(31,31)) for c in range(3)],2); bg=np.asarray(Image.fromarray((bg*255).astype('uint8')).resize((W,r.shape[0]),2)).astype(float)/255; return np.clip((np.abs(r-bg).sum(2)-.30)/.12,0,1)
    e=out(a)
    if n=='glass':
        t=e.copy(); hh=t.shape[0]; yy=np.arange(hh)/H+.12; t[(yy<.172)|(yy>.283)]=0; t=nd.grey_opening(t,size=(3,3)); t=np.maximum(t,nd.binary_fill_holes(nd.binary_closing(t>.5,iterations=2))*(nd.uniform_filter(t,9)>.55)); TPL=t
    best=(-1,)
    small=nd.zoom(e,.25,order=1); 
    for sc in ([1.0] if n=='glass' else [.94,.96,.98,1.0,1.02,1.04,1.06]):
        T=nd.zoom(TPL,sc,order=1); q=np.zeros_like(TPL); oy=(T.shape[0]-q.shape[0])//2; ox=(T.shape[1]-q.shape[1])//2
        if sc>=1: q=T[oy:oy+q.shape[0],ox:ox+q.shape[1]]
        else: q[-oy:-oy+T.shape[0],-ox:-ox+T.shape[1]]=T
        k=nd.zoom(q,.25,order=1); F=np.fft.rfft2; c=np.fft.irfft2(F(small-small.mean())*np.conj(F(k-k.mean())),s=k.shape)/np.sqrt((k**2).sum()); i=np.unravel_index(np.argmax(c),c.shape); v=c[i]
        if v>best[0]: dy,dx=[(j if j<s_//2 else j-s_) for j,s_ in zip(i,c.shape)]; best=(v,sc,dy*4,dx*4,q)
    v,sc,dy,dx,q=best; fit=max(((nd.shift(q,(dy+j,dx+i),order=0)*e).sum(),j,i) for j in range(-3,4) for i in range(-3,4)); q=nd.shift(q,(dy+fit[1],dx+fit[2]),order=1); print('   wordmark size',sc,'moved',dy+fit[1],dx+fit[2],'match',round(float((q*e).sum()/q.sum()),2))
    y0=int(H*.12); m[y0:y0+q.shape[0]]=np.maximum(m[y0:y0+q.shape[0]],np.clip(q,0,1))
    # white letters: title and date, not the QR box
    white=np.clip((mn-.86)/.08,0,1); zone=((y>.30)&(y<.70)).astype(float)*np.ones((1,W)); date=((y>=.70)&(y<.885)&(x<.60)).astype(float); lab,k=nd.label(white>.5); area=nd.sum(np.ones_like(white),lab,range(k+1)); keep=(area>900)[lab]&(lab>0)&((x<.70)&(y>.44) if n=='concept' else True); keep=nd.binary_dilation(keep,iterations=2); box=np.zeros_like(white,bool)
    m=np.maximum(m,white*np.maximum(zone,date)*keep)
    # leave the QR code out
    q=(x>.70)&(y>.66)&(y<.90); m=np.where(q&(m>0),0,m)
    M=Image.fromarray((np.clip(m,0,1)*255).astype('uint8')).resize((744,1052),1); M.save(O+n+'-foil.webp',quality=70,method=6); print(n,'top strip ends',round(top/H,4),'foil',round(float(np.mean(m)),3),os.path.getsize(O+n+'-foil.webp')//1024,'KB', Image.open(P+n+'.webp').size, os.path.getsize(P+n+'.webp')//1024,'KB')
