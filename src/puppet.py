"""Generate the NYE puppets. blender -b --python puppet.py -- 0 1 2 3 4 5 6 7"""
import bpy as b, os, sys, random, math
from math import sin,cos,pi,radians,sqrt
from mathutils import Vector, Euler
args=sys.argv[sys.argv.index('--')+1:]
root=os.path.dirname(os.path.abspath(__file__))
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=int(os.getenv("SAMPLES",42))
s.cycles.use_denoising=False
s.cycles.max_bounces=4
s.cycles.diffuse_bounces=2
s.cycles.glossy_bounces=2
s.render.resolution_x=s.render.resolution_y=int(os.getenv("SIZE",546))
s.render.resolution_percentage=100
s.render.film_transparent=True
s.render.image_settings.file_format='WEBP'
s.render.image_settings.color_mode='RGBA'
s.render.image_settings.quality=89
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs[0].default_value=(.51,.56,.81,1)
s.world.node_tree.nodes.get('Background').inputs[1].default_value=.5

def color(c):
    return [((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in [0,2,4]]
def shade(c,k):
    return ''.join(f'{max(0,min(255,round(int(c[i:i+2],16)*k))):02X}' for i in (0,2,4))
def mix(a,c,k):
    return ''.join(f'{round(int(a[i:i+2],16)*(1-k)+int(c[i:i+2],16)*k):02X}' for i in (0,2,4))
mats={}
def mat(c):
    if c in mats:return mats[c]
    m=b.data.materials.new(name='Vinyl '+c)
    mats[c]=m;m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color(c),1)
    p.inputs['Roughness'].default_value=.46
    p.inputs['Specular IOR Level'].default_value=.28
    if c=='FFB523':p.inputs['Metallic'].default_value=.48
    if c=='160F1B':p.inputs['Roughness'].default_value=.22
    return m
def finish(c, rot=(0,0,0), parent=None):
    ob=b.context.object
    ob.data.materials.append(mat(c))
    for f in ob.data.polygons:f.use_smooth=True
    ob.rotation_euler=tuple(radians(v) for v in rot)
    ob.parent=parent or pivot
    return ob
def blob(c,x,y,z,w,d,h,angle=0,tilt=0,turn=0,parent=None):
    b.ops.mesh.primitive_uv_sphere_add(segments=36,ring_count=22,location=(x,y,z))
    ob=finish(c,(tilt,angle,turn),parent);ob.scale=(w,d,h)
    return ob
def block(c,x,y,z,w,d,h,angle=0,turn=0):
    b.ops.mesh.primitive_cube_add(size=2,location=(x,y,z))
    ob=finish(c,(0,angle,turn))
    for v in ob.data.vertices:v.co.x*=w;v.co.y*=d;v.co.z*=h
    mod=ob.modifiers.new('Soft edges','BEVEL');mod.width=min(w,d,h)*.47;mod.segments=4
    return ob
def join(parent,xyz,angle=0,tilt=0,turn=0):
    e=b.data.objects.new('Part',None);b.context.collection.objects.link(e)
    e.parent=parent;e.location=xyz;e.rotation_euler=tuple(radians(v) for v in (tilt,angle,turn));return e
def torus(c,x,y,z,r,bw,angle=0,tilt=90,turn=0,parent=None):
    b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=bw,major_segments=56,minor_segments=16,location=(x,y,z))
    return finish(c,(tilt,angle,turn),parent)
def light(name,xyz,power,col,size):
    b.ops.object.light_add(type='AREA',location=xyz)
    ob=b.context.object;ob.name=name;ob.data.energy=power;ob.data.color=col
    ob.data.shape='DISK';ob.data.size=size;ob.rotation_euler=(-ob.location).to_track_quat('-Z','Y').to_euler()
def hat(side,c1,c2):
    e=join(pivot,(side*.55,-.19,1.14),side*27,6)
    b.ops.mesh.primitive_cone_add(vertices=64,radius1=.42,radius2=.04,depth=.80,location=(0,0,.4))
    finish(c1,parent=e)
    for h in (0,.29,.55):
        torus(c2,0,0,h,.415-h*.475,.044 if h else .069,tilt=0,parent=e)
    blob(c2,0,0,.82,.16,.16,.16,parent=e)
