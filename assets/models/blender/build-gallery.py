"""Blender 5.1. Extend the seven source frames of RigifyBase.blend for the gallery."""
import bpy, math, sys
from pathlib import Path
from mathutils import Matrix

src = Path(__file__).resolve().parent
if Path(bpy.data.filepath).resolve() != src / 'RigifyBase.blend':
    raise ValueError(f"Load {src / 'RigifyBase.blend'}")
sys.dont_write_bytecode = True
sys.path.insert(0,str(src))
from rig_controls import rig, body, scene, pb, V, X, Y, Z, I, R, align, torso, limb, fk, update, move_abs

# Coordinates in viewer millimetres. Convert to Blender at the rig boundary.
def web(p): return V((p[0],-p[2],p[1]))
def point(k): return pb['DEF-'+k].head * 1000
def xyz(p): return tuple(round(v,1) for v in (p.x,p.z,-p.y))
def rotation(k): return pb[k].matrix.to_3x3() @ pb[k].bone.matrix_local.to_3x3().inverted()

digits = [f'{d}.0{i}' for d in ('thumb','f_index','f_middle','f_ring','f_pinky') for i in range(1,4)]
lumbar=['tweak_spine.001','tweak_spine.002','tweak_spine.003']
controls=lumbar+['root','hips','chest','neck','head','spine_fk.003']
for s in ('L','R'):
    controls += [k+'.'+s for k in ['shoulder','upper_arm_fk','forearm_fk','hand_fk','thigh_fk','shin_fk','foot_fk',*digits]]
def arm_tweaks(side):
    return [f'{bone}_tweak.{side}{suffix}' for bone in ('upper_arm','forearm') for suffix in ('','.001')]
controls+=arm_tweaks('L')+arm_tweaks('R')
scene.frame_set(5)
handle = point('hand.L')
template = {k:rotation(k+'.L') for k in ['hand_fk',*digits]}

def record(frame):
    for k in controls:
        b=pb[k]
        b.keyframe_insert('location',frame=frame,group=k)
        b.keyframe_insert('rotation_quaternion' if b.rotation_mode=='QUATERNION' else 'rotation_euler',frame=frame,group=k)
    for s in ('L','R'):
        for k in ('upper_arm_parent','thigh_parent'):
            pb[k+'.'+s].keyframe_insert('["IK_FK"]',frame=frame,group=k+'.'+s)

def start(origin, lateral, up, shoulders, spine, tilt=(0,0), look=0):
    scene.frame_set(1)
    for k in controls: pb[k].matrix_basis=Matrix.Identity(4)
    fk()
    hip = align(X,Z,web(lateral),web(up))
    chest = align(X,Z,web(shoulders),web(spine))
    torso(web(origin),hip,chest,R(Y,-tilt[0]),R(Y,tilt[1]),R(Z,look))
    for s in ('L','R'):
        print('BASE',s,xyz(point('thigh.'+s)),xyz(point('upper_arm.'+s)))

def round_back(offsets):
    # Distribute the lumbar contour over the three intermediate Rigify controls.
    back=rotation('chest') @ Y
    for name,mm in zip(lumbar,offsets):
        m=pb[name].matrix.copy()
        m.translation+=back*(mm/1000)
        pb[name].matrix=m
    update()

def bend(start,end,hint,a,b):
    v=end-start
    dist=v.length
    if dist>a+b or dist<abs(a-b):
        raise ValueError(f'Unreachable wrist target at {dist:.2f} mm')
    v.normalize()
    along=(dist**2+a*a-b*b)/(2*dist)
    plane=hint-start
    elbow=start+along*v+math.sqrt(max(0,a*a-along*along))*(plane-plane.dot(v)*v).normalized()
    return elbow-start,start+v*dist-elbow

def arm(s,height,radial,hint,down=False,roll=0,grip=None,elbow_angle=3):
    # Use Peter Pan's calibrated hand, reflected across the body's sagittal
    # plane for the opposite side. Move the entire grip around the axis.
    flip = I if s=='L' else Matrix.Diagonal((-1,1,1))
    transform = flip @ (R(X,180) if down else I)
    in_plane=transform @ handle
    rot=align(Z,(in_plane.x,in_plane.y,0),Z,web((radial[0],0,radial[1]))) @ transform
    target=rot @ handle
    p=point('upper_arm.'+s)
    if grip:
        target,rot=grip(target,rot)
    if height is None:
        # Recompute reach after tilting the grip around the fingers.
        a,b=[pb[k+'_fk.'+s].bone.length*1000 for k in ('upper_arm','forearm')]
        height=p.z+math.sqrt(a*a+b*b+2*a*b*math.cos(math.radians(elbow_angle))-(p.x-target.x)**2-(p.y-target.y)**2)
    target.z=height
    u,v=bend(p,target,web(hint),*[pb[k+'_fk.'+s].bone.length*1000 for k in ('upper_arm','forearm')])
    limb(s,True,u,v,roll,rot @ template['hand_fk'] @ flip)
    for k in digits:
        move_abs(k+'.'+s,rot @ template[k] @ flip)
        update()
    print('GRIP',s,xyz(point('forearm.'+s)),xyz(point('hand.'+s)),round((point('hand.'+s)-target).length,2))

def leg(s,a,b,roll=0):
    limb(s,False,web(a),web(b),roll)
    print('LEG',s,xyz(point('shin.'+s)),xyz(point('foot.'+s)))

