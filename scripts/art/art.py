# Art generator: original pixel art, drawn procedurally. Nothing traced or copied from any game.
# Run: python3 scripts/art/build.py   (needs Pillow + numpy). Writes src/art/*.png and src/art/atlas.json
import random, math
from PIL import Image, ImageDraw, ImageFont
import numpy as np

def L(w,h): return Image.new("RGBA",(w,h),(0,0,0,0))
def rect(d,x0,y0,x1,y1,c):
    if x1<x0: x0,x1=x1,x0
    if y1<y0: y0,y1=y1,y0
    d.rectangle([x0,y0,x1,y1],fill=c)
def outline(img, col=(12,10,24,255)):
    a=np.array(img); al=a[:,:,3]>0
    pad=np.pad(al,1); n=pad[:-2,1:-1]|pad[2:,1:-1]|pad[1:-1,:-2]|pad[1:-1,2:]
    edge=n&~al
    a[edge]=col
    return Image.fromarray(a)
def paste(dst,src,x,y,flip=False):
    if flip: src=src.transpose(Image.FLIP_LEFT_RIGHT)
    dst.alpha_composite(src,(int(x),int(y)))

SKIN=(244,196,148,255); SKIN_S=(200,140,98,255)
def pal_player(): return dict(vest=(54,128,226,255),vest_hi=(120,184,255,255),vest_sh=(28,72,156,255),pants=(46,56,92,255),pants_hi=(78,92,140,255),
    boot=(70,44,30,255),band=(228,44,44,255),hair=(60,36,24,255),gun=(168,172,184,255),gun_dk=(70,76,92,255),belt=(240,208,80,255),helmet=None)
def pal_soldier(): return dict(vest=(110,120,70,255),vest_hi=(160,172,100,255),vest_sh=(70,78,44,255),pants=(84,88,60,255),pants_hi=(120,124,90,255),
    boot=(50,36,28,255),band=None,hair=(40,40,30,255),gun=(150,150,150,255),gun_dk=(60,60,64,255),belt=(180,140,60,255),helmet=((88,100,60,255),(136,150,92,255)))

RUN_FEET=[((-6,0),(6,-5)),((-2,0),(3,-1)),((6,-5),(-6,0)),((3,-1),(-2,0))]
def limb(d,hx,hy,fx,fy,col,hi):
    d.line([hx,hy,fx,fy],fill=col,width=4)
    d.line([hx-1,hy,fx-1,fy],fill=hi,width=1)
def boot(d,x,y,P): rect(d,x-3,y-2,x+2,y,P["boot"])

