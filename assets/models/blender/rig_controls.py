"""Rigify controls for the gallery export. Blender XYZ, millimetres."""
import bpy
import json
from pathlib import Path
limits=json.loads(Path(__file__).with_name('limits.json').read_text(encoding='utf8'))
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

def distribute_turn(hip,chest):
    """Split torso rotation before setting the two independent end controls."""
    midpoint=hip.to_quaternion().slerp(chest.to_quaternion(),.5).to_matrix()
    move_abs('torso',midpoint)
    update()
    move_abs('hips',hip)
    move_abs('chest',chest)
    update()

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
    # Reject unreachable hinge requests before touching any joint.
    from math import degrees, isfinite
    limit=limits['elbowBend' if arm else 'kneeBend']
    if not u.length or not v.length or not isfinite(roll):
        raise ValueError(f'{a}: missing direction or invalid roll')
    bend=degrees(u.angle(v))
    if not isfinite(bend) or bend>limit:
        raise ValueError(f'{a}: requested bend {bend:.2f} exceeds {limit} degrees')
    if u.cross(v).length<1e-6:
        raise ValueError(f'{a}: specify a bend plane for a straight limb')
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

def rotation(k):
    return pb[k].matrix.to_3x3() @ pb[k].bone.matrix_local.to_3x3().inverted()

def shoulder_rotation(side,direction):
    """Free FK reach, in chest coordinates. Solve before the upper arm."""
    from math import degrees
    elevation=degrees((-Z).angle(direction))
    lift=min(42,max(0,(elevation-25)*.27))
    sign=1 if side=='L' else -1
    # A nearly lateral reach should not pull the shoulder forward.
    unit=direction.normalized()
    reach=max(0,-unit.y)*min(1,max(0,(.92-abs(unit.x))/.20))
    return R(Z,-sign*reach*20) @ R(Y,-sign*lift)

def free_reach(side,direction,roll=0):
    """Choose a continuous elbow plane for a reach without a fixed grip."""
    from math import isfinite
    if not direction.length or not isfinite(direction.length) or not isfinite(roll):
        raise ValueError('Invalid reach')
    # Counter the inward drift of the forearms during a forward reach.
    # Fade the bias out as the upper arm becomes vertical again.
    unit=direction.normalized()
    if abs(roll)>limits['shoulderTwist']:
        raise ValueError('Excessive axial rotation at shoulder')
    shoulder=shoulder_rotation(side,direction)
    bone=pb['upper_arm_fk.'+side].bone
    axis=(bone.tail_local-bone.head_local).normalized()
    target=shoulder.transposed() @ direction.normalized()
    if axis.angle(target)>radians(limits['shoulderSwing']):
        raise ValueError('Reach outside shoulder range')
    swing=shoulder @ axis.rotation_difference(target).to_matrix()
    if unit.y<0:
        from math import atan2, degrees
        fore=pb['forearm_fk.'+side].bone
        bend=swing @ (fore.tail_local-fore.head_local)
        bend-=unit*bend.dot(unit)
        # Rotate towards the nearest sagittal plane, never flip the hinge.
        x=bend.x
        dx=unit.cross(bend).x
        if abs(dx)>1e-8:
            correction=degrees(atan2(-x*(1 if dx>0 else -1),abs(dx)))
            fade=min(1,-unit.y*2)*max(0,1-abs(unit.x))
            roll+=fade*max(-50,min(50,correction))
    limit=limits['shoulderTwist']
    return swing @ R(axis,max(-limit,min(limit,roll)))

# The two deform segments distribute roll. Preserve the actual hinge frame
# relative to the proximal segment for checks on the final, shod character.
def hinge_frames():
    frames={}
    for frame in range(1,scene.frame_end+1):
        scene.frame_set(frame)
        values=[]
        for side in ('L','R'):
            for segment in ('thigh','upper_arm','shin','forearm'):
                deform=rotation('DEF-'+segment+'.'+side).to_quaternion()
                control=rotation(segment+'_fk.'+side).to_quaternion()
                q=deform.inverted() @ control
                values.extend((q.x,q.z,-q.y,q.w))
        frames[str(frame)]=values
    return frames

def export_character(candidate):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    body.select_set(True)
    for obj in scene.objects:
        if obj.name.startswith(body.name+'.eye.'): obj.select_set(True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.preferences.filepaths.file_preview_type = 'NONE'
    bpy.ops.export_scene.gltf(
        filepath=str(candidate), export_format='GLB', use_selection=True,
        export_extras=True, export_def_bones=True, export_animations=True, export_animation_mode='SCENE',
        export_frame_range=True, export_force_sampling=True, export_rest_position_armature=True,
        export_optimize_animation_size=False, export_influence_nb=4, export_materials='EXPORT')