def hook():
    start((-285,1010,125),(252,-33,30),(97,406,-152),(320,-115,-90),(102,398,-180),(6,3),look=-38)
    leg('L',(340,-197,-92),(-203,-124,-300))
    leg('R',(-143,-338,-165),(322,-9,-206))
    move_abs('shoulder.L',rotation('chest') @ R(Z,-14) @ R(Y,-4) @ R(pb['DEF-shoulder.L'].bone.matrix_local.to_3x3() @ Y,-33))
    move_abs('shoulder.R',rotation('chest') @ R(Z,14) @ R(Y,22) @ R(X,-48))
    move_abs('neck',rotation('chest') @ R(X,-17) @ R(Z,-18))
    move_abs('head',rotation('chest') @ R(X,12) @ R(Z,-38))
    update()
    arm('L',1716,(82,-14),(180,1490,-41),roll=-153)
    arm('R',None,(-.7,.82),(-410,1680,-35),roll=-140,elbow_angle=1)
    # Rigify distributes twist via intermediate tweak controls. Set the
    # roll without moving the joint centres or either grip.
    for side,angles in [('L',(-19,-8,73,0)),('R',(25,0,-25,0))]:
        for name,angle in zip(arm_tweaks(side),angles):
            pb[name].matrix_basis=R(Y,angle).to_4x4()
    update()

def wrist():
    start((-132,858,-212),(183,-173,50),(403,310,-159),(120,-272,70),(365,304,-33),(0,23))
    leg('L',(275,33,295),(257,-19,288))
    leg('R',(-181,265,244),(-207,207,250))
    arm('L',685,(1,-.38),(203,621,-194))
    arm('R',1476,(-29,-78),(12,1393,-301),roll=108)

def forearm():
    start((107.8,968.4,40.8),(-91,0,240),(107,-510,41),(-118,0,295),(148,-440,56),(35,35))
    chestrot=rotation('chest')
    move_abs('neck',chestrot @ R(X,-19))
    move_abs('head',chestrot @ R(X,-50))
    update()
    for s,sign in [('L',1),('R',-1)]:
        side=V((-.355,0,.935))*sign
        forward=V((-.935,0,-.355))
        leg(s,forward*36+V((0,394,0))-side*19,forward*100+V((0,364,0))-side*16)
        hand=align((56*sign,-12,-108),(-sign,0,0),web(forward),-Z)
        limb(s,True,web(side*10+V((0,-254,0))),web(forward*239+V((0,-18,0))),0,hand)
        print('BASEHAND',s,xyz(point('forearm.'+s)),xyz(point('hand.'+s)))

def sit():
    start((-86,970,-135),(193,74,-152),(-238,463,-69),(261,114,-148),(-181,472,-60),(12,0))
    leg('L',(221,13,344),(198,-47,321))
    leg('R',(220,-12,338),(232,-74,297))
    arm('L',1690,(.42,-.92),(91,1590,-259))
    limb('R',True,web((-249,-150,169)),web((-163,-131,208)))

def jasmine():
    start((16,1360,-238),(-18,-253,44),(490,60,-28),(6,-322,14),(394,72,341),(18,8),-12)
    leg('L',(-213,17,340),(-222,7,307))
    move_abs('foot_fk.L',rotation('foot_fk.L') @ R(X,9))
    update()
    leg('R',(75,213,339),(-349,-131,64))
    arm('L',896,(1,-.17),(135,1056,-20),True)
    limb('R',True,web((210,241,106)),web((147,236,100)))

def split_grip(s,radial,hint,down,angle,roll=0):
    # Solve wrist height for the desired bend at the elbow.
    p = point('upper_arm.'+s)
    q = web((radial[0],0,radial[1])).normalized() * math.hypot(handle.x,handle.y)
    a,b = [pb[k+'_fk.'+s].bone.length*1000 for k in ('upper_arm','forearm')]
    h = math.sqrt(a*a+b*b+2*a*b*math.cos(math.radians(angle))-(p.x-q.x)**2-(p.y-q.y)**2)
    arm(s,p.z+(-h if down else h),radial,hint,down,roll)

def long_leg(side,axis,hint):
    # Preserve the knee plane with a small residual bend at full extension.
    a,b = [pb[k+'_fk.'+side].bone.length*1000 for k in ('thigh','shin')]
    length = math.sqrt(a*a+b*b+2*a*b*math.cos(math.radians(2.4)))
    u,v = bend(V((0,0,0)),web(axis).normalized()*length,web(hint),a,b)
    limb(side,False,u,v)

def cupid(bare=False):
    start((314,1285,133.4),(75,-66,0),(66,75,0),(82,-56,0),(56,82,-10),(21,12),-18)
    leg('R',(-381,90,-84),(144,-200,-290))
    if bare:
        # Keep the plantar plane tangent to the pole from heel to ball.
        long_leg('L',(-327.25,-705,-67.7),(-165,-353,-23))
        move_abs('foot_fk.L',align(web((0,1,0)),web((.225,0,1)),web((.65,.058,.76)),-Z))
        update()
    else:
        # Align the inner platform wall with the pole. Keep the 2.4 degree
        # knee bend, moving the ankle out to allow for the shoe thickness.
        long_leg('L',(-331.421,-681.442,-194.893),(-168,-354,-89))
        sole=align(X,Z,web((.77537,-.28293,-.56458)),web((.62626,.45954,.62978)))
        move_abs('foot_fk.L',R(X,-.914) @ R(Z,-3.638) @ R(-Y,1.106) @ sole)
        update()
    limb('R',True,web((-120,210,90)),web((-76,210,108)))
    limb('L',True,web((180,-158,44)),web((185,-137,81)))

def ayesha():
    start((527,1618,0),(0,0,-1),(-34,-94,0),(19,-42,-312),(-45,-90,0),(46,11),0)
    round_back((9,13,5))
    for s,sign in [('L',-1),('R',1)]:
        long_leg(s,(-264,-46,737*sign),(-148,-23,375*sign))
    move_abs('shoulder.L',rotation('chest') @ R(Z,4) @ R(Y,-44))
    update()
    split_grip('L',(.809,-.588),(130,830,-20),True,2.2,0)
    split_grip('R',(.848,.530),(182,1360,315),False,32,-35)
    # Turn the complete solution around the pole for the opening view.
    pb['root'].matrix=R(Z,49).to_4x4() @ pb['root'].matrix
    update()


