# The back prints of the T-shirts: one role each, never a name. Needs Jersey 10, Unique Bold, and the vector print rendered at 6x (head6.png, low6.png, core6.png).
import numpy as np, os, json, sys
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
H=os.path.expanduser('~/Library/Fonts/'); HX=190; HY=220; Z=6
head=np.asarray(Image.open('head6.png').convert('RGB')).astype('f4'); low=np.asarray(Image.open('low6.png').convert('RGB')).astype('f4'); core=np.asarray(Image.open('core6.png').convert('RGB')).astype('f4')
COL={'teal':'#00C4B4','yellow':'#FFB000','blue':'#139AFF','orange':'#FF5000','green':'#5DAF00','pink':'#F698FF','violet':'#8B5CFF','white':'#FFFFFF'}
# the coloured squares with a flower, in points on the A3 print: (source, x, y, size)
def sq(img,ox,oy,x,y,hint):   # finds the exact square round a point
    px=int((x-ox)*Z); py=int((y-oy)*Z); bg=np.abs(img-np.array([35,31,32])).max(2)<14; w=int(hint*Z); a=~bg
    lab,n=ndimage.label(a[max(0,py-w):py+w,max(0,px-w):px+w]); l=lab[min(py,w),min(px,w)]; assert l,(x,y); ys,xs=np.where(lab==l); y0=max(0,py-w)+ys.min(); x0=max(0,px-w)+xs.min(); s=max(np.ptp(ys),np.ptp(xs))+1
    return Image.fromarray(img[y0+1:y0+s-1,x0+1:x0+s-1].astype('uint8')).resize((480,480),Image.LANCZOS)
TILE={'blue':sq(head,HX,HY,560,250,90),'teal':sq(core,HX,HY,548,240+10,90)}
for k,x,y,h in(('green',686,1085,80),('orange',905,1172,64),('pink',706,1264,72),('violet',941,1446,56),('yellow',655,1492,36)): TILE[k]=sq(low,0,700,x,y,h)
# the small flowers that sat on the old name: cut out by colour
zone=head[int((495-HY)*Z):int((690-HY)*Z),int((340-HX)*Z):int((842-HX)*Z)]; ch=zone.max(2)-zone.min(2); lab,n=ndimage.label(ndimage.binary_closing(ch>60,iterations=9)); FL=[]
for i,s in enumerate(ndimage.find_objects(lab)):
    m=lab[s]==i+1
    if m.sum()<2500: continue
    c=ch[s]*m; px=zone[s]; full=np.median(px[m&(c>=np.percentile(c[m],60))],0); a=np.clip(c/(full.max()-full.min()),0,1); im=Image.fromarray(np.dstack([np.ones_like(px)*full,a*255]).astype('uint8')); FL.append((im,full.astype(int).tolist()))
print(len(FL),'flowers',[f[0].size for f in FL],[f[1] for f in FL])
# one line in the colour of the role, two lines when it is long (as on the printed Program Coordinator T-shirt); then the place for a name, in white
ROLES=[('TEAM','HEAD','blue'),('CORE','TEAM','teal'),('STUDENT','COORDINATOR','pink'),('PROGRAM','COORDINATOR','orange'),('FACULTY','COORDINATOR','yellow'),('MEDIA','TEAM','green'),('VISUAL','TEAM','violet'),('PR','TEAM','orange'),('HOSPITALITY','TEAM','pink'),('GROUND','TEAM','green'),('AESTHETICS','TEAM','teal')]; SPOTS=[]
NW,NC,NM=690,166,26   # the field for the name, in points: its width, the height of the capitals, the room above and below for the flowers
RX,RY,RW,RH=200,226,786,312; S=3   # the part of the print that changes, in points
def word(t,font,cap,maxw):   # text with an exact capital height; narrower only if it would not fit
    F=ImageFont.truetype(H+font,1000); b=F.getbbox('H'); k=cap/(b[3]-b[1]); w=F.getbbox(t); W=(w[2]-w[0])*k; k2=min(1,maxw/W); F=ImageFont.truetype(H+font,round(1000*k*k2*S)); return F,F.getbbox(t),F.getbbox('H')
