"""Rigify controls for the gallery export. Blender XYZ, millimetres."""
import bpy
from mathutils import Matrix, Vector
from math import radians
rig=bpy.data.objects['rig']
body=bpy.data.objects['GEO-body_female_realistic']
scene=bpy.context.scene
pb=rig.pose.bones
V=Vector
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
I=Matrix.Identity(3)
def R(axis, deg): return Matrix.Rotation(radians(deg),3,axis)

def basis(axis,hint):
    a=V(axis).normalized()
    c=a.cross(V(hint)).normalized()
    return Matrix((a,c.cross(a),c)).transposed()

def align(a,b,u,v): return basis(u,v) @ basis(a,b).transposed()

def update(): bpy.context.view_layer.update()

def move_abs(k,rot):
    b=pb[k]
    m=(rot @ b.bone.matrix_local.to_3x3()).to_4x4()
    m.translation=b.head
    b.matrix=m

def centre():
    return (pb['DEF-thigh.R'].head+pb['DEF-thigh.L'].head)*.5

def torso(origin, hip, chest, shoulder_l, shoulder_r, look):
    root=pb['root']
    rot=hip.to_quaternion().slerp(chest.to_quaternion(),.5).to_matrix()
    root.matrix=rot.to_4x4()
    update()
    move_abs('hips',hip)
    move_abs('chest',chest)
    update()
    root.location+=V(origin)*.001-centre()
    update()
    move_abs('shoulder.L',chest @ shoulder_l)
    move_abs('shoulder.R',chest @ shoulder_r)
    move_abs('neck',chest @ I.to_quaternion().slerp(look.to_quaternion(),.45).to_matrix())
    move_abs('head',chest @ look)
    update()
# Use both segment directions to set the elbow/knee plane. Only rotations
# are keyed. The FK rig keeps its original lengths and automatic weights.

def limb(side, arm, upper, lower, roll=0, end=None):
    a,b,c=['upper_arm','forearm','hand'] if arm else ['thigh','shin','foot']
    a,b,c=[s+'_fk.'+side for s in (a,b,c)]
    def vec(k): return pb[k].bone.tail_local-pb[k].bone.head_local
    u,v=V(upper).normalized(),V(lower).normalized()
    r=align(vec(a),vec(b),u,v)
    move_abs(a,r)
    update()
    h=R(v,roll) @ align(vec(b),vec(a),v,u)
    move_abs(b,h)
    update()
    move_abs(c, end if end is not None else (h if arm else h @ R(X,37)))
    update()

def fk():
    for s in ['.L','.R']:
        for k in ['upper_arm_parent','thigh_parent']:
            pb[k+s]['IK_FK']=1.
    rig.update_tag()
    update()