def chair():
    start((-390,1000,0),(1,-.22,0),(.22,1,0),(1,-.25,0),(.25,1,0),(-8,24))
    leg('L',(52,10,395),(-25,-375,-10))
    leg('R',(-52,-8,395),(25,-375,-12))
    arm('L',1110,(.5,.8660254),(-257.7,1376.6,268.9),True)
    arm('R',1820,(-1,0),(-559.4,1697.1,-220.5))

def front_hook():
    start((-290,1115,213.5),(.49,-.14,-.86),(.14,1,.08),(.1,-.20,-.98),(.18,1,.10),(-9,24))
    leg('L',(381,90,-84),(-144,-200,-290))
    leg('R',(-75,-376,100),(30,-60,-374))
    arm('L',1320,(-1,0),(-387.7,1480.2,27.8),True)
    arm('R',1930,(-1,.65),(-245,1850,500))

def fireman():
    start((0,1170,-342),(1,0,0),(0,1,-.12),(1,0,0),(0,1,-.12),(-20,20))
    leg('L',(-12,-249,330),(-31,-380,2))
    leg('R',(12,-238,335),(31,-380,-2))
    arm('L',1810,(.63,-.78),(450,1530,-340))
    arm('R',1960,(-.63,-.78),(-400,1800,-200))

def fireman_contact():
    start((0,1170,-282),(1,0,0),(0,1,-.35),(1,0,.12),(.04,1,.315),(-20,20))
    upright_leg('L',77,63,47,-36)
    upright_leg('R',-77,63,-47,-36)
    move_abs('shoulder.L',rotation('chest') @ R(Z,-19) @ R(Y,-15))
    update()
    def tilted_grip(target,rot):
        target.z=0
        palm=rot @ (template['hand_fk'] @ (pb['f_middle.01.L'].bone.head_local-pb['hand_fk.L'].bone.head_local))
        palm.z=0
        tilt=R(R(Z,26) @ palm.cross(Z).normalized(),26)
        pivot=Z*33
        wrist=tilt @ (target-pivot)+pivot+target.normalized()+palm.normalized()*14
        return wrist,tilt @ rot
    move_abs('shoulder.R',rotation('chest') @ R(Y,29))
    update()
    arm('L',1747,(48,-65),(-5,1516,-65),roll=42,grip=tilted_grip)
    arm('R',1960,(-.63,-.78),(-400,1800,-200))

def cross_arms():
    for s,sign in [('L',1),('R',-1)]:
        limb(s,True,web((sign*250,0,12)),web((sign*238,-3,19)))

def crucifix(invert=False):
    start((0,1250,150),(1,0,0),(0,1,.10),(1,0,0),(0,1,.20))
    leg('L',(-27,-380,-130),(-6,-352,-144))
    leg('R',(26.4,-380,-130),(6,-350,-155))
    cross_arms()
    if invert:
        pb['root'].matrix=Matrix.Translation(Z*2.85) @ R(X,180).to_4x4() @ pb['root'].matrix
        update()

def crucifix_contact(invert=False):
    start((-8,1250,-119),(1,0,.08),(0,1,-.41),(1,0,0),(0,1,-.35))
    upright_leg('L',77,29,52,-23)
    upright_leg('R',-69,54,-58,47)
    cross_arms()
    if invert:
        pb['root'].matrix=Matrix.Translation(Z*2.85) @ R(X,180).to_4x4() @ pb['root'].matrix
        update()

def inv_crucifix(): crucifix(True)


def butterfly():
    start((-245,1650,42.4),(0,0,1),(-.38,-1,0),(0,0,1),(-.38,-1,0),(18,15))
    leg('L',(381,90,-84),(-144,-200,-290))
    long_leg('R',(-590,345,-125),(-295,182,-64))
    move_abs('shoulder.L',rotation('chest') @ R(Z,-30) @ R(Y,-23) @ R(pb['DEF-shoulder.L'].bone.matrix_local.to_3x3() @ Y,-16))
    move_abs('shoulder.R',rotation('chest') @ R(Z,10) @ R(Y,7))
    update()
    # At near extension the elbow hint also sets axial rotation. Keep
    # both arm segments on the short rotation path to the lower grip.
    split_grip('L',(-.365,.931),(-130,1117,181),True,5)
    split_grip('R',(-.985,-.17),(-354,1380,-305),False,56,-48)
    pb['upper_arm_tweak.R'].matrix_basis=R(Y,-26).to_4x4()
    update()

# R2: revised pose identity. The historic R1 samples remain as hidden rollback frames.
def radial_at(s):
    p=xyz(point('upper_arm.'+s))
    return (p[0],p[2])

def chair_r2():
    start((-315,1000,-45),(.85,-.13,-.53),(.12,1,.04),(.8,-.13,-.59),(.10,1,.04),(-10,14))
    leg('L',(215,10,335),(5,-375,-10))
    leg('R',(185,-8,355),(-5,-375,-12))
    split_grip('L',(-1,-.45),(-30,1600,-80),False,15)
    arm('R',1184.0643840285188,(math.cos(2.0636225846331024),math.sin(2.0636225846331024)),(-421.57572524513523,1229.699698555437,444.17314433775323),True,-5.18112076411116)

def horiz_leg(s,foot_xz,knee_y,hint_xz):
    # A horizontal lower leg imposes equal knee and ankle height. Intersect
    # the projected thigh-reach circle with the shin-reach circle in XZ.
    p=point('thigh.'+s)
    h=web((xyz(p)[0],knee_y,xyz(p)[2]))
    end=web((foot_xz[0],knee_y,foot_xz[1]))
    a,b=[pb[k+'_fk.'+s].bone.length*1000 for k in ('thigh','shin')]
    projected=math.sqrt(a*a-(p.z-h.z)**2)
    u,v=bend(h,end,web((hint_xz[0],knee_y,hint_xz[1])),projected,b)
    limb(s,False,h+u-p,v)

