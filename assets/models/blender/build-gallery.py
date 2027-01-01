"""Blender 5.1. Extend the three source frames of RigifyBase.blend for the gallery."""
import bpy, math, sys
from pathlib import Path
from mathutils import Matrix

src = Path(__file__).resolve().parent
if Path(bpy.data.filepath).resolve() != src / 'RigifyBase.blend':
    raise ValueError(f"Load {src / 'RigifyBase.blend'}")
sys.dont_write_bytecode = True
sys.path.insert(0,str(src))
from rig_controls import centre, rig, body, scene, pb, V, X, Y, Z, I, R, align, torso, limb, fk, update, move_abs, rotation, hinge_frames, export_character, shoulder_rotation

# Coordinates in viewer millimetres. Convert to Blender at the rig boundary.
def web(p): return V((p[0],-p[2],p[1]))
def point(k): return pb['DEF-'+k].head * 1000
def xyz(p): return tuple(round(v,1) for v in (p.x,p.z,-p.y))

digits = [f'{d}.0{i}' for d in ('thumb','f_index','f_middle','f_ring','f_pinky') for i in range(1,4)]
lumbar=['tweak_spine.001','tweak_spine.002','tweak_spine.003']
controls=lumbar+['root','hips','chest','neck','head','spine_fk.003']
for s in ('L','R'):
    controls += [k+'.'+s for k in ['shoulder','upper_arm_fk','forearm_fk','hand_fk','thigh_fk','shin_fk','foot_fk',*digits]]
def arm_tweaks(side):
    return [f'{bone}_tweak.{side}{suffix}' for bone in ('upper_arm','forearm') for suffix in ('','.001')]
controls+=arm_tweaks('L')+arm_tweaks('R')+['thigh_tweak.L','thigh_tweak.R']
scene.frame_set(2)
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

def leg(s,a,b,roll=0):
    limb(s,False,web(a),web(b),roll)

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


def martini():
    start((7.2897,1010,-110.6),(.94,0.5354,-0.0756),(-.23,0.17,-1.04),(.90,0.1112,1.1461),(-0.4033,1,-0.1815),(9,9),-29)
    leg('L',(-230,350,69.8),(122,-136.2056,252),roll=3)
    axis=V((-271.59,604,579))
    lateral=V((.94,0.5354,-0.0756))
    long_leg('R',axis,R(axis,5) @ axis.cross(lateral))
    for side in 'LR':
        k='foot_fk.'+side
        move_abs(k,rotation(k) @ R(X,21))
    update()
    move_abs('foot_fk.L',rotation('foot_fk.L') @ R(Y,-8))
    update()
    limb('L',True,web((8.86,63.15,240)),web((-185.6639,-116,112.8)),2)
    # Reach back and up in the chest frame. Keep a small elbow bend
    # to define the plane, with the palm open toward the ceiling.
    chest=rotation('chest')
    reach=chest @ V((-.90,.41,.42))
    forearm=R(reach,20) @ (chest @ V((-.93,.35,.47)))
    limb('R',True,reach,forearm,85)
    # Face the unmirrored view with the hooked ankle left of the pole.
    pb['root'].matrix=R(Z,-17).to_4x4() @ pb['root'].matrix
    update()
    # Match the thigh roll to the knee plane in the flexed pose.
    for side in 'LR':
        shaft=(point('shin.'+side)-point('thigh.'+side)).normalized()
        a=rotation('DEF-thigh.'+side) @ X
        b=rotation('thigh_fk.'+side) @ X
        twist=math.degrees(math.atan2(shaft.dot(a.cross(b)),a.dot(b)))
        pb['thigh_tweak.'+side].matrix_basis=R(Y,twist*.85).to_4x4()
    update()
    # Close the fingers around the upper shin. Wrist angles use the
    # viewer frame after the root turn.
    forearm_axis=(point('hand.L')-point('forearm.L')).normalized()
    hand=rotation('hand_fk.L')
    move_abs('hand_fk.L',R(X,-8.32) @ R(Y,17.12) @ R(Z,-31.8) @ R(forearm_axis,-22) @ hand)
    for finger,base,middle,spread in [
        ('f_index',10.5,32.82,3),
        ('f_middle',15.4,37.21,4),
        ('f_ring',13.5,19,-5),
        ('f_pinky',-2.7,10,0),
    ]:
        for i,angle in enumerate((base,middle,16),1):
            pb[f'{finger}.0{i}.L'].matrix_basis=((R(Z,spread) if i==1 else I) @ R(X,angle)).to_4x4()
    pb['thumb.01.L'].matrix_basis=(R(Z,3) @ R(X,25.32)).to_4x4()
    pb['thumb.02.L'].matrix_basis=R(X,-5).to_4x4()
    update()

