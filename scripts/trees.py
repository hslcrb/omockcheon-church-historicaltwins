"""Bake a small crown atlas with recursive branches, scattered leaflets and self-shading."""
from PIL import Image,ImageDraw
import random,math
from math import sin,cos,pi
random.seed(748)
r=random.uniform
S=2048
for i in range(3):
 img=Image.new('RGBA',(S,S))
 d=ImageDraw.Draw(img)
 sprays=[]
 def branch(x,y,a,l,w,t):
  for j in range(4):
   a+=r(-.14,.14)
   X=x+l*.25*sin(a)
   Y=y-l*.25*cos(a)
   d.line((x,y,X,Y),(66,53,42),max(1,int(w)))
   d.line((x+w*.22,y,X+w*.22,Y),(105,97,77),max(1,int(w*.32)))
   x,y=X,Y
   w*=.945
   if j>0 and t>0:
    b=a*.73+(-1 if j%2 else 1)*r(.26,1.1)*(1 if i!=1 else .68)
    branch(x,y,b,l*r(.52,.81),w*.68,t-1)
  if t==0:sprays.append((x,y,r(-1,1)))
 for a in [0,-.17,.21]:
  branch(1024,2048,a,r(555,655),r(32,55),5)
 sprays.sort(key=lambda f:f[2])
 for x,y,z in sprays:
  v=r(.6,1.3)*(.62+.22*z+.54*(1-y/S))
  col=[(111,137,56),(67,118,69),(191,157,48)][i]
  for j in range(90):
   dx,dy=random.gauss(0,32),random.gauss(0,24)
   b=v*r(.53,1.4)*(1-dy*.006)
   c=tuple(max(0,min(255,int(k*b))) for k in col)
   a=r(0,pi);l=r(5,15);u=sin(a)*l;w=cos(a)*l
   X=x+dx;Y=y+dy
   d.polygon([(X-u,Y-w),(X+w*.56,Y-u*.56),(X+u,Y+w),(X-w*.56,Y+u*.56)],c)
 box=img.getbbox()
 img=img.crop(box).resize((768,900),Image.Resampling.LANCZOS)
 img.save('public/art/tree%d.webp'%i,quality=89)