def front_hook_r2():
    x,z,yaw,delta,phi,psi,dx,dz=(-252.20934560119372,111.5832598384353,18.62591845846547,261.66926321176277,-.33628650088420625,-2.0508253781413397,-102.47176292709796,50.92212000155146)
    t=math.radians(yaw)
    start((x,1160,z),(math.cos(t),0,math.sin(t)),(.10,1,0),(1,-.1,-.24),(.24,1,.01),(14,7))
    # Both knees share one height, both shins in the world-horizontal plane.
    p=point('thigh.L')
    a,b=[pb[k+'_fk.L'].bone.length*1000 for k in ('thigh','shin')]
    h=math.sqrt(a*a-delta*delta)
    u=web((h*math.cos(phi),-delta,h*math.sin(phi)))
    v=web((b*math.cos(psi),0,b*math.sin(psi)))
    limb('L',False,u,v)
    f=xyz(point('foot.L'))
    horiz_leg('R',(f[0]+dx,f[2]+dz),xyz(p+u)[1],(-90,330))
    split_grip('L',radial_at('L'),(-70,1800,120),False,2.4)
    arm('R',1355.5864197530857,(math.cos(2.9959327846364876),math.sin(2.9959327846364876)),(-271.8124142661179,1303.5253772290803,359.36556927297676),True,1.2671467764060362)

def upright_leg(s, kx,kz,fx,fz):
    p=point('thigh.'+s)
    a,b=[pb[k+'_fk.'+s].bone.length*1000 for k in ('thigh','shin')]
    h=xyz(p)
    u=V((kx-h[0],0,kz-h[2]))
    v=V((fx-kx,0,fz-kz))
    u.y=-math.sqrt(a*a-u.length_squared)
    v.y=-math.sqrt(b*b-v.length_squared)
    limb(s,False,web(u),web(v))

def fireman_r2():
    yaw=math.radians(29.691291669525768)
    start((-44.794614431752194,1170,-263.369663810299),(math.cos(yaw),0,math.sin(yaw)),(0,1,.09759611211127589),(1,0,-.28),(0,1,.04),(-14,18))
    upright_leg('L',92.1905745756487,19.397322366170116,42.77924804939818,-25.033345184011083)
    upright_leg('R',-45.008282048639416,-29.26936366634733,-46.07413187140435,29.45642368721964)
    split_grip('L',(.55,-.84),(190,1750,-160),False,2.4)
    arm('R',1848.229683642532,(math.cos(-2.9716797759153266),math.sin(-2.9716797759153266)),(-13.755935420122213,1607.229683642532,-72.52066496252567),False,6.295729835581438)

def crucifix_r2(invert=False):
    # Face the pole; stagger the two lower legs in depth.
    yaw=math.radians(4.11117373880721)
    start((-7.839000210473646,1250,-131.0),(math.cos(yaw),0,math.sin(yaw)),(0,1,-.35106189011293454),(1,0,0),(0,1,-.35106189011293454))
    upright_leg('L',70.94148578413126,11.170785397922607,41.73944295965626,-25.07410403250789)
    upright_leg('R',-65.27215604055465,49.35219938810056,-52.98707750573064,48.653762353807906)
    cross_arms()
    if invert:
        pb['root'].matrix=Matrix.Translation(Z*2.85) @ R(X,180).to_4x4() @ pb['root'].matrix
        update()

def inv_crucifix_r2(): crucifix_r2(True)


def butterfly_r2():
    x,z,yaw,kx,kz,fx,fz=(-189.90638731921635,100.18840826493732,20.376185010714106,92.11999708747345,110.074024983053,82.50748258187807,-104.3184218175551)
    t=math.radians(yaw)
    start((x,1590,z),(0,0,1),(-.42,-.9,0),(0,0,1),(-.70,-.714,0),(12,12))
    p=xyz(point('thigh.L'))
    a,b=[pb[k+'_fk.L'].bone.length*1000 for k in ('thigh','shin')]
    u=V((kx-p[0],0,kz-p[2]));v=V((fx-kx,0,fz-kz))
    u.y=-math.sqrt(a*a-u.length_squared);v.y=math.sqrt(b*b-v.length_squared)
    limb('L',False,web(u),web(v))
    long_leg('R',(-520,435,-180),(-260,225,-88))
    split_grip('L',(-1,-.10),(-230,1430,390),False,2.4)
    split_grip('R',(-.86,-.5),(-420,1160,-180),True,8)

# R3: use the calibrated upright grip on both sides. The elbow plane of
# elevated arms follows the raised shoulder girdle, including near extension.
def chair_r3():
    start((-369,1000,-137),(.85,-.13,-.53),(.01,1,-.19),(.8,-.13,-.59),(.15,1,.10),(29,0))
    round_back((11,18,8))
    leg('L',(215,-23,335),(5,-375,-10))
    leg('R',(185,-32,355),(-5,-375,-12))
    move_abs('shoulder.R',rotation('chest') @ R(Z,38) @ R(Y,-13))
    move_abs('shoulder.L',rotation('chest') @ R(Z,3) @ R(Y,-38) @ R(pb['DEF-shoulder.L'].bone.matrix_local.to_3x3() @ Y,-21))
    update()
    # Tip the closed grip around the middle knuckle so the forearm can
    # follow the elbow hinge instead of rolling the elbow back for reach.
    def chair_grip(target,rot):
        target.z=0
        palm=rot @ (template['hand_fk'] @ (pb['f_middle.01.L'].bone.head_local-pb['hand_fk.L'].bone.head_local))
        palm.z=0
        tilt=R(R(Z,30) @ palm.cross(Z).normalized(),12)
        pivot=Z*33
        return tilt @ (target-pivot)+pivot+palm.normalized()*3,tilt @ rot
    arm('L',None,(-2,-78),(80,1690,-211),roll=-35,grip=chair_grip,elbow_angle=10)
    arm('R',1290,(-51,66),(-295,1270,260),roll=5)