def inverted_pencil():
    start((355,1618,0),(0,0,-1),(0,-1,0),(19,-42,-312),(-.105,-1,0),(46,11))
    for side,sign in [('L',-1),('R',1)]:
        long_leg(side,(0,781,-35*sign),(-200,400,-110*sign))
    move_abs('shoulder.L',rotation('chest') @ R(Z,4) @ R(Y,-44))
    update()
    split_grip('L',(.809,-.588),(115,910,60),True,3.8)
    split_grip('R',(.848,.530),(182,1360,315),False,32,-35)
    pb['root'].matrix=R(Z,49).to_4x4() @ pb['root'].matrix
    update()

def fireman():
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

lateral_reaches={}

def free_arm(side,upper,lower):
    # Raise the clavicle with the arm in chest space. Only use this for
    # free reaches. For a fixed grip solve the clavicle before the wrist.
    chest=rotation('chest')
    if abs((chest @ X).dot(upper.normalized()))>.92:
        lateral_reaches.setdefault(gallery_frame,set()).add(side)
    move_abs('shoulder.'+side,chest @ shoulder_rotation(side,chest.inverted() @ upper))
    update()
    limb(side,True,upper,lower)

def cross_arms():
    for s,sign in [('L',1),('R',-1)]:
        free_arm(s,web((sign*250,0,12)),web((sign*238,-3,19)))

def crucifix(invert=False):
    start((-8,1250,-119),(1,0,.08),(0,1,-.41),(1,0,0),(0,1,-.35))
    upright_leg('L',77,29,52,-23)
    upright_leg('R',-69,54,-58,47)
    cross_arms()
    if invert:
        pb['root'].matrix=Matrix.Translation(Z*2.85) @ R(X,180).to_4x4() @ pb['root'].matrix
        update()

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

def upright_leg(s, kx,kz,fx,fz):
    p=point('thigh.'+s)
    a,b=[pb[k+'_fk.'+s].bone.length*1000 for k in ('thigh','shin')]
    h=xyz(p)
    u=V((kx-h[0],0,kz-h[2]))
    v=V((fx-kx,0,fz-kz))
    u.y=-math.sqrt(a*a-u.length_squared)
    v.y=-math.sqrt(b*b-v.length_squared)
    limb(s,False,web(u),web(v))

def chair():
    start((-369,1000,-137),(.85,-.13,-.53),(.01,1,-.19),(.8,-.13,-.59),(.15,1,.10),(29,0))
    round_back((11,18,8))
    leg('L',(215,-23,335),(5,-375,-10))
    leg('R',(185,-32,355),(-5,-375,-12))
    move_abs('shoulder.R',rotation('chest') @ R(Z,48) @ R(Y,9))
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
    arm('L',None,(-2,-78),(80,1690,-211),roll=-37,grip=chair_grip,elbow_angle=10)
    arm('R',1290,(-51,66),(-303,1275,178),roll=55)

def front_hook():
    # Wrap the inside knee around the pole. Both shins share a horizontal plane.
    start((-264.92631,1160,-76.64222),(0.52061,0,0.85379),(0,1,-.05),(1,-.1,.20),(.20,1,-.20),(27,1))
    # Reorient the rig base, retaining pelvis and chest in world space.
    hip,chest=rotation('hips'),rotation('chest')
    move_abs('root',R(Y,19) @ R(X,-13) @ rotation('root'))
    update()
    move_abs('hips',hip)
    move_abs('chest',chest)
    update()
    move_abs('neck',chest)
    move_abs('head',chest)
    update()
    pb['root'].location+=web((-264.92631,1160,-76.64222))*.001-centre()
    update()
    leg('L',(285.34951,-261.67,107.98216),(51,0,-376.50941))
    horiz_leg('R',(-130,-535),xyz(point('shin.L'))[1],(-690.76517,-187.99861))
    # Tilt the upper grip about the middle knuckle, preserving the thumb-up wrap.
    def high_grip(target,rot):
        target.z=0
        palm=rot @ (template['hand_fk'] @ (pb['f_middle.01.L'].bone.head_local-pb['hand_fk.L'].bone.head_local))
        palm.z=0
        tilt=R(R(Z,-23) @ palm.cross(Z).normalized(),10)
        pivot=Z*33
        wrist=tilt @ (target-pivot)+pivot+target.normalized()+palm.normalized()*4
        return wrist,tilt @ rot
    # Protract the right shoulder and share the grip rotation with the forearm.
    move_abs('shoulder.R',rotation('chest') @ R(Z,47) @ R(Y,13))
    update()
    move_abs('shoulder.L',rotation('chest') @ R(Z,-10) @ R(Y,-39))
    update()
    arm('L',None,(.06,-1),(49,1668,-81),roll=-80,grip=high_grip,elbow_angle=2.4)
    arm('R',1610,(-1,.74),(-355,1555,220),roll=54)
    for side,roll,turn in [('L',20,9),('R',-33,-12)]:
        shin='shin_fk.'+side
        foot='foot_fk.'+side
        axis=(point('foot.'+side)-point('shin.'+side)).normalized()
        move_abs(shin,R(axis,roll) @ rotation(shin))
        update()
        move_abs(foot,R(Z,turn) @ rotation(foot) @ R(X,5))
        update()