def cast(i):
    global pivot
    b.ops.object.select_all(action='SELECT');b.ops.object.delete(use_global=False)
    random.seed(16+i)
    pivot=join(None,(0,0,0),[6,-7,-4,9,-4,5,11,-7][i],0,[13,-14,-8,13,-12,14,9,-8][i])
    skin=['F6A772','FFBE90','A75532','F1895B','E39765','FFAD7C','8C4737','FFBC97'][i]
    hair=['602B19','D99136','231827','BE3212','20172D','FF5399','261717','592018'][i]
    shirt=['0ECDA4','F93378','974BEE','28ADEB','F83A20','4832D3','FFC329','15ACA9'][i]
    trim=['FBE42B','FFE12F','FF9111','FFF9C9','FFCE2F','37FFDE','C9326C','FF7166'][i]
    lip=mix(skin,'CF212B',.48);nose=mix(skin,'F64A47',.37);blush=mix(skin,'E83731',.37)
    iris=['256958','357F95','834419','39948D','703719','268ABE','A75C19','497A6B'][i]
    W=[1.06,1.04,1.11,1.02,1.15,1.0,1.12,1.11][i];H=[1.14,1.13,1.1,1.23,1.04,1.15,1.19,1.11][i]
    # Rounded bust
    blob(shirt,0,0,-1.69,1.22,.68,.51,-pivot.rotation_euler.y*57.3)
    blob(skin,0,0,-1.17,.395,.40,.48)
    blob(trim,0,-.08,-1.304,.55,.49,.156)
    # Profile
    blob(skin,0,0,0,W,.893,H)
    for side in (-1,1):
        a=side
        blob(skin,a*W,-.035,-.088,.274,.197,.354,a*23)
        blob(blush,a*(W+.073),-.202,-.09,.124,.044,.197,a*20)
        blob(skin,a*(W+.032),-.241,-.158,.085,.044,.088)
        if i in (1,5,7):torus('FFB523',a*(W+.086),-.224,-.452,.165,.045,0,90,25*a)
        blob(skin,a*.525,-.523,-.296,.433,.266,.373)
        blob(blush,a*.674,-.75,-.29,.17,.036,.105,-a*13,0,a*23)
        if i in (0,1,3,7):
            for j in range(3):blob(shade(blush,.68),a*(.567+j*.085),-.827+.031*j,-.29+(j%2)*.068,.022,.021,.022)
    # Hair
    blob(hair,0,.15,.54,W*1.04,.868,.79)
    for side in (-1,1):
        blob(hair,side*(W-.116),-.07,.42,.18,.39,.45,side*-7)
    if i==0:
        for j in range(6):
            blob(shade(hair,1.06-.025*j),-.74+.27*j,-.465,.98+.11*sin(j*.81),.297,.338,.507,39-j*3)
        hat(-1,'FF415C','FFC61B')
    if i in (1,5,7):
        for side in (-1,1):
            blob(hair,side*.886,.295,-.24,.434,.572,1.29,-side*10)
            blob(hair,side*.936,-.265,.415,.213,.314,.72,-side*18)
            blob(hair,side*.499,-.487,.976,.34,.32,.685,-side*(60 if i!=7 else 42))
            for j in range(3):
                blob(shade(hair,1.07-j*.06),side*(.965+.086*j),.052,-.631-j*.166,.31,.36,.549,-side*21)
        if i==1:
            blob(hair,.58,.135,1.303,.5,.443,.45,-21)
            for j in (-1,1):blob(trim,.55+j*.225,-.401,1.389,.289,.148,.198,-j*24)
            blob(shirt,.55,-.534,1.389,.137,.14,.13)
        if i==5:
            for side in (-1,1):
                blob(hair,.971*side,.271,.831,.493,.45,.545)
            for j in range(5):blob(hair,(j-2)*.281,-.68,.884,.223,.201,.322,5+j*3)
        if i==7:hat(1,trim,'FFB523')
    if i in (2,3,6):
        for j in range(11):
            a=pi*(.066+.085*j)
            blob(shade(hair,random.uniform(.9,1.2)),.991*cos(a),-.225,.39+.812*sin(a),.28,.39,.30)
        for j in range(7):
            blob(shade(hair,random.uniform(.9,1.18)),(j-3)*.255,-.56,.926+.1*random.random(),.233,.256,.216+random.random()*.132)
        if i==2:hat(1,'25EAC5','F63B8C')
        if i==3:
            blob(hair,0,0,-.714,.969,.676,.624)
            blob(hair,0,-.418,-.855,.829,.305,.419)
        if i==6:
            for j in range(5):
                blob(shade(hair,1.20),-.76+j*.36,-.13,1.237,.347,.441,.435,18)
            for j in range(3):blob(trim,-.66+j*.11,-.864,.96,.043,.045,.244,29)
    if i==4:
        blob(hair,-.25,-.403,.89,.76,.358,.359,-12)
        blob(hair,.578,-.401,.842,.477,.351,.255,29)
        hat(-1,shirt,trim)
    # Googly eyes
    for side in (-1,1):
        a=side;x=a*.412;z=.204+a*[.032,-.03,.024,-.01,-.044,.01,.025,-.03][i]
        sz=.371+.024*a*(1 if i%2 else -1)
        blob('FFF7DB',x,-.811,z,sz,.345,sz*(.91 if i in [3,4] else 1.04))
        adj=[.106,-.047,.015,.029,-.059,.063,-.086,.034][i]
        px=x+adj-a*(.077 if i!=2 else -.085)
        pz=z+[-.021,.067,-.043,.028,-.074,.042,-.043,-.055][i]
        py=-1.145+((px-x)**2+(pz-z)**2)*1.3
        blob(iris,px,py,pz,.151,.049,.163)
        blob('160F1B',px,py-.028,pz,.112,.05,.127)
        blob('FFFFFF',px-.043,py-.074,pz+.066,.039,.017,.041)
        blob('FFFFFF',px+.051,py-.076,pz-.037,.016,.009,.017)
        blob(hair if i not in (1,5) else '804729',x+.051*a,-.849,.657+a*(.076 if i in (0,2,4,6) else -.043),.253,.092,.084,a*([21,15,-18,6,-5,17,-20,21][i]))
        if i in (2,7):
            torus('391C38' if i==7 else 'FFB523',a*.461,-1.134,.226,.399,.046)
            blob('FFB523',0,-1.146,.23,.09,.04,.031)
        if i in (1,5):
            for j in (0,1):blob('532A26',a*(.723-.076*j),-.98,.397+.101*j,.034,.035,.121,a*(59-16*j))
    # Silly mouth
    w=[.498,.42,.26,.384,.404,.2,.481,.434][i];h=[.25,.25,.292,.191,.23,.206,.161,.28][i]
    z=-.60
    blob(lip,0,-.782,z,w+.048,.124,h+.052)
    blob('440F25',0,-.825,z,w,.135,h)
    if i not in [5,6]:
        blob('FB5362',.024,-.899,z-h*.538,w*.562,.066,h*.327)
    if i in (0,1,2,3,4,6,7):
        n=2 if i in (0,2) else 4
        for j in range(n):
            x=(j-(n-1)/2)*(w*.468 if n==4 else w*.509)
            block('FFFBDB',x,-.936+(x/w)**2*.074,z+h*(.598-(x/w)**2*.43)+.008*(j%2),w*(.217 if n==4 else .231),.049,.101 if i in (0,2) else .079,x*30,x*38)
    if i==4:
        for a in (-1,1):blob(hair,a*.269,-.975,-.376,.343,.159,.178,a*17)
    if i in (0,6):
        for a in (-1,1):
            block(trim,a*.213,-.682,-1.466,.181,.091,.132,a*19)
        blob(shirt,0,-.74,-1.466,.128,.081,.114)
    # Oversized noses
    ns=[.247,.199,.252,.319,.29,.244,.268,.226][i]
    blob(nose,0,-1.082,-.147,ns,.303,ns*.855)
    for a in (-1,1):blob(shade(nose,.66),a*ns*.459,-1.31,-.147-ns*.455,.038,.023,.027,-a*19)
    # Lighting
    light('Softbox',(-3.6,-4.96,5.3),640,(1,.808,.675),4.3)
    light('Fill',(3,-4.84,1.65),280,(.81,.9,1),3.7)
    light('Rim',(3.61,1.8,3.54),950,(1,.59,.22),3.2)
    light('Kicker',(-4.3,1.04,1.05),660,(.39,.53,1),2.7)
    b.ops.object.camera_add(location=(0,-8,.29));cam=b.context.object
    cam.rotation_euler=(Vector((0,0,-.08))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO';cam.data.ortho_scale=[4.16,4.0,4.15,3.98,4.06,3.69,3.945,4.11][i];s.camera=cam
    b.context.view_layer.update()
    verts=[cam.matrix_world.inverted() @ (o.matrix_world @ v.co) for o in s.objects if o.type=="MESH" for v in o.data.vertices]
    lo=min(p.y for p in verts);hi=max(p.y for p in verts)
    cam.location+=cam.rotation_euler.to_matrix() @ Vector((0,(lo+hi)*.5,0))
    cam.data.ortho_scale=(hi-lo)*1.045
    s.render.filepath=os.path.join(root,str(i)+'.webp')
    b.ops.render.render(write_still=True)
for i in args:cast(int(i))