def front_hook_r3():
    start((-202.823,1160,-173.443),(.95959,0,.28141),(.10,1,0),(1,-.1,.29),(.18,1,.19),(27,1))
    leg('L',(49.65,-282.06,282.45),(-13.36,0,-380.12))
    horiz_leg('R',(-185,-133),xyz(point('shin.L'))[1],(-650,300))
    split_grip('L',radial_at('L'),(120,1860,-450),False,2.4)
    arm('R',1500,(-1,.22),(-400,1430,410))

def front_hook_r4():
    # Wrap the inside knee around the pole. Both shins share a horizontal plane.
    start((-264.92631,1160,-76.64222),(0.52061,0,0.85379),(.10,1,-.28),(1,-.1,.12),(.20,1,-.20),(27,1))
    leg('L',(285.34951,-261.67,107.98216),(52.23663,0,-376.50941))
    horiz_leg('R',(-56.85844,-487.63215),xyz(point('shin.L'))[1],(-690.76517,-187.99861))
    # Tilt the upper grip about the middle knuckle, preserving the thumb-up wrap.
    def high_grip(target,rot):
        target.z=0
        palm=rot @ (template['hand_fk'] @ (pb['f_middle.01.L'].bone.head_local-pb['hand_fk.L'].bone.head_local))
        palm.z=0
        tilt=R(R(Z,42) @ palm.cross(Z).normalized(),9)
        pivot=Z*33
        wrist=tilt @ (target-pivot)+pivot+target.normalized()+palm.normalized()*4
        return wrist,tilt @ rot
    # Protract the right shoulder and share the grip rotation with the forearm.
    move_abs('shoulder.R',rotation('chest') @ R(Z,13) @ R(Y,1))
    update()
    move_abs('shoulder.L',rotation('chest') @ R(Y,-40))
    update()
    arm('L',None,(-.1,-1),(80,1800,230),roll=10,grip=high_grip,elbow_angle=2.4)
    arm('R',1570,(-1,.74),(-520,1650,410),roll=49)
    # Keep elbow flexion in the hinge plane and distribute pronation
    # towards the wrist without moving the fingers or elbow centre.
    for name,degrees in zip(arm_tweaks('R'),(-50,-38,0,23)):
        pb[name].matrix_basis=R(Y,degrees).to_4x4()
    update()
    for side,roll,turn in [('L',20,9),('R',-50,-9)]:
        shin='shin_fk.'+side
        foot='foot_fk.'+side
        axis=(point('foot.'+side)-point('shin.'+side)).normalized()
        move_abs(shin,R(axis,roll) @ rotation(shin))
        update()
        move_abs(foot,R(Z,turn) @ rotation(foot) @ R(X,5))
        update()

def fireman_r3():
    fireman_r2()
    move_abs('shoulder.L',rotation('chest') @ R(Y,-29))
    update()
    split_grip('L',(.55,-.84),(340,1750,-410),False,2.4)

def chopper_r4():
    # Original side study in data/work/chopper/r4. Local +Z points toward
    # the pelvis, +X across the straddle. Solve from neutral, in mm.
    # Keep pelvic and thoracic pitch close and share the turn with the shoulders.
    start((114,1550,186),(1,.06,.04),(0,-1.60,-1),(1,.54,.21),(.32,-1.18,-1))
    c=rotation('chest')
    move_abs('neck',c @ R(X,16) @ R(Z,7))
    move_abs('head',c @ R(X,32) @ R(Z,15))
    move_abs('shoulder.L',c @ R(Z,-12.5) @ R(Y,26.6))
    move_abs('shoulder.R',c @ R(Z,5.5) @ R(Y,-6))
    update()
    for s,k in [('L',1),('R',-1)]:
        long_leg(s,(350*k,-16,-228),(163*k,9,-143))

    def lower_grip(target,rot):
        # Tilt the entire grip about the middle knuckle, keeping thumb and
        # fingers together. Offsets in mm align the pads with the cylinder.
        target.z=0
        palm=rot @ (template['hand_fk'] @ (pb['f_middle.01.L'].bone.head_local-pb['hand_fk.L'].bone.head_local))
        palm.z=0
        axis=R(Z,-26) @ palm.cross(Z).normalized()
        tilt=R(axis,26)
        pivot=Z*33
        wrist=tilt @ (target-pivot)+pivot+target.normalized()+palm.normalized()*14
        return wrist,tilt @ rot

    split_grip('L',(1,.385),(251,1470,-302),False,3,152)
    arm('R',None,(-1,-1.69),(-118,1450,55),roll=92,grip=lower_grip)
    # 90 degrees gives the profile, plus 53 for the initial three-quarter view.
    pb['root'].matrix=R(Z,143).to_4x4() @ pb['root'].matrix
    update()

def inv_crucifix_r3(shoes=False):
    inv_crucifix_r2()
    # World XYZ in the viewer, then the lower leg correction about the knee.
    def place(s,x,y,z,kz,kx):
        foot,shin='foot_fk.'+s,'shin_fk.'+s
        f=rotation(foot)
        k=R(X,kx) @ R(-Y,kz)
        move_abs(shin,k @ rotation(shin))
        update()
        move_abs(foot,k @ R(X,x) @ R(Z,y) @ R(-Y,z) @ f)
        update()
    if shoes:
        place('L',10.44,13.99,2.125,-.368,1.411)
        place('R',-22.56,-15.2,2.82,-.591,2.132)
    else:
        place('L',18.34,50.78,15.31,-1.564,-.424)

def butterfly_r3():
    start((-276,1550,4),(0,0,1),(-.36,-1,0),(0,0,1),(-.38,-1,0),(14,10))
    move_abs('shoulder.L',rotation('chest') @ R(Z,-32) @ R(Y,-4))
    move_abs('shoulder.R',rotation('chest') @ R(Z,21) @ R(Y,28))
    update()
    leg('L',(372,143,-12),(-22,350,-89))
    long_leg('R',(-520,435,-180),(-260,225,-88))
    split_grip('L',(-.47,1),(-390,1320,260),False,4,-94)
    split_grip('R',(-.34,-1),(-320,910,-390),True,8,90)