def player(P,pose="stand",frame=0,aim=(1,0),flash=False,W=44,H=44):
    img=L(W,H); d=ImageDraw.Draw(img); cx=W//2-2; fy=H-3   # feet center
    ax,ay=aim; n=math.hypot(ax,ay) or 1; ax,ay=ax/n,ay/n
    if pose=="jump":
        cy=fy-13; r=7
        d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=P["vest"]); d.ellipse([cx-r+2,cy-r+1,cx+r-3,cy+r-4],fill=P["vest_hi"])
        d.arc([cx-r,cy-r,cx+r,cy+r],0,360,fill=P["vest_sh"])
        th=frame*math.pi/2
        hx,hy=cx+int(5*math.cos(th)),cy+int(5*math.sin(th))
        d.ellipse([hx-3,hy-3,hx+3,hy+3],fill=SKIN)
        if P["band"]: d.ellipse([hx-3,hy-3,hx+3,hy-1],fill=P["band"])
        else: d.ellipse([hx-3,hy-3,hx+3,hy],fill=P["helmet"][0])
        lx,ly=cx-int(5*math.cos(th)),cy-int(5*math.sin(th))
        d.ellipse([lx-3,ly-3,lx+3,ly+3],fill=P["pants"])
        rect(d,lx-1,ly-1,lx+1,ly+1,P["boot"])
        return outline(img)
    if pose=="prone":
        rect(d,cx-12,fy-5,cx-3,fy-1,P["pants"]); rect(d,cx-15,fy-4,cx-12,fy-1,P["boot"])
        rect(d,cx-4,fy-8,cx+6,fy-1,P["vest"]); rect(d,cx-4,fy-8,cx+6,fy-7,P["vest_hi"]); rect(d,cx-4,fy-2,cx+6,fy-1,P["vest_sh"])
        rect(d,cx+6,fy-8,cx+11,fy-2,SKIN)
        if P["band"]: rect(d,cx+6,fy-8,cx+11,fy-6,P["band"]); rect(d,cx+3,fy-8,cx+5,fy-7,P["band"])
        else: rect(d,cx+6,fy-9,cx+11,fy-6,P["helmet"][0])
        d.line([cx+7,fy-4,cx+22,fy-4],fill=P["gun_dk"],width=2); d.line([cx+7,fy-5,cx+22,fy-5],fill=P["gun"],width=1)
        if flash: d.ellipse([cx+22,fy-8,cx+27,fy-1],fill=(255,240,130,255)); d.ellipse([cx+23,fy-6,cx+26,fy-3],fill=(255,255,255,255))
        return outline(img)
    bob=1 if (pose=="run" and frame%2==1) else 0
    hipy=fy-13+bob
    if pose=="run":
        a,b=RUN_FEET[frame%4]
    else: a,b=(-3,0),(3,0)
    # back leg
    limb(d,cx-1,hipy,cx+b[0],fy+b[1]-2,P["pants"],P["pants_hi"]); boot(d,cx+b[0],fy+b[1],P)
    # torso
    ty=hipy-10
    rect(d,cx-4,ty,cx+4,hipy,P["vest"]); rect(d,cx-4,ty,cx-2,hipy,P["vest_hi"]); rect(d,cx+3,ty+1,cx+4,hipy,P["vest_sh"])
    rect(d,cx-4,hipy-2,cx+4,hipy-1,P["belt"])
    # head
    rect(d,cx-3,ty-7,cx+3,ty-1,SKIN); rect(d,cx+2,ty-6,cx+3,ty-2,SKIN_S)
    if P["band"]: rect(d,cx-3,ty-6,cx+3,ty-5,P["band"]); rect(d,cx-6,ty-5,cx-4,ty-4,P["band"]); rect(d,cx-3,ty-8,cx+3,ty-7,P["hair"])
    else: rect(d,cx-4,ty-9,cx+4,ty-5,P["helmet"][0]); rect(d,cx-3,ty-9,cx+1,ty-8,P["helmet"][1]); rect(d,cx+1,ty-5,cx+5,ty-5,P["helmet"][0])
    # front leg
    limb(d,cx+1,hipy,cx+a[0],fy+a[1]-2,P["pants"],P["pants_hi"]); boot(d,cx+a[0],fy+a[1],P)
    # arm + gun
    sx,sy=cx+1,ty+3
    gx,gy=sx+ax*13,sy+ay*13
    d.line([sx-ax*3,sy-ay*3,gx,gy],fill=P["gun_dk"],width=3)
    d.line([sx,sy-1,gx,gy-1],fill=P["gun"],width=1)
    rect(d,int(sx+ax*4)-1,int(sy+ay*4)-1,int(sx+ax*4)+1,int(sy+ay*4)+1,SKIN)
    if flash:
        d.ellipse([gx-3,gy-3,gx+3,gy+3],fill=(255,240,130,255)); d.ellipse([gx-1,gy-1,gx+1,gy+1],fill=(255,255,255,255))
    return outline(img)

def turret(angle=-0.3,blink=True,W=40,H=40):
    img=L(W,H); d=ImageDraw.Draw(img); cx=W//2; by=H-2
    rect(d,cx-10,by-11,cx+10,by,(120,124,136,255)); rect(d,cx-10,by-11,cx+10,by-9,(176,180,192,255)); rect(d,cx-10,by-3,cx+10,by,(70,72,86,255))
    for x in range(cx-8,cx+10,5): rect(d,x,by-7,x+1,by-6,(60,62,76,255))
    rect(d,cx-10,by-11,cx-9,by,(150,154,166,255))
    d.pieslice([cx-8,by-24,cx+8,by-8],180,360,fill=(96,102,118,255)); d.pieslice([cx-6,by-23,cx+2,by-15],180,300,fill=(150,156,172,255))
    px,py=cx,by-15
    d.line([px,py,px+math.cos(angle)*13,py+math.sin(angle)*13],fill=(40,42,54,255),width=4)
    d.line([px,py-1,px+math.cos(angle)*13,py-1+math.sin(angle)*13],fill=(110,114,130,255),width=1)
    if blink: rect(d,cx+6,by-9,cx+7,by-8,(255,60,60,255))
    return outline(img)