def chopper():
    # Local +Z points toward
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
def outside_leg_hang():
    origin=(55.01977,1789,-122.81179)
    start(origin,(-85,58.77467,-18.91124),(13.99086,-90,2.63994),
          (2.61694,0,-100),(26.12722,-100,8.59539))
    # Set the rib cage independently of the steep pelvic axis.
    hip,chest=rotation('hips'),rotation('chest')
    move_abs('root',R(Y,36) @ R(X,-29) @ R(Z,24.27199) @ R(X,-40.51126) @ R(Y,15.87823) @ rotation('root'))
    update()
    # Turn pelvis and hooked leg together so the knee hinge stays aligned.
    turn=R(Z,-14)
    hip=turn @ hip
    move_abs('hips',hip)
    # Keep the sternum nearly upright and direct the gaze with the neck.
    chest=R(Z,-3) @ chest @ R(X,9.791)
    move_abs('chest',chest)
    update()
    pb['root'].location+=web(origin)*.001-centre()
    pb['spine_fk.003'].matrix_basis=R(X,3.8).to_4x4()
    update()
    for name,(dx,dz) in zip(lumbar,[(18,-26),(6,-21),(-19,-31)]):
        mat=pb[name].matrix.copy()
        mat.translation+=web((dx,0,dz))*.001
        pb[name].matrix=mat
    pb[lumbar[0]].matrix_basis=pb[lumbar[0]].matrix_basis @ R(Y,10).to_4x4()
    pb[lumbar[2]].matrix_basis=pb[lumbar[2]].matrix_basis @ R(Y,-18).to_4x4()
    update()
    limb('L',False,turn @ web((-96.66393,400,347.21268)),turn @ web((200,-27,-22.31336)))
    shaft=web((1,.045,-.18)).normalized()
    lateral=(-hip.col[2]).rotation_difference(shaft) @ hip.col[0]
    limb('R',False,shaft,R(R(shaft,-18) @ lateral,.7) @ shaft)
    for side,angle in [('L',22),('R',25)]:
        key='foot_fk.'+side
        move_abs(key,rotation(key) @ R(X,angle))
    update()
    for side,yaw,lift in [('L',18.76329,8.39625),('R',-28.3,-7)]:
        move_abs('shoulder.'+side,chest @ R(Z,yaw) @ R(Y,lift))
    update()
    move_abs('neck',chest @ R(X,-9*.45))
    move_abs('head',chest @ R(X,-9))
    update()

    # Aim the palm at the free knee and keep a small bend to define elbow roll.
    def reach(side,direction,swivel):
        def bone(key): return pb[key+'.'+side].bone
        def axis(key): return (bone(key).tail_local-bone(key).head_local).normalized()
        vec=web(direction).normalized()
        target=point('shin.R')-point('upper_arm.'+side)-vec*495
        wrist=bone('hand_fk').head_local
        palm=(bone('f_index.01').head_local-wrist).cross(bone('f_pinky.01').head_local-wrist)
        if side=='L': palm.negate()
        lower=align(axis('forearm_fk'),palm,vec,target)
        bend_axis=vec.cross(R(vec,swivel) @ lower @ axis('upper_arm_fk'))
        limb(side,True,R(bend_axis,1.2) @ vec,vec,-swivel,lower)
    reach('R',(100,18.48411,42),-34)
    reach('L',(100,35.48411,-51),38)
    # Mirror the spread at the knuckles, preserving the palms and wrists.
    for side,sign in [('L',1),('R',-1)]:
        for finger,spread in [('index',-13),('middle',-1),('ring',7),('pinky',26)]:
            pb[f'f_{finger}.01.{side}'].matrix_basis=R(Z,sign*spread).to_4x4()
    update()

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
    4: {'R':(-17,-8,0,0,0)},
    5: {'R':(0,9,6,-13,-6)},
    6:{'L':(0,43,0,0,0),'R':(0,-43,0,0,0)},
    7:{'L':(0,-33,0,-51,0)},
    8:{'L':(0,-23,0,0,0)},
    10:{'L':(-5,26,0,-39,0),'R':(0,-53,0,-13,0)},
    13:{'L':(9,-26,0,0,0)},
    14:{'L':(0,-15,0,49,-6),'R':(0,-49,0,0,16)},
    16:{'L':(0,32,0,0,0),'R':(0,18,0,53,0)},
    21:{'L':(0,30,0,34,18),'R':(0,0,-9,-49,-16)},
    20:{'L':(-5,52,3,-44,0),'R':(0,-58,0,-13,0)},
}