def extended_butterfly():
    start((-455,1560,100),(0,-.22,1),(.19,-1,-.22),(0,-.22,1),(.22,-1,-.22),(14,10))
    move_abs('shoulder.L',rotation('chest') @ R(Z,-32) @ R(Y,-4))
    move_abs('shoulder.R',rotation('chest') @ R(Z,22) @ R(Y,43))
    update()
    long_leg('L',(511,573,-145.4),(310,230,-68))
    move_abs('foot_fk.L',R(-Y,-6) @ R(X,10) @ rotation('foot_fk.L'))
    update()
    long_leg('R',(-740,110,-190),(-340,125,-85))
    split_grip('L',(-.47,1),(-410,1281,67),False,4,-39)
    split_grip('R',(-.34,-1),(-126,1047,-372),True,8,35)

# Clavicle roll must not rotate the entire FK chain with it. Restore the
# upper-arm orientation before distributing twist along each segment.
def arm_balance(side, clavicle, arm, upper, elbow, lower):
    if clavicle:
        k='shoulder.'+side
        before=rotation('upper_arm_fk.'+side)
        move_abs(k,rotation(k) @ R(pb['DEF-'+k].bone.matrix_local.to_3x3() @ Y,clavicle))
        update()
        move_abs('upper_arm_fk.'+side,before)
        update()
    for name,degrees in zip(arm_tweaks(side),(arm,upper,elbow,lower)):
        if degrees:
            pb[name].matrix_basis=pb[name].matrix_basis @ R(Y,degrees).to_4x4()
    update()

# Gallery frame -> side -> additional local rotations in degrees:
# clavicle, proximal/distal upper arm, proximal/distal forearm.
adjustments={
    8: {'R':(-17,-8,0,0,0)},
    9: {'R':(0,9,6,-13,-6)},
    10:{'L':(0,43,0,0,0),'R':(0,-43,0,0,0)},
    11:{'L':(0,-33,0,-51,0)},
    12:{'L':(0,-23,0,0,0)},
    14:{'L':(-5,26,0,-39,0),'R':(0,-53,0,-13,0)},
    29:{'L':(9,-26,0,0,0)},
    34:{'L':(0,-20,0,0,0),'R':(0,0,0,3,-4)},
    36:{'L':(0,32,0,0,0),'R':(0,18,0,53,0)},
}

scene.frame_set(7)
record(7)
gallery = [
    ('Back Hook Spin',hook), ('Hello Boys (Wrist Sit)',wrist),
    ('Forearm Stand',forearm), ('Pole Sit',sit), ('Jasmine',jasmine),
    ('Cupid',cupid), ('Ayesha',ayesha),
    ('Chair Spin',chair), ('Front Hook Spin',front_hook), ('Fireman Spin',fireman),
    ('Crucifix',crucifix), ('Inverted Crucifix',inv_crucifix), ('Chopper',chopper_r4), ('Butterfly',butterfly),
    ('Chair Spin R2',chair_r2), ('Front Hook Spin R2',front_hook_r2), ('Fireman Spin R2',fireman_r2),
    ('Crucifix R2',crucifix_r2), ('Inverted Crucifix R2',inv_crucifix_r2), ('Inverted Crucifix R3',inv_crucifix_r3), ('Butterfly R2',butterfly_r2),
    ('Chair Spin R3',chair_r3), ('Front Hook Spin R3',front_hook_r3), ('Fireman Spin R3',fireman_r3),
    ('Inverted Crucifix R3 Heels',lambda: inv_crucifix_r3(True)), ('Butterfly R3',butterfly_r3),
    ('Front Hook Spin R4',front_hook_r4), ('Cupid Bare',lambda: cupid(True)),
    ('Fireman Spin Contact',fireman_contact), ('Crucifix Contact',crucifix_contact),
    ('Inverted Crucifix Contact',lambda: crucifix_contact(True)),
    ('Extended Butterfly',extended_butterfly),
]
scene.frame_end = 7 + len(gallery)
for i,(title,fn) in enumerate(gallery,8):
    print('POSE',title)
    fn()
    for s,angles in adjustments.get(i,{}).items(): arm_balance(s,*angles)
    record(i)
    scene.timeline_markers.new(title,frame=i)

# Correct the rest mesh's pronounced lumbar hollow locally, leaving the
# pelvis, chest, arm weights and the neutral gallery frames unchanged.
body.shape_key_add(name='Basis')
back=body.shape_key_add(name='Lumbar flexion',from_mix=False)
def smooth(t):
    t=min(1,max(0,t))
    return t*t*(3-2*t)
for vertex in back.data:
    x,y,z=vertex.co*1000
    weight=smooth((y+2)/29)*smooth((146-abs(x))/70)
    waist=smooth((z-884)/141)*smooth((1225-z)/174)
    vertex.co.y+=.041*weight*waist
def sample_shape(key,frame,strength=1):
    for i,value in [(frame-1,0),(frame,strength),(frame+1,0)]:
        key.value=value
        key.keyframe_insert('value',frame=i)
sample_shape(back,14,.63)
sample_shape(back,20)
sample_shape(back,29,.48)

# Small contact correctives in bind space. Preserve the ankle, wrist and
# elbow transforms while fitting the soft surface to the 44 mm cylinder.
def contact_shape(name,frame,bone,low,high,radius,reach,pad=6):
    scene.frame_set(frame)
    key=body.shape_key_add(name=name,from_mix=False)
    matrices={group.index:pb[group.name].matrix @ pb[group.name].bone.matrix_local.inverted()
              for group in body.vertex_groups if group.name.startswith('DEF-') and group.name in pb}
    for v in body.data.vertices:
        weights=sorted([(g.weight,g.group) for g in v.groups if g.group in matrices],reverse=True)[:4]
        if not weights or not body.vertex_groups[weights[0][1]].name.startswith(bone): continue
        skin=sum((matrices[i]*w for w,i in weights),Matrix.Identity(4)*0)*(1/sum(w for w,i in weights))
        p=(skin @ v.co)*1000
        n=V((p.x,p.y,0))
        if n.length>reach or not low<p.z<high: continue
        fade=smooth((reach-n.length)/(reach-radius-pad))*smooth((p.z-low)/16)*smooth((high-p.z)/16)
        delta=n.normalized()*((radius-n.length)*fade*.001)
        key.data[v.index].co+=skin.to_3x3().inverted() @ delta
    sample_shape(key,frame)