def pillbox(on=True,W=20,H=28):
    img=L(W,H); d=ImageDraw.Draw(img); cx=W//2
    rect(d,cx-8,H-16,cx+8,H-2,(88,98,112,255)); rect(d,cx-8,H-16,cx+8,H-14,(140,152,168,255)); rect(d,cx-8,H-4,cx+8,H-2,(52,58,72,255))
    rect(d,cx-5,H-12,cx+5,H-8,(24,26,36,255)); rect(d,cx-5,H-12,cx+5,H-11,(60,64,80,255))
    for x in (cx-7,cx+6): rect(d,x,H-15,x,H-15,(30,32,44,255))
    d.polygon([(cx-6,H-16),(cx-3,H-22),(cx+3,H-22),(cx+6,H-16)],fill=(120,130,148,255))
    rect(d,cx-2,H-21,cx+2,H-18,(255,70,90,255) if on else (110,30,40,255))
    return outline(img)

def medal():
    img=L(9,13); d=ImageDraw.Draw(img)
    d.polygon([(1,0),(4,0),(5,6),(3,6)],fill=(54,128,226,255)); d.polygon([(4,0),(7,0),(6,6),(4,6)],fill=(228,44,44,255))
    d.ellipse([1,5,7,11],fill=(255,214,80,255)); d.ellipse([3,6,5,8],fill=(255,244,180,255))
    return outline(img)

def cannon(ang,on=True,W=52,H=44):
    img=L(W,H); d=ImageDraw.Draw(img); cx,cy=38,22
    # barrel (points left)
    bx,by=cx-30*math.cos(ang),cy+30*math.sin(ang)
    d.line([cx,cy,bx,by],fill=(30,32,42,255),width=7); d.line([cx,cy-2,bx,by-2],fill=(120,124,142,255),width=2)
    rect(d,int(bx)-3,int(by)-4,int(bx)+1,int(by)+4,(60,62,76,255))
    d.ellipse([int(bx)-5,int(by)-3,int(bx)+1,int(by)+3],fill=(255,110,40,255) if on else (120,50,30,255))
    bevel(d,cx-9,cy-13,cx+10,cy+13,(82,86,104,255),(140,146,166,255),(44,46,60,255))
    d.ellipse([cx-7,cy-7,cx+7,cy+7],fill=(46,48,62,255)); d.ellipse([cx-3,cy-3,cx+3,cy+3],fill=(255,70,100,255) if on else (90,30,44,255))
    return outline(img)

def core_spr(state,W=36,H=48):
    img=L(W,H); d=ImageDraw.Draw(img); cx,cy=W//2,H//2
    bevel(d,cx-10,cy-18,cx+10,cy+18,(64,66,84,255),(110,114,134,255),(34,36,48,255))
    if state==0:
        rect(d,cx-6,cy-12,cx+6,cy+12,(40,42,56,255)); rect(d,cx-6,cy-1,cx+6,cy,(90,94,112,255))
        d.ellipse([cx-3,cy-3,cx+3,cy+3],fill=(120,40,60,255))
    else:
        g=[(255,70,100,255),(255,120,140,255)][state-1]
        d.ellipse([cx-14,cy-14,cx+14,cy+14],outline=(255,110,130,255)); d.ellipse([cx-9,cy-12,cx+9,cy+12],fill=(120,10,40,255)); d.ellipse([cx-7,cy-10,cx+7,cy+10],fill=g)
        d.ellipse([cx-3,cy-5,cx+3,cy+1],fill=(255,230,236,255))
    return outline(img)

def bevel(d,x0,y0,x1,y1,base,hi,sh):
    rect(d,x0,y0,x1,y0+1,hi); rect(d,x0,y0,x1,y1,base); rect(d,x0,y0,x1,y0+1,hi); rect(d,x0,y0,x0+1,y1,hi); rect(d,x0,y1-1,x1,y1,sh); rect(d,x1-1,y0,x1,y1,sh)