scene.frame_set(3)
record(3)
gallery = [
    ('Back Hook Spin',hook), ('Hello Boys (Wrist Sit)',wrist),
    ('Forearm Stand',forearm), ('Pole Sit',sit), ('Jasmine',jasmine),
    ('Cupid Heels',cupid), ('Ayesha',ayesha),
    ('Chopper',chopper), ('Butterfly',butterfly), ('Chair Spin',chair),
    ('Front Hook Spin',front_hook), ('Cupid Bare',lambda: cupid(True)),
    ('Fireman Spin',fireman), ('Crucifix',crucifix),
    ('Inverted Crucifix',lambda: crucifix(True)),
    ('Extended Butterfly',extended_butterfly), ('Inverted Pencil',inverted_pencil),
    ('Martini',martini),
    ('Outside Leg Hang',outside_leg_hang),
]
scene.frame_end = 3 + len(gallery)
for i,(title,fn) in enumerate(gallery,4):
    gallery_frame=i
    fn()
    for s,angles in adjustments.get(i,{}).items(): arm_balance(s,*angles)
    record(i)
    scene.timeline_markers.new(title,frame=i)

def publish(shared):
    import subprocess, tempfile
    project=src.parents[2]
    destination=src.parent/'RealisticFemale.glb'
    with tempfile.TemporaryDirectory(dir=src.parent) as temp:
        candidate=Path(temp)/destination.name
        export_character(candidate)
        command=['node',str(project/'tools/anatomy.mjs'),'--shared' if shared else '--stage',str(candidate)]
        if not shared and destination.exists(): command.append(str(destination))
        subprocess.run(command,check=True,cwd=project)
        candidate.replace(destination)
    if '--save-blend' in sys.argv:
        bpy.ops.wm.save_as_mainfile(filepath=str(src/'RealisticFemale.blend'),compress=True)

if '--rig-audit' in sys.argv or '--shared-rig' in sys.argv:
    out=src.parents[2]/'.scratch'/'motions'
    out.mkdir(parents=True,exist_ok=True)
    from rig_supports import add_supports
    for k in controls: pb[k].scale=(1,1,1)
    rig['hingeFrames']=hinge_frames()
    if '--rig-audit' in sys.argv: export_character(out/'gallery.glb')
    add_supports()
    if '--rig-audit' in sys.argv:
        export_character(out/'supported.glb')
    else:
        publish(shared=True)
    sys.exit(0)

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
def bind_deltoids(frame,sides):
    # glTF uses fixed weights. Bake just the change of skinning matrix
    # for lateral reaches. Do not edit the shared weights of other poses.
    scene.frame_set(frame)
    key=body.shape_key_add(name=f'Arm contour {frame}',from_mix=False)
    matrices={g.index:pb[g.name].matrix @ pb[g.name].bone.matrix_local.inverted()
              for g in body.vertex_groups if g.name.startswith('DEF-') and g.name in pb}
    # Spread the change of influence across the outer deltoid, conserving
    # the combined clavicle/humerus weight and leaving other groups alone.
    for side in sorted(sides):
        sign=1 if side=='L' else -1
        shoulder,arm=[body.vertex_groups['DEF-'+k+'.'+side] for k in ('shoulder','upper_arm')]
        for v in body.data.vertices:
            x,y,z=v.co
            x*=sign
            if not (.115<x<.26 and 1.21<z<1.38): continue
            weights={g.group:g.weight for g in v.groups}
            a,b=weights.get(shoulder.index,0),weights.get(arm.index,0)
            if a+b<.65: continue
            fade=smooth((x-.125)/.045)*smooth((z-1.23)/.055)*smooth((.083-abs(y))/.042)
            t=smooth(.5+((x-.195)*.72-(z-1.338)*.69)/.165)
            w=b+fade*((a+b)*t-b)
            if not fade: continue
            influences=sorted(((weight,i) for i,weight in weights.items() if i in matrices),reverse=True)[:4]
            skin=sum((matrices[i]*weight for weight,i in influences),Matrix.Identity(4)*0)
            skin*=1/sum(weight for weight,i in influences)
            delta=(matrices[arm.index] @ v.co - matrices[shoulder.index] @ v.co)*(w-b)
            key.data[v.index].co+=skin.to_3x3().inverted() @ delta
    sample_shape(key,frame)

for frame,sides in lateral_reaches.items():
    bind_deltoids(frame,sides)

# Adjacent poses share one shape key. Key each sample only once.
for frame,value in [(9,0),(10,.63),(11,1),(12,0),(13,.48),(14,0)]:
    back.value=value
    back.keyframe_insert('value',frame=frame)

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

