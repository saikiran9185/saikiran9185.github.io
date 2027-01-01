# New variations of the fourteen stickers. A flower always keeps its own colour; it only changes its form (tile, badge, black card).
# Run inside the `stickers` folder: python source/more.py   -> more/*.webp and source/more.json
import json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
hx=lambda s:np.array([int(s[i:i+2],16) for i in(1,3,5)],'f4'); INK=hx('#231F20'); WHITE=hx('#FFFFFF'); PX=560
L={s['id']:s for s in json.load(open('source/list.json'))['stickers']}; out={}
def load(i): return np.asarray(Image.open(f'{i}.webp').convert('RGBA')).astype('f4')
def main(a,n,skip=()):   # the n colours that fill most of the picture
    q=(a[a[...,3]>250][:,:3]//6).astype(int); k,c=np.unique(q,axis=0,return_counts=True); r=[]
    for j in np.argsort(-c):
        v=a[a[...,3]>250][(q==k[j]).all(1)][:,:3].mean(0)
        if all(np.abs(v-w).max()>26 for w in r+list(skip)): r.append(v)
        if len(r)==n: break
    return r
def repaint(a,old,new):   # every pixel lies between two of the old colours; put it between the same two new ones
    p=a[...,:3].reshape(-1,3); best=np.full(len(p),1e9,'f4'); res=p.copy(); O=np.array(old,'f4'); N=np.array(new,'f4')
    for i in range(len(O)):
        for j in range(i,len(O)):
            d=O[j]-O[i]; t=np.clip(((p-O[i])@d)/max(1e-3,d@d),0,1)[:,None]; e=((O[i]+d*t-p)**2).sum(1)+(0 if i==j else 6); m=e<best; best[m]=e[m]; res[m]=(N[i]+(N[j]-N[i])*t)[m]
    b=a.copy(); b[...,:3]=res.reshape(a[...,:3].shape); return b
def save(name,a,base,w=None,h=None,label=None):
    im=Image.fromarray(a.clip(0,255).astype('uint8')) if isinstance(a,np.ndarray) else a; k=min(1,PX*(1.5 if im.size[0]>im.size[1]*1.3 else 1)/im.size[0]); im=im.resize((round(im.size[0]*k),round(im.size[1]*k)),Image.LANCZOS); im.save(f'more/{name}.webp',quality=86,alpha_quality=92,method=6)
    s=L[base]; out.setdefault(base,[]).append({'id':f'more/{name}','name':label or s['name'],'w':w or s['w'],'h':h or s['h']})
P={'teal':'#00C4B4','yellow':'#FFB000','blue':'#139AFF','orange':'#FF5000','green':'#5DAF00','pink':'#F698FF','violet':'#8B5CFF'}; C={k:hx(v) for k,v in P.items()}; DEEP={'blue':hx('#0063C7'),'green':hx('#007D3C'),'violet':hx('#5A2FD6'),'red':hx('#BF2A00'),'teal':hx('#00796F')}
# ---- flowers
for i in [k for k in L if k.startswith('motif-')]:
    a=load(i); c1,c2=main(a,2,[WHITE]); light,dark=(c1,c2) if c1.sum()>c2.sum() else (c2,c1)
    w=repaint(a,[light,dark,WHITE],[[255,0,0],[0,0,0],[0,0,0]])[...,0]*a[...,3]/255; ys,xs=np.where(w>128); f=Image.fromarray(w.clip(0,255).astype('uint8')).crop((xs.min(),ys.min(),xs.max()+1,ys.max()+1))
    S=1120; R=S/.92; nm=L[i]['name']
    def card(kind):
        im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im); t=lambda c:tuple(int(x) for x in c)+(255,); e=26
        if kind=='badge': d.ellipse((0,0,S-1,S-1),fill='white'); d.ellipse((e,e,S-1-e,S-1-e),fill=t(dark)); d.ellipse((78,78,S-79,S-79),outline=t(light),width=10); g,c=.58,light
        else: r=70 if kind=='black' else 26; d.rounded_rectangle((0,0,S-1,S-1),r,fill='white'); d.rounded_rectangle((e,e,S-1-e,S-1-e),max(4,r-e),fill=t(INK if kind=='black' else light)); g,c=(.74,light) if kind=='black' else (.72,dark)
        k=g*S/max(f.size); m=f.resize((round(f.size[0]*k),round(f.size[1]*k)),Image.LANCZOS); im.paste(Image.new('RGBA',m.size,t(c)),((S-m.size[0])//2,(S-m.size[1])//2),m); return im
    for kind,z,l in(('tile',.84,'tile'),('badge',.98,'badge'),('black',.88,'card')): save(f'{i[6:]}-{kind}',card(kind),i,z,z,f'{nm}, {l}')
# ---- the others
def colours(i,names,n,turn):
    a=load(i); old=main(a,n); print(i,[v.round().astype(int).tolist() for v in old]); 
    for nme in names: save(f'{i}-{nme}',repaint(a,old,[turn(v,nme) for v in old]),i,label=f"{L[i]['name']}, {nme}")
vivid=lambda v:v.max()-v.min()>60
colours('see-sounds',['pink','green','orange'],3,lambda v,n:C[n] if vivid(v) else v)
colours('hear-colours',['teal','pink','blue'],3,lambda v,n:C[n] if vivid(v) else v)
colours('hello-tag',['blue','green','violet'],2,lambda v,n:DEEP[n] if vivid(v) else v)
def badge(v,n):
    if not vivid(v): return v
    if v[0]>200 and v[2]<90: return C['yellow'] if n!='red' else WHITE      # the numbers
    return DEEP[n] if v.sum()<460 else DEEP[n]*.45+WHITE*.55                       # the ground and its ring
colours('date',['blue','green','red'],4,badge)
T={'pop':('pink','teal','yellow'),'warm':('orange','yellow','violet'),'cool':('violet','blue','pink')}
def three(v,n):
    if not vivid(v): return v
    return C[T[n][0 if v[2]>180 else 1 if v[1]>v[0] else 2]]
colours('three-point-o',list(T),5,three)
def swap(i,name,n,label):
    a=load(i); old=[WHITE,INK]+main(a,n,[WHITE,INK]); print(i,len(old)); save(name,repaint(a,old,[INK,WHITE]+old[2:]),i,label=label)
swap('wordmark-stacked','wordmark-black',14,'Synesthesia 3.0, black edge'); swap('bumper','bumper-white',14,'Design fest strip, white')
json.dump(out,open('source/more.json','w'),separators=(',',':')); print(sum(map(len,out.values())),'new stickers')