def pod(W=24,H=18):
    img=L(W,H); d=ImageDraw.Draw(img)
    d.polygon([(0,7),(6,3),(6,11)],fill=(200,205,220,255)); d.polygon([(W-1,7),(W-7,3),(W-7,11)],fill=(200,205,220,255))
    d.ellipse([5,1,W-6,15],fill=(210,40,60,255)); d.ellipse([7,2,W-9,7],fill=(255,130,150,255))
    d.ellipse([5,1,W-6,15],outline=(120,16,34,255))
    rect(d,10,5,13,11,(255,255,255,255)); rect(d,10,5,13,6,(255,255,255,255)); rect(d,10,8,13,8,(255,255,255,255))
    return outline(img)

def explosion(frame,size=30,seed=1):
    random.seed(seed*10+frame); img=L(size,size); d=ImageDraw.Draw(img); c=size//2
    cols=[(255,255,255),(255,236,120),(255,170,40),(230,80,30),(110,50,50)]
    rs=[4,9,13,14,13][frame]; 
    if frame<4:
        for i,col in enumerate(cols[:4]):
            rr=max(1,int(rs*(1-i*0.22)))
            d.ellipse([c-rr,c-rr,c+rr,c+rr],fill=col+(255,))
        for _ in range(10):
            a=random.random()*6.28; r=rs+random.randint(0,3)
            x,y=c+int(r*math.cos(a)),c+int(r*math.sin(a)); rect(d,x,y,x+1,y+1,(255,220,100,255))
    else:
        for _ in range(26):
            a=random.random()*6.28; r=random.random()*rs
            x,y=c+int(r*math.cos(a)),c+int(r*math.sin(a)); col=random.choice([(90,60,60),(60,44,52),(255,150,50)])
            rect(d,x,y,x+1+random.randint(0,1),y+1+random.randint(0,1),col+(255,))
    return img

def bullet_spr(kind):
    img=L(8,8); d=ImageDraw.Draw(img)
    if kind=="p": rect(d,2,3,5,4,(255,240,130,255)); rect(d,3,3,4,4,(255,255,255,255))
    elif kind=="s": d.ellipse([1,1,6,6],fill=(110,240,110,255)); d.ellipse([3,3,4,4],fill=(230,255,230,255))
    else: d.ellipse([1,1,6,6],fill=(255,110,200,255)); d.ellipse([3,3,4,4],fill=(255,230,245,255))
    return img

# ---------- tiles ----------
def rock_tile(seed,top=False,under=False):
    random.seed(seed); img=Image.new("RGBA",(16,16),(112,92,78,255)); d=ImageDraw.Draw(img)
    for _ in range(40):
        x,y=random.randint(0,15),random.randint(0,15)
        d.point((x,y),fill=random.choice([(92,74,64,255),(132,110,92,255),(78,62,54,255)]))
    for _ in range(3):
        x,y=random.randint(0,12),random.randint(3,14); d.line([x,y,x+random.randint(2,4),y+random.randint(-1,1)],fill=(62,48,44,255))
    rect(d,0,15,15,15,(60,46,42,255)); rect(d,15,0,15,15,(84,68,60,255))
    if top:
        rect(d,0,0,15,4,(72,170,70,255)); rect(d,0,0,15,1,(150,222,100,255)); rect(d,0,4,15,5,(40,110,50,255))
        for x in range(0,16,2):
            if random.random()<0.6: rect(d,x,5,x,6+random.randint(0,2),(48,130,56,255))
        for x in range(1,16,3): rect(d,x,-0,x,0,(190,240,130,255))
    return img

def bridge_seg(w):
    img=L(w,14); d=ImageDraw.Draw(img)
    rect(d,0,0,w-1,3,(190,134,66,255)); rect(d,0,0,w-1,0,(236,186,104,255)); rect(d,0,3,w-1,3,(122,80,38,255))
    for x in range(0,w,8): rect(d,x,0,x,3,(90,56,28,255))
    rect(d,0,4,w-1,5,(80,60,48,255))   # steel beam under
    for x in range(4,w,32):
        rect(d,x,6,x+3,13,(104,108,122,255)); rect(d,x,6,x,13,(150,154,168,255))
    return img