# Preserve the grip frame while rounding the finger pads at the pole.
contact_shape('Pencil grip',20,('DEF-f_','DEF-palm','DEF-thumb','DEF-hand'),480,1680,20.8,23.5,.2)
contact_shape('Calf contact',16,'DEF-shin',735,905,23.1,38)
contact_shape('Forearm contact',16,'DEF-forearm.L',1542,1715,23.92,40)
contact_shape('Plantar contact',15,'DEF-foot.L',408,530,23.05,48,15)
contact_shape('Ball contact',15,'DEF-toe.L',342,441,22.85,42,10)

# Round the compressed deltoids in Back Hook Spin.
def hook_shoulder():
    scene.frame_set(4)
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
    sample_shape(key,4)

hook_shoulder()

# Relax the axillary fold in posed space. Return displacements to bind
# space so the body and fitted garments share the same shoulder contour.
def relax_binding(key,matrices):
    # Reconstruct local rest edges in the blended bone frame near folds.
    # Keep unaffected vertices anchored and do not use the pole as a target.
    import numpy as np
    rest=np.array([v.co[:] for v in body.data.vertices])
    body.data.calc_loop_triangles()
    tri=np.array([t.vertices[:] for t in body.data.loop_triangles])
    edges=np.unique(np.sort(np.vstack([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]),axis=1),axis=0)
    x,y,z=rest.T
    zone=((z>.14)&(z<.82)&(abs(x)<.20))|((z>.7)&(z<.99)&(abs(x)<.21))|((z>1.04)&(z<1.44)&(abs(x)<.27))|((z>.98)&(z<1.14)&(x<-.175))
    edges=edges[zone[edges].any(axis=1)]
    ids,links=np.unique(edges.ravel(),return_inverse=True)
    i,j=links.reshape(-1,2).T
    weights=[]
    for n in ids:
        v=body.data.vertices[int(n)]
        groups=sorted([(g.weight,g.group) for g in v.groups if g.group in matrices],reverse=True)[:4]
        weights.append(sum(np.array(matrices[g])*w for w,g in groups)/sum(w for w,g in groups))
    skin=np.array(weights)
    m=skin[:,:3,:3]
    p=np.array([key.data[int(n)].co[:] for n in ids])
    start=np.einsum('ijk,ik->ij',m,p)+skin[:,:3,3]
    d=rest[ids[i]]-rest[ids[j]]
    length=np.linalg.norm(d,axis=1)
    u,_,v=np.linalg.svd(m)
    rotation=u@v
    target=np.einsum('ijk,ik->ij',(rotation[i]+rotation[j])*.5,d)
    ratio=np.linalg.norm(start[i]-start[j],axis=1)/length
    bad=(ratio<.58)|(ratio>1.85)|(np.sum((start[i]-start[j])*target,axis=1)<0)
    fade=np.zeros(len(ids))
    fade[i[bad]]=fade[j[bad]]=1
    for _ in range(4):
        spread=np.maximum(fade[i],fade[j])*.87
        np.maximum.at(fade,i,spread)
        np.maximum.at(fade,j,spread)
    # Only relax the folds here. Keep the shafts for the continuous blend below.
    fade[~zone[ids]|((z[ids]>=.56)&(z[ids]<=.70))|(z[ids]<=.34)]=0
    fade[(z[ids]<.56)&(x[ids]>0)]*=.45
    fade[(z[ids]>1.03)&(x[ids]<0)]*=.18
    fade[(z[ids]>.70)&(z[ids]<1)&(y[ids]>.04)]*=.19
    fade[(z[ids]>1.28)&(z[ids]<1.36)&(y[ids]<-.015)&(abs(x[ids])<.145)]=0
    w=1/length**1.5
    degree=np.bincount(links,weights=np.repeat(w,2))
    def restore(current):
        # Estimate the missing support along both rigid links of the hinge.
        change=np.zeros_like(current)
        for side,arm in [('L',False),('R',False),('R',True),('L',True)]:
            names=('upper_arm','forearm','hand') if arm else ('thigh','shin','foot')
            a,b,c=[np.array(point(k+'.'+side))*.001 for k in names]
            u,v=a-b,c-b
            u/=np.linalg.norm(u)
            v/=np.linalg.norm(v)
            r=current-b
            du,dv=r@u,r@v
            # Smooth maximum avoids a discontinuity across the bisector.
            alpha=np.clip(.5+(du-dv)/.085,0,1)
            radial=r-np.maximum(du,0)[:,None]*alpha[:,None]*u-np.maximum(dv,0)[:,None]*(1-alpha[:,None])*v
            dist=np.maximum(1e-8,np.linalg.norm(radial,axis=1))
            if not arm:
                area=((x[ids]<0) if side=='R' else (x[ids]>0))&(z[ids]<.56)
                radius=.05
            elif side=='R':
                area=(x[ids]<-.18)&(z[ids]<1.22)&(z[ids]>.98)
                radius=.035
            else:
                area=(x[ids]>.125)&(z[ids]>1.09)&(z[ids]<1.38)
                radius=.039
            taper=np.clip((.115-np.maximum(du,dv))/.05,0,1)
            if arm and side=='L': taper=np.clip((du-.092)/.07,0,1)*np.clip((.25-du)/.06,0,1)
            amount=area*taper*np.clip(radius-dist,0,.022)*np.clip((dist-.009)/.012,0,1)
            if not arm or side=='R':
                amount*=np.clip((.04-np.minimum(du,dv))/.034,0,1)
                outside=-(u+v)/np.linalg.norm(u+v)
                # The hinge must stay behind the outer surface as it bends.
                across=np.linalg.norm(r-np.outer(r@outside,outside),axis=1)
                blend=np.clip(1-(across/(.069 if arm else .089))**2,0,1)
                gap=np.clip((.032 if arm else .044)-r@outside,0,.045)
                front=np.clip(1+(r@outside)/.035,0,1)
                change+=np.outer(blend*gap*area*front*(.45 if arm else .78),outside)
            if arm:
                # Taper from deltoid into shaft. Avoid the axillary crease.
                reach=np.linalg.norm(a-b)-du
                dome=np.clip((.175-reach)/.14,0,1)*np.clip((reach+.015)/.052,0,1)
                surface=np.clip((abs(x[ids])-.153)/.038,0,1)*np.clip((z[ids]-1.12)/.05,0,1)
                shoulder=np.clip(.053-dist,0,.026)*surface*dome*(.45 if side=='L' else 1)
                amount=np.maximum(amount,shoulder*(x[ids]>0 if side=='L' else x[ids]<0))
            change+=radial*(amount/dist)[:,None]
        for _ in range(9):
            edge=(change[j]-change[i])*w[:,None]
            step=np.zeros_like(change)
            np.add.at(step,i,edge)
            np.add.at(step,j,-edge)
            change+=.42*step/degree[:,None]
        # Leave loaded surface points in place at the knee hook.
        contact=(z[ids]<.56)&(x[ids]>0)
        change[contact]*=np.clip((np.linalg.norm(current[contact,:2],axis=1)-.047)/.05,0,1)[:,None]
        return change*zone[ids,None]*1.24
    current=start.copy()
    for step_index in range(36):
        if step_index==22: current+=restore(current)
        edges_now=current[i]-current[j]
        size=np.maximum(np.linalg.norm(edges_now,axis=1),1.e-9)
        ratio=size/length
        strain=np.clip(ratio,.47,1.9)/ratio-1
        correction=edges_now*((strain-(.36 if step_index<24 else 0))*w)[:,None]
        step=np.zeros_like(current)
        np.add.at(step,i,correction)
        np.add.at(step,j,-correction)
        current+=.78*step*(fade/degree)[:,None]
    # Curvature fairing. Keep joint contact patches and garment anchors fixed.
    def ramp(v):
        t=np.clip(v,0,1)
        return t*t*(3-2*t)
    xx,yy,zz=rest[ids].T
    # Blend back to the original binding continuously along the shafts.
    leg_weight=ramp((zz-.23)/.092)*ramp((.77-zz)/.07)
    movable=ramp((np.linalg.norm(current[:,:2],axis=1)-.047)/.065)
    def lap(pos):
        edge=(pos[j]-pos[i])*w[:,None]
        step=np.zeros_like(pos)
        np.add.at(step,i,edge)
        np.add.at(step,j,-edge)
        return step/degree[:,None]
    delta=current-start
    smooth=delta.copy()
    for _ in range(13):
        smooth+=.52*lap(smooth)
    weight=leg_weight*movable*ramp((abs(zz-.45)-.035)/.075)
    current+=(smooth-delta)*weight[:,None]
    shoulder=ramp((abs(xx)-.126)/.055)*ramp((zz-1.08)/.07)*ramp((1.41-zz)/.07)
    for _ in range(18):
        current-=.35*lap(lap(current))*(movable*(leg_weight*.9+shoulder)*zone[ids])[:,None]
    # Support the deltoid at the joint centre and along the shoulder blade.
    chest=(pb['chest'].matrix @ pb['chest'].bone.matrix_local.inverted()).to_3x3()
    up=np.array(chest @ Z)
    for side in ('L','R'):
        joint=np.array(point('upper_arm.'+side))*.001
        clav=joint-np.array(pb['DEF-shoulder.'+side].head)
        upper=np.array(point('forearm.'+side))*.001-joint
        axis=clav/np.linalg.norm(clav)-upper/np.linalg.norm(upper)
        axis/=np.linalg.norm(axis)
        r=current-joint
        h=r@axis
        width=np.linalg.norm(r-np.outer(h,axis),axis=1)
        dome=np.exp(-(width/.088)**2)*ramp((h+.048)/.05)
        dome*=ramp((zz-1.11)/.11)*ramp((abs(xx)-.055)/.06)
        current+=np.outer(dome*(.030 if side=='L' else .020),axis)
        # Fill the transition from the shoulder blade to the lifted arm.
        toward=clav/np.linalg.norm(clav)
        along=r@toward
        height=r@up
        cap=np.exp(-((along+.032)/.088)**2)*np.exp(-((r@np.cross(up,toward))/.072)**2)
        cap*=ramp((height+.016)/.05)*ramp((zz-1.18)/.06)*ramp((abs(xx)-.061)/.076)*(1-.55*ramp((-yy-.016)/.04))
        current+=np.outer(cap*(.014 if scene.frame_current==13 else .020),up)
    # Blend the posterior armpit into the back.
    crease=np.linalg.norm((rest[ids]-np.array([-.138,-.022,1.213]))/[.076,.125,.082],axis=1)
    for _ in range(24):
        current+=.48*lap(current)*(ramp(1.35-crease))[:,None]
    for _ in range(16):
        edge=current[i]-current[j]
        ratio=np.maximum(np.linalg.norm(edge,axis=1)/length,1e-8)
        fix=edge*((np.clip(ratio,.44,2)/ratio-1)*w)[:,None]
        step=np.zeros_like(current)
        np.add.at(step,i,fix)
        np.add.at(step,j,-fix)
        current+=.74*step*(zone[ids]*movable/degree)[:,None]
    # Retain the local rest-edge directions through the armpit.
    for _ in range(25):
        edge=(current[j]-current[i]+target*.61)*w[:,None]
        step=np.zeros_like(current)
        np.add.at(step,i,edge)
        np.add.at(step,j,-edge)
        current+=.45*step*(ramp(1.05-crease)/degree)[:,None]
    # Spread the compressed attachment along the chest's forward axis.
    front=np.array(chest @ (-Y))
    current+=np.outer(np.clip(-yy-.03,-.038,.038)*ramp(1.33-crease)*.49,front)
    delta=np.einsum('ijk,ik->ij',np.linalg.inv(m),current-start)
    for n,offset in zip(ids,delta):
        if offset.any(): key.data[int(n)].co+=V(offset)