contact_shape('Calf contact',36,'DEF-shin',735,905,23.1,38)
contact_shape('Forearm contact',36,'DEF-forearm.L',1542,1715,23.92,40)
contact_shape('Plantar contact',35,'DEF-foot.L',408,530,23.05,48,15)
contact_shape('Ball contact',35,'DEF-toe.L',342,441,22.85,42,10)

# Round the compressed deltoids in Back Hook Spin.
def hook_shoulder():
    scene.frame_set(8)
    key=body.shape_key_add(name='Raised arm contour',from_mix=False)
    center=point('upper_arm.R')*.001
    left=point('upper_arm.L')*.001
    left_region={}
    matrices={group.index:pb[group.name].matrix @ pb[group.name].bone.matrix_local.inverted()
              for group in body.vertex_groups if group.name.startswith('DEF-') and group.name in pb}
    positions={}
    region={}
    for v in body.data.vertices:
        weights=sorted([(g.weight,g.group) for g in v.groups if g.group in matrices],reverse=True)[:4]
        if not weights: continue
        skin=sum((matrices[i]*w for w,i in weights),Matrix.Identity(4)*0)*(1/sum(w for w,i in weights))
        p=positions[v.index]=skin @ v.co
        # Ease the abrupt change of direction between clavicle and humerus
        # across the deltoid. Keep the elbow, head and torso out of the blend.
        bone=body.vertex_groups[weights[0][1]].name
        if bone.startswith(('DEF-shoulder.R','DEF-upper_arm.R','DEF-breast.R','DEF-spine.003')):
            d=(p-center).length
            if d<.162:
                region[v.index]=skin.to_3x3().inverted()
        elif bone.startswith(('DEF-shoulder.L','DEF-upper_arm.L','DEF-spine.004')):
            # Smooth the rear crease only, away from the pole contact.
            weight=smooth((.142-(p-left).length)/.075)*smooth((p.y-.032)/.043)
            if weight: left_region[v.index]=(skin.to_3x3().inverted(),weight)
    neighbors={i:[] for i in (*region,*left_region)}
    for edge in body.data.edges:
        a,b=edge.vertices
        if a in neighbors and b in positions: neighbors[a].append(b)
        if b in neighbors and a in positions: neighbors[b].append(a)
    original=positions.copy()
    # Blend the two open ends of the shoulder patch in curved coordinates.
    axis=(point('forearm.R')-point('upper_arm.R')).normalized()
    side=point('shoulder.R')*.001-center
    normal=axis.cross(side).normalized()
    side=normal.cross(axis)
    twist=math.pi
    uv={}
    for i in set(region) | {j for i in region for j in neighbors[i]}:
        d=positions[i]-center
        arm=d.dot(axis)>.115 and d.dot(side)<.080
        radial=d.dot(side)-.005 if arm else d.dot(axis)-.024
        angle=math.atan2(d.dot(normal)-.008,radial)
        if arm: angle-=twist
        if i in region:
            p=body.data.vertices[i].co
            angle=math.atan2(p.y-.01,(p.z-1.255)*.66-(p.x+.15)*.75)
        uv[i]=V((math.cos(angle),math.sin(angle),float(arm)))
    # Use the rest pose to seed the winding, then relax the angle separately
    # from distance along the arm to preserve volume across the half turn.
    for _ in range(220):
        relaxed={}
        for i in region:
            p=uv[i]
            angle=math.atan2(p.y,p.x)
            delta=sum(math.atan2(p.x*uv[j].y-p.y*uv[j].x,p.x*uv[j].x+p.y*uv[j].y) for j in neighbors[i])
            angle+=.75*delta/len(neighbors[i])
            t=sum(uv[j].z for j in neighbors[i])/len(neighbors[i])
            relaxed[i]=V((math.cos(angle),math.sin(angle),.25*p.z+.75*t))
        uv.update(relaxed)
    for i in region:
        x,y,t=uv[i]
        x,y=(x*math.cos(t*twist)-y*math.sin(t*twist),x*math.sin(t*twist)+y*math.cos(t*twist))
        u=1-t
        origin=center+axis*(.16*t-.042*u)+side*(.086*u**2.5+.002)+normal*(.005+.014*t*u)
        inward=(axis*u**3+side*(t+.18*u)).normalized()
        radius=.042+.09*u**3
        surface=origin+(inward*x+normal*y).normalized()*radius
        positions[i]=original[i].lerp(surface,smooth(t/.16)*smooth(u/.16))
    # Smooth the clavicle transition without narrowing the arm shaft.
    amounts={i:(.66*smooth((.5-p.z)/.2)+.055)*smooth(p.z/.042)
             for i,p in uv.items() if i in region}
    for _ in range(23):
        positions.update({i:positions[i].lerp(sum((positions[j] for j in neighbors[i]),V())/len(neighbors[i]),amounts[i])
                          for i in region})
    for i,inv in region.items():
        key.data[i].co+=inv @ (positions[i]-original[i])
    for _ in range(26):
        positions.update({i:positions[i].lerp(sum((positions[j] for j in js),V())/len(js),.55)
                          for i in left_region if (js:=neighbors[i])})
    for i,(inv,weight) in left_region.items():
        key.data[i].co+=inv @ ((positions[i]-original[i])*weight)
    sample_shape(key,8)

hook_shoulder()