# ---------- backgrounds ----------
def sky(w=256,h=240):
    img=Image.new("RGBA",(w,h)); d=ImageDraw.Draw(img)
    stops=[(0,(22,28,84)),(70,(52,48,128)),(120,(142,70,140)),(160,(236,110,110)),(190,(255,176,96))]
    bayer=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]
    for y in range(h):
        for x in range(w):
            t=y
            for i in range(len(stops)-1):
                if stops[i][0]<=t<=stops[i+1][0]:
                    f=(t-stops[i][0])/(stops[i+1][0]-stops[i][0]); f2=f*16
                    k=1 if f2>bayer[y%4][x%4] else 0
                    c=stops[i+1][1] if k else stops[i][1]; break
            else: c=stops[-1][1]
            img.putpixel((x,y),c+(255,))
    d=ImageDraw.Draw(img)
    # sun
    d.ellipse([170,150,206,186],fill=(255,226,150,255)); d.ellipse([176,156,200,180],fill=(255,244,200,255))
    # cloud streaks
    random.seed(4)
    for (x,y,wd) in [(20,60,60),(120,44,80),(60,96,50),(190,84,56),(20,128,70)]:
        rect(d,x,y,x+wd,y+2,(255,150,150,255)); rect(d,x+6,y+3,x+wd-8,y+4,(220,110,140,255))
    return img
def ridge(w,base,amp,col,hi,seed,scale=40):
    random.seed(seed); img=L(w,240); d=ImageDraw.Draw(img)
    ph=[random.random()*6.28 for _ in range(3)]
    for x in range(w):
        h=amp*(0.5+0.3*math.sin(x/scale+ph[0])+0.2*math.sin(x/(scale*0.43)+ph[1])+0.1*math.sin(x/(scale*0.19)+ph[2]))
        y=int(base-h); rect(d,x,y,x,239,col); rect(d,x,y,x,y,hi)
    return img
def jungle_layer(w,base,col,hi,seed,size=(10,18)):
    random.seed(seed); img=L(w,240); d=ImageDraw.Draw(img)
    rect(d,0,base,w,239,col)
    for x in range(-6,w+6,random.randint(8,13)):
        r=random.randint(*size); y=base-random.randint(0,6)
        d.ellipse([x-r,y-r,x+r,y+r//2],fill=col)
        d.ellipse([x-r+3,y-r+1,x+r//2,y-r//3],fill=hi)
    return img
def waterfall(img,x,y0,y1):
    d=ImageDraw.Draw(img)
    rect(d,x,y0,x+10,y1,(170,214,240,255))
    for yy in range(y0,y1,3): rect(d,x+random.randint(1,8),yy,x+random.randint(2,9),yy+1,(255,255,255,255))
    d.ellipse([x-6,y1-3,x+16,y1+5],fill=(230,244,255,255))
def palm(img,x,base,hgt,lean=0):
    d=ImageDraw.Draw(img); tx=x+lean
    for i in range(hgt):
        px=x+int(lean*(i/hgt)**1.5); rect(d,px,base-i,px+3,base-i,(70,48,40,255)); 
        if i%5==0: rect(d,px,base-i,px+3,base-i,(48,32,32,255))
    top=(tx+1,base-hgt)
    for ang in [-170,-140,-110,-70,-40,-10,160]:
        a=math.radians(ang)
        pts=[top,(top[0]+math.cos(a)*14,top[1]+math.sin(a)*8-2),(top[0]+math.cos(a)*22,top[1]+math.sin(a)*12+8)]
        d.line([pts[0],pts[1],pts[2]],fill=(34,120,58,255),width=3)
        d.line([pts[0][0],pts[0][1]-1,pts[1][0],pts[1][1]-1],fill=(94,188,90,255),width=1)

def water(img,y0,w=256):
    d=ImageDraw.Draw(img)
    for y in range(y0,240):
        f=(y-y0)/(240-y0); c=(int(40-20*f),int(120-50*f),int(190-60*f),255); rect(d,0,y,w,y,c)
    random.seed(9)
    for _ in range(60):
        x,y=random.randint(0,w),random.randint(y0+2,238); rect(d,x,y,x+random.randint(3,8),y,(150,210,240,255))

def font(sz=8):
    try: return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",sz)
    except: return ImageFont.load_default()