def arm_contour(frame, shoulders='', elbows='', iterations=12, wrists='', elbow_iterations=0):
    scene.frame_set(frame)
    name='Butterfly shoulder' if frame==12 else f'Arm contour {frame}'
    key=body.data.shape_keys.key_blocks['Raised arm contour'] if frame==4 else body.shape_key_add(name=name,from_mix=False)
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
            fade=smooth((.158-(v.co-center).length)/.064)*smooth((abs(v.co.x)-(.014 if frame==10 else .044))/.043)
        if bone.startswith(('DEF-upper_arm','DEF-forearm')):
            for hinge,joint,outside in hinges:
                crease=smooth((.004-(p-joint).dot(outside))/.026)
                fade=max(fade,crease*smooth((.082-(v.co-hinge).length)/.042))
        if bone.startswith(('DEF-forearm','DEF-hand','DEF-palm')):
            for cuff in cuffs:
                fade=max(fade,smooth((.063-(v.co-cuff).length)/.028)*.85)
        if frame in (21,22) and bone=='DEF-spine.006' and v.co.y<-.06:
            # The neck influences even the inner eyelids and lips. Keep them
            # rigid in skull space during the turn, tapering at the jaw.
            head=pb['DEF-spine.006']
            target=head.matrix @ head.bone.matrix_local.inverted() @ v.co
            weight=smooth((-v.co.y-.06)/.035)*smooth((v.co.z-1.42)/.036)
            key.data[v.index].co+=skin.to_3x3().inverted() @ ((target-p)*weight)
        # Keep the contact band and all weight-bearing surfaces fixed.
        if not (frame==21 and v.co.z<1.35):
            fade*=smooth((math.hypot(p.x,p.y)-.032)/.029)
        if frame==19 and side=='L' and bone.startswith('DEF-breast'):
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
    offsets={12:(.030,0),14:(0,-.032),16:(.027,0),19:(.036,0)}
    for i in region:
        v=body.data.vertices[i]
        side='L' if v.co.x>0 else 'R'
        amount=offsets.get(frame,(0,0))[side=='R']
        if not amount: continue
        arm=sum(g.weight for g in v.groups if body.vertex_groups[g.group].name.startswith('DEF-upper_arm.'+side))
        shift=outward*amount
        # Share compression with the chest. Fade before the neckline
        # and elbow so the shaft stays centred and the straps keep their width.
        chest_share=(.51 if frame==19 else .70)*smooth((1.345-v.co.z)/(.078 if frame==14 else .061))
        positions[i]=positions[i]+shift*((arm-chest_share)*region[i][1]*smooth((v.co.z-1.11)/.06))
    # Deep elbow folds may need more passes than the deltoid.
    for step in range(max(iterations,elbow_iterations)):
        positions.update({i:positions[i].lerp(sum((positions[j] for j in js),V())/len(js),.55*region[i][1])
                          for i,js in neighbors.items() if js and (step<iterations or body.data.vertices[i].co.z<1.15)})
    for i,(inv,_) in region.items():
        if frame==16:
            # Open the inner crease as the left elbow folds across the chest.
            # Taper the shear to zero well before the forearm contact band.
            d=body.data.vertices[i].co-V((.148,-.020,1.237))
            weight=max(0,1-d.length_squared/.095**2)**2
            positions[i]+=V((.10*d.x+.30*d.y,-.10*d.y,-.15*d.y))*weight
        key.data[i].co+=inv @ (positions[i]-original[i])
    if frame in (13,14): relax_binding(key,matrices)
    sample_shape(key,frame)
    return key