# Relax the axillary fold in posed space. Return displacements to bind
# space so the body and fitted garments share the same shoulder contour.
def arm_contour(frame, shoulders='', elbows='', iterations=12, wrists='', elbow_iterations=0):
    scene.frame_set(frame)
    name='Butterfly shoulder' if frame==21 else f'Arm contour {frame}'
    key=body.data.shape_keys.key_blocks['Raised arm contour'] if frame==8 else body.shape_key_add(name=name,from_mix=False)
    cuffs=[pb['DEF-hand.'+s].bone.head_local for s in wrists]
    hinges=[]
    for s in elbows:
        joint=point('forearm.'+s)
        outside=((joint-point('upper_arm.'+s)).normalized()-(point('hand.'+s)-joint).normalized()).normalized()
        hinges.append((pb['DEF-forearm.'+s].bone.head_local,joint*.001,outside))
    matrices={group.index:pb[group.name].matrix @ pb[group.name].bone.matrix_local.inverted()
              for group in body.vertex_groups if group.name.startswith('DEF-') and group.name in pb}
    positions,region={},{}
    for v in body.data.vertices:
        weights=sorted([(g.weight,g.group) for g in v.groups if g.group in matrices],reverse=True)[:4]
        if not weights: continue
        skin=sum((matrices[i]*w for w,i in weights),Matrix.Identity(4)*0)*(1/sum(w for w,i in weights))
        p=positions[v.index]=skin @ v.co
        bone=body.vertex_groups[weights[0][1]].name
        side='L' if v.co.x>0 else 'R'
        fade=0
        if side in shoulders and bone.startswith(('DEF-shoulder','DEF-upper_arm','DEF-breast','DEF-spine.003','DEF-spine.004')):
            center=V((.155 if side=='L' else -.155,0,1.267))
            fade=smooth((.158-(v.co-center).length)/.064)*smooth((abs(v.co.x)-(.014 if frame==14 else .044))/.043)
        if bone.startswith(('DEF-upper_arm','DEF-forearm')):
            for hinge,joint,outside in hinges:
                crease=smooth((.004-(p-joint).dot(outside))/.026)
                fade=max(fade,crease*smooth((.082-(v.co-hinge).length)/.042))
        if bone.startswith(('DEF-forearm','DEF-hand','DEF-palm')):
            for cuff in cuffs:
                fade=max(fade,smooth((.063-(v.co-cuff).length)/.028)*.85)
        # Keep the contact band and all weight-bearing surfaces fixed.
        fade*=smooth((math.hypot(p.x,p.y)-.032)/.029)
        if frame==39 and side=='L' and bone.startswith('DEF-breast'):
            fade=max(fade,smooth((.145-(v.co-web((.080,1.19,.140))).length)/.095))
        if fade: region[v.index]=(skin.to_3x3().inverted(),fade)
    neighbors={i:[] for i in region}
    for edge in body.data.edges:
        a,b=edge.vertices
        if a in neighbors: neighbors[a].append(b)
        if b in neighbors: neighbors[b].append(a)
    original=positions.copy()
    # Separate the inner upper arm from the chest before fairing the crease.
    outward=rotation('chest') @ X
    offsets={21:(.030,0),29:(0,-.013),34:(0,-.036),36:(.027,0),39:(.036,0)}
    for i in region:
        v=body.data.vertices[i]
        side='L' if v.co.x>0 else 'R'
        amount=offsets.get(frame,(0,0))[side=='R']
        if not amount: continue
        arm=sum(g.weight for g in v.groups if body.vertex_groups[g.group].name.startswith('DEF-upper_arm.'+side))
        shift=outward*amount
        # Share compression with the chest. Fade before the neckline
        # and elbow so the shaft stays centred and the straps keep their width.
        chest_share=(.51 if frame==39 else .70)*smooth((1.345-v.co.z)/(.078 if frame==34 else .061))
        positions[i]=positions[i]+shift*((arm-chest_share)*region[i][1]*smooth((v.co.z-1.11)/.06))
    # Deep elbow folds may need more passes than the deltoid.
    for step in range(max(iterations,elbow_iterations)):
        positions.update({i:positions[i].lerp(sum((positions[j] for j in js),V())/len(js),.55*region[i][1])
                          for i,js in neighbors.items() if js and (step<iterations or body.data.vertices[i].co.z<1.15)})
    for i,(inv,_) in region.items():
        if frame==36:
            # Open the inner crease as the left elbow folds across the chest.
            # Taper the shear to zero well before the forearm contact band.
            d=body.data.vertices[i].co-V((.148,-.020,1.237))
            weight=max(0,1-d.length_squared/.095**2)**2
            positions[i]+=V((.10*d.x+.30*d.y,-.10*d.y,-.15*d.y))*weight
        key.data[i].co+=inv @ (positions[i]-original[i])
    sample_shape(key,frame)

arm_contour(21,'L')
arm_contour(10,'LR','LR')
arm_contour(11,elbows='L',iterations=6)
arm_contour(14,'LR')
arm_contour(29,'LR','R')
arm_contour(9,elbows='R',iterations=6)
arm_contour(12,'R')
arm_contour(8,elbows='L')
arm_contour(34,'LR',wrists='L')
arm_contour(36,'LR','L',iterations=12,elbow_iterations=17)
arm_contour(39,'LR',iterations=16,wrists='L')

# Matrix assignment can leave unkeyed scale on the controls of the last sample.
for k in controls: pb[k].scale=(1,1,1)
scene.frame_set(7)
output = Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else src.parent
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
body.select_set(True)
for obj in scene.objects:
    if obj.name.startswith(body.name+'.eye.'): obj.select_set(True)
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
bpy.ops.wm.save_as_mainfile(filepath=str(output / ('blender/RealisticFemale.blend' if output == src.parent else 'RealisticFemale.blend')),compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(output/'RealisticFemale.glb'), export_format='GLB', use_selection=True,
    export_def_bones=True, export_animations=True, export_animation_mode='SCENE',
    export_frame_range=True, export_force_sampling=True, export_rest_position_armature=True,
    export_optimize_animation_size=False, export_influence_nb=4, export_materials='EXPORT')
