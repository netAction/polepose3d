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
controls=['root','hips','chest','neck','head','spine_fk.003']
for s in ('L','R'):
    controls += [k+'.'+s for k in ['shoulder','upper_arm_fk','forearm_fk','hand_fk','thigh_fk','shin_fk','foot_fk',*digits]]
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

def arm(s,height,radial,hint,down=False,roll=0):
    # Use Peter Pan's calibrated hand, reflected across the body's sagittal
    # plane for the opposite side. Move the entire grip around the axis.
    flip = I if s=='L' else Matrix.Diagonal((-1,1,1))
    transform = flip @ (R(X,180) if down else I)
    in_plane=transform @ handle
    rot=align(Z,(in_plane.x,in_plane.y,0),Z,web((radial[0],0,radial[1]))) @ transform
    target=rot @ handle
    target.z=height
    p=point('upper_arm.'+s)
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
    start((-285,1010,125),(252,-33,30),(97,406,-152),(221,-235,-123),(105,398,-310),(-16,29))
    leg('L',(340,-197,-92),(-203,-124,-300))
    leg('R',(-143,-338,-165),(322,-9,-206))
    arm('L',1103,(.12,-1),(-65,730,-218))
    arm('R',1800,(-1,.65),(-292,1650,56))

def wrist():
    start((-132,858,-212),(183,-173,50),(403,310,-159),(120,-272,70),(365,304,-33),(0,23))
    leg('L',(275,33,295),(257,-19,288))
    leg('R',(-181,265,244),(-207,207,250))
    arm('L',685,(1,-.38),(203,621,-194))
    arm('R',1510,(-1,-.84),(-125,1332,-230))

def forearm():
    start((398,908,150),(-91,0,240),(-36,-510,-14),(-118,0,295),(-220,-440,-83),(17,17))
    chestrot=rotation('chest')
    move_abs('neck',chestrot @ R(X,-19))
    move_abs('head',chestrot @ R(X,-45))
    update()
    for s,sign in [('L',1),('R',-1)]:
        side=V((-.355,0,.935))*sign
        forward=V((-.935,0,-.355))
        leg(s,forward*229+V((0,329,0))-side*33,forward*267+V((0,267,0))-side*13)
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

def cupid():
    start((314,1285,133.4),(75,-66,0),(66,75,0),(82,-56,0),(56,82,-10),(21,12),-18)
    leg('R',(-381,90,-84),(144,-200,-290))
    long_leg('L',(-339.14,-678.49,-191.12),(-171.865,-353.009,-87.453))
    limb('R',True,web((-120,210,90)),web((-76,210,108)))
    limb('L',True,web((180,-158,44)),web((185,-137,81)))

def ayesha():
    start((540,1545,0),(0,0,-1),(-64,-77,0),(19,-42,-312),(-41,-92,0),(23,11),0)
    for s,sign in [('L',-1),('R',1)]:
        long_leg(s,(-264,-46,737*sign),(-148,-23,375*sign))
    split_grip('L',(.809,-.588),(179.7,872.4,-83.5),True,2.2,0)
    split_grip('R',(.848,.530),(182,1360,315),False,32,-35)
    # Turn the complete solution around the pole for the opening view.
    pb['root'].matrix=R(Z,49).to_4x4() @ pb['root'].matrix
    update()

scene.frame_set(7)
record(7)
gallery = [
    ('Back Hook Spin',hook), ('Hello Boys (Wrist Sit)',wrist),
    ('Forearm Stand',forearm), ('Pole Sit',sit), ('Jasmine',jasmine),
    ('Cupid',cupid), ('Ayesha',ayesha)
]
scene.frame_end = 7 + len(gallery)
for i,(title,fn) in enumerate(gallery,8):
    print('POSE',title)
    fn()
    record(i)
    scene.timeline_markers.new(title,frame=i)

scene.frame_set(7)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
body.select_set(True)
for obj in scene.objects:
    if obj.name.startswith(body.name+'.eye.'): obj.select_set(True)
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
bpy.ops.wm.save_as_mainfile(filepath=str(src/'RealisticFemale.blend'),compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(src.parent/'RealisticFemale.glb'), export_format='GLB', use_selection=True,
    export_def_bones=True, export_animations=True, export_animation_mode='SCENE',
    export_frame_range=True, export_force_sampling=True, export_rest_position_armature=True,
    export_optimize_animation_size=False, export_influence_nb=4, export_materials='EXPORT')