arm_contour(12,'L')
arm_contour(6,'LR','LR')
arm_contour(7,elbows='L',iterations=6)
arm_contour(10,'LR')
arm_contour(13,'LR','R')
arm_contour(5,elbows='R',iterations=6)
arm_contour(8,'R')
arm_contour(4,elbows='L')
arm_contour(14,'LR','R',wrists='L')
arm_contour(16,'LR','L',iterations=12,elbow_iterations=17)
arm_contour(19,'LR',iterations=16,wrists='L')
arm_contour(20,'LR')
arm_contour(21,shoulders='LR',elbows='L',iterations=16)
arm_contour(22,shoulders='LR',iterations=16)

# Bake the local blend of neighbouring bone influences for this frame.
# Limit the blend to the abdominal fold above the hips.
def flexion_binding(frame):
    scene.frame_set(frame)
    update()
    key=body.shape_key_add(name='Flexion binding',from_mix=False)
    matrices={group.index:pb[group.name].matrix @ pb[group.name].bone.matrix_local.inverted()
              for group in body.vertex_groups if group.name.startswith('DEF-') and group.name in pb}
    region,positions,skins={},{},{}
    for v in body.data.vertices:
        x,y,z=v.co
        if abs(x)>.235 or not .90<z<1.2: continue
        weights=sorted([(g.weight,g.group) for g in v.groups if g.group in matrices],reverse=True)[:4]
        if not weights: continue
        skin=sum((matrices[i]*w for w,i in weights),Matrix.Identity(4)*0)*(1/sum(w for w,i in weights))
        skins[v.index]=skin
        positions[v.index]=skin @ v.co
        fade=smooth((.095-abs(z-1.066))/.058)*smooth((-y-.07)/.044)
        if fade: region[v.index]=fade
    neighbors={i:[] for i in region}
    for edge in body.data.edges:
        a,b=edge.vertices
        if a in neighbors and b in positions: neighbors[a].append(b)
        if b in neighbors and a in positions: neighbors[b].append(a)
    original=positions.copy()
    # Restrict the relaxation to convex combinations of bone transforms.
    options={}
    for i,js in neighbors.items():
        local={i}
        for _ in range(4):
            local.update({k for j in local for k in neighbors.get(j,[])})
        options[i]=[skins[j] @ body.data.vertices[i].co for j in local]
    for _ in range(40):
        changes={}
        for i,js in neighbors.items():
            pos=positions[i]
            target=sum((positions[j] for j in js),V())/len(js)
            delta=target-pos
            candidates=[p-pos for p in options[i]]
            d=max(candidates,key=lambda d:delta.dot(d))
            changes[i]=pos+d*(region[i]*.78*max(0,min(1,delta.dot(d)/max(d.length_squared,1e-12))))
        positions.update(changes)
    for i in region:
        key.data[i].co+=skins[i].to_3x3().inverted() @ (positions[i]-original[i])
    sample_shape(key,frame)

flexion_binding(21)

# Matrix assignment can leave unkeyed scale on the controls of the last sample.
for k in controls: pb[k].scale=(1,1,1)
rig['hingeFrames']=hinge_frames()
# glTF TRS loses shear between scaled Rigify spine segments in this twist.
# Preserve their local transforms on the armature for the gallery player.
scene.frame_set(22)
spine=[pb['DEF-spine'+suffix].matrix for suffix in ('','.001','.002','.003','.004')]
rig['spineMatrices']={'22':[v for a,b in zip(spine,spine[1:])
                          for column in (a.inverted() @ b).col for v in column]}
scene.frame_set(3)
publish(shared=False)