def letters():   # the letters of the name as one picture (not the font file), with their widths, and the small flowers that sit between them
    C=150; F=ImageFont.truetype(H+'Unique-Bold.otf',1000); hb=F.getbbox('H'); px=1000*C/(hb[3]-hb[1]); F=ImageFont.truetype(H+'Unique-Bold.otf',round(px)); hb=F.getbbox('H'); up,dn=46,40; W=2048; x=y=0; row=up+C+dn; G={}; P=[]
    T="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,-'&!+()"+'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞĀĒĪŌŪĆČĎĘĚĞİŁŃŇŐŘŚŞŠŤŮŰŹŻŽ'
    from fontTools.ttLib import TTFont
    cm=TTFont(H+'Unique-Bold.otf').getBestCmap()
    for c in T:
        if ord(c) not in cm: continue
        bb=F.getbbox(c); w=bb[2]-bb[0]+4
        if x+w>W: x=0; y+=row
        P.append((c,x+2-bb[0],y+up-hb[1])); G[c]=[x,y//row,w,round(F.getlength(c),1),bb[0]-2]; x+=w
    im=Image.new('L',(W,y+row+80),0); d=ImageDraw.Draw(im)
    for c,a,b in P: d.text((a,b),c,font=F,fill=255)
    rgb=np.full((im.size[1],W,3),255,'uint8'); A4=np.dstack([rgb,np.asarray(im)]); out=Image.fromarray(A4); fx=0; fl=[]
    for f,_ in FL: q=f.resize((round(f.size[0]/Z*2),round(f.size[1]/Z*2)),Image.LANCZOS); out.paste(q,(fx,y+row+4)); fl.append([fx,y+row+4,q.size[0],q.size[1]]); fx+=q.size[0]+6
    out.save('name.webp',quality=90,alpha_quality=96,method=6); L=[c for c in G if c<'[' and c.isalpha()]; kern={a+b:k for a in L for b in L if abs(k:=round(F.getlength(a+b)-F.getlength(a)-F.getlength(b),1))>=1}
    return {'cap':C,'up':up,'row':row,'space':round(F.getlength(' '),1),'glyphs':G,'kern':kern,'flowers':fl}
cells=[]; rng=np.random.default_rng(11)
for a,b,c in ROLES:
    im=Image.new('RGBA',(RW*S,RH*S),(0,0,0,0)); d=ImageDraw.Draw(im); P=lambda x,y:((x-RX)*S,(y-RY)*S); CX=593
    d.line([P(276,279.5),P(CX-53,279.5)],fill='white',width=round(1.6*S)); d.line([P(CX+55,279.5),P(910,279.5)],fill='white',width=round(1.6*S))
    im.paste(TILE[c].resize((80*S,80*S),Image.LANCZOS),tuple(map(round,P(CX-40,240))))
    lines=[a+' '+b] if len(a+b)<11 else [a,b]; y0=346
    for t in lines:
        F,bb,hb=word(t,'Jersey10-Regular.ttf',113 if len(lines)==1 else 86,745); x,y=P(CX,y0); d.text((x-(bb[2]+bb[0])/2,y-hb[1]),t,font=F,fill=COL[c]); y0+=(hb[3]-hb[1])/S+6
    k=1 if len(lines)==1 else .904; y2=y0+(48 if len(lines)==1 else 40); SPOTS.append((CX-NW/2*k,y2-NM*k,NW*k,(NC+2*NM)*k))      # where the name goes
    cells.append(im)
# ---- base print without title, name and their flowers
src=Image.open('print-original.webp').convert('RGBA'); A=np.array(src); pp=1267/1190
m=(A[:,2048:,2]>200)&(A[:,2048:,0]<60)&(A[:,2048:,1]<190)&(A[:,2048:,3]>200); lab,n=ndimage.label(m); ob=max(ndimage.find_objects(lab),key=lambda s:0 if s[0].start>600 else (lab[s]>0).sum()); print('blue part',ob)
xs=np.where((m[300:500]).any(0))[0]; X0=2048+xs.min()-217*pp; Y0=ob[0].start-346*pp; print('print origin',X0,Y0,'width check',(xs.max()-xs.min())/pp)
w=lambda x,y:(round(X0+x*pp),round(Y0+y*pp))
for x0,y0,x1,y1 in((200,226,1005,476),(330,476,856,706)): a,b=w(x0,y0),w(x1,y1); A[a[1]:b[1],a[0]:b[0],3]=0
Image.fromarray(A).save('print-base.png')
a=w(RX,RY); cw,chh=round(RW*pp),round(RH*pp); atlas=Image.new('RGBA',(cw*3,chh*4),(0,0,0,0))
def pre(im,s):
    q=np.asarray(im).astype('f4'); q[...,:3]*=q[...,3:]/255; c=np.dstack([np.asarray(Image.fromarray(q[...,k]).resize(s,Image.LANCZOS)) for k in range(4)]); al=c[...,3].clip(0,255); return np.dstack([(c[...,:3]*255/np.maximum(al,1)[...,None]).clip(0,255),al]).astype('uint8')
At=np.array(atlas)
for i,c in enumerate(cells): x=i%3*cw; y=i//3*chh; At[y:y+chh,x:x+cw]=pre(c,(cw,chh))
al=At[...,3]>0; ix=ndimage.distance_transform_edt(~al,return_distances=False,return_indices=True); At[...,:3]=At[ix[0],ix[1],:3]; Image.fromarray(At).save('roles.png')
json.dump({'box':[a[0]/4096,a[1]/1796,cw/4096,chh/1796],'grid':[3,4],'list':[{'name':(x[0]+' '+x[1]).title().replace('Pr ','PR '),'color':COL[x[2]],'at':[round(v,6) for v in((X0+p[0]*pp)/4096,(Y0+p[1]*pp)/1796,p[2]*pp/4096,p[3]*pp/1796)]} for x,p in zip(ROLES,SPOTS)],'name':letters()},open('roles.json','w')); print(At.shape,open('roles.json').read())
Image.fromarray(At).save('roles.webp',quality=88,alpha_quality=95,method=6); Image.fromarray(A).save('print.webp',quality=88,alpha_quality=95,method=6)
bg=Image.new('RGBA',(cw*3,chh*4),(35,31,32,255)); bg.alpha_composite(Image.fromarray(At)); bg.convert('RGB').resize((cw*3*2//3,chh*4*2//3)).save('roles_view.png')
b2=Image.new('RGBA',src.size,(35,31,32,255)); b2.alpha_composite(Image.fromarray(A)); c5=Image.fromarray(At[:chh,:cw]); b2.alpha_composite(c5,a); b2.convert('RGB').crop((2300,100,3800,1796)).resize((750,848)).save('back_view.png')
# nothing of the old name may stay in the see-through pixels
al=A[...,3]>0; ix=ndimage.distance_transform_edt(~al,return_distances=False,return_indices=True); A[...,:3]=A[ix[0],ix[1],:3]; Image.fromarray(A).save('print.webp',quality=88,alpha_quality=95,method=5)
