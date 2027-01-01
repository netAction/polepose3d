"""Isolated FK exercise of RigifyBase. No pole, clothing, tweaks or shape keys."""
from pathlib import Path
import sys
import bpy
import numpy as np

src = Path(__file__).resolve().parent
sys.path.insert(0,str(src))
sys.dont_write_bytecode=True
from rig_controls import (rig,body,scene,pb,X,Y,Z,I,R,V,align,move_abs,fk,update,
                          hinge_frames,export_character,shoulder_rotation,free_reach,distribute_turn)

def motion_cases():
    yield 'neutral', {}
    for kind in ('lateral','forward'):
        for angle in range(0,181,15):
            yield f'{kind}-{angle}', {kind:angle}
    for kind,values in {
        'arm_roll':(-45,-20,20,45), 'elbow':(15,45,75,90,120,145,155),
        'forearm':(-80,-40,40,80), 'knee':(15,45,75,90,120,135,145),
        'hip':(30,60,90,120), 'spread':(15,30,45,60,75),
        'hip_roll':(-40,-20,20,40), 'trunk':(-35,-15,15,35)
    }.items():
        for angle in values:
            options={kind:angle}
            if kind in ('arm_roll','forearm'): options['elbow']=90
            yield f'{kind}-{angle}',options
    for angle in (30,60,90,120):
        yield f'reach-{angle}',dict(forward=angle,elbow=70,forearm=35)
        yield f'sit-{angle}',dict(hip=angle,knee=angle,spread=15)
    yield 'asymmetric',dict(forward=115,hip=65,knee=85,trunk=24,one_side=True)

def segment(side,arm,opts,assisted):
    names=('upper_arm','forearm','hand') if arm else ('thigh','shin','foot')
    a,b,c=[name+'_fk.'+side for name in names]
    def direction(key):
        bone=pb[key].bone
        return (bone.tail_local-bone.head_local).normalized()
    u,v=direction(a),direction(b)
    sign=1 if side=='L' else -1
    turn=I
    if arm and ('forward' in opts or 'lateral' in opts):
        # Elevation is absolute from vertical. Keep the elbow plane continuous.
        turn=align(u,v,-Z,-Y)
        turn=(R(Y,-sign*opts['lateral']) if 'lateral' in opts else R(X,-opts['forward'])) @ turn
        if assisted: turn=free_reach(side,turn @ u)
    if not arm:
        turn=R(X,-opts.get('hip',0)) @ R(Y,-sign*opts.get('spread',0))
    turn=turn @ R(u,sign*opts.get('arm_roll' if arm else 'hip_roll',0))
    hinge=u.cross(v).normalized()
    bend=opts.get('elbow' if arm else 'knee')
    distal=turn if bend is None else turn @ R(hinge,bend-np.degrees(u.angle(v)))
    if arm: distal=distal @ R(v,sign*opts.get('forearm',0))
    return [(a,turn),(b,distal),(c,distal)],turn @ u

def exercise(options,assisted):
    chest=R(Z,options.get('trunk',0))
    if assisted:
        distribute_turn(I,chest)
    else:
        move_abs('chest',chest)
        update()
    controls=[]
    for side in ('L','R'):
        opt={} if side=='R' and options.get('one_side') else options
        arms,direction=segment(side,True,opt,assisted)
        legs,_=segment(side,False,opt,assisted)
        shoulder=shoulder_rotation(side,direction) if assisted else I
        move_abs('shoulder.'+side,chest @ shoulder)
        controls.append(([(k,chest @ r) for k,r in arms],legs))
    update()
    for i in range(3):
        for pair in controls:
            for chain in pair: move_abs(*chain[i])
        update()

def sample(out,assisted):
    cases=list(motion_cases())
    rig.animation_data.action=None
    for bone in pb: bone.matrix_basis=I.to_4x4()
    fk()
    scene.frame_start=1
    scene.frame_end=len(cases)
    tracked=['torso','hips','chest']+[k+'.'+s for s in 'LR' for k in ('shoulder','upper_arm_fk','forearm_fk','hand_fk','thigh_fk','shin_fk','foot_fk')]
    for frame,(label,options) in enumerate(cases,1):
        scene.frame_set(frame)
        exercise(options,assisted)
        for k in tracked:
            bone=pb[k]
            bone.keyframe_insert('rotation_quaternion' if bone.rotation_mode=='QUATERNION' else 'rotation_euler',frame=frame)
    if assisted:
        from rig_supports import add_supports
        add_supports()
    rig['hingeFrames']=hinge_frames()
    rig['motionLabels']=[label for label,_ in cases]
    export_character(out/'motion.glb')
    native_positions(out)

def native_positions(out):
    def write(mesh,f):
        data=np.empty(len(mesh.vertices)*3,dtype=np.float32)
        mesh.vertices.foreach_get('co',data)
        coords=data.reshape(-1,3)[:,[0,2,1]]
        coords[:,2]*=-1
        coords.astype('<f4').tofile(f)
    modifier=body.modifiers['Armature']
    for name,preserve in [('native',False),('volume',True)]:
        modifier.use_deform_preserve_volume=preserve
        with (out/(name+'.bin')).open('wb') as f:
            write(body.data,f)
            for frame in range(1,scene.frame_end+1):
                scene.frame_set(frame)
                mesh=body.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
                if len(mesh.vertices)!=len(body.data.vertices): raise ValueError('Body topology changed')
                write(mesh,f)
    modifier.use_deform_preserve_volume=False

if __name__=='__main__':
    if Path(bpy.data.filepath).resolve()!=src/'RigifyBase.blend' or body.data.shape_keys:
        raise ValueError('Start from the original RigifyBase.blend')
    folder=src.parents[2]/'.scratch'/'motions'
    for mode in ('base','shared'):
        out=folder/mode
        out.mkdir(parents=True,exist_ok=True)
        sample(out,mode=='shared')
