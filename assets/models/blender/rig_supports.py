"""Permanent bind-space hinge supports. Never edit vertex coordinates."""
import bpy
from rig_controls import rig, body, scene, pb, rotation, update

def add_supports():
    hinges=[]
    for side in 'LR':
        for name,a,b,width in [('elbow','upper_arm','forearm',.038),('knee','thigh','shin',.055)]:
            hinges.append(('DEF-'+name+'_support.'+side,'DEF-'+a+'.'+side+'.001','DEF-'+b+'.'+side,width))
    sockets=[('DEF-'+kind+'_support.'+s,'DEF-'+a+'.'+s,'DEF-'+b+'.'+s,amount)
             for s in 'LR' for kind,a,b,amount in [('hip','pelvis','thigh',.55),('deltoid','shoulder','upper_arm',.5)]]
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bones=rig.data.edit_bones
    for name,a,b,_ in hinges+sockets:
        joint=bones.new(name)
        joint.parent=bones[a]
        joint.head=bones[b].head
        joint.tail=joint.head+(bones[b].tail-joint.head)*.25
        joint.use_deform=True
    bpy.ops.object.mode_set(mode='OBJECT')
    for name,a,b,width in hinges:
        groups=body.vertex_groups
        support=groups.new(name=name)
        first,last=groups[a],groups[b]
        u,v=[(rig.data.bones[k].tail_local-rig.data.bones[k].head_local).normalized() for k in (a,b)]
        along=(u+v).normalized()
        outside=(u-v).normalized()
        center=rig.data.bones[b].head_local
        for vertex in body.data.vertices:
            weights={g.group:g.weight for g in vertex.groups}
            total=weights.get(first.index,0)+weights.get(last.index,0)
            if total<.001: continue
            offset=vertex.co-center
            t=offset.dot(along)/width
            if abs(t)>=2.5: continue
            # The outer cap follows the bisector. The crease needs a wider
            # transition between the two links to allow compression.
            outer=min(1,max(0,.5+offset.dot(outside)/width))
            cap=outer*max(0,1-(t/1.45)**2)**2+(1-outer)*(.56 if name.startswith("DEF-knee") else .52)*max(0,1-(t/2.5)**2)**2.7
            f=min(1,max(0,.5+t/(4.8-2.8*outer)))
            f=f*f*(3-2*f)
            fade=min(1,2.5-abs(t))
            for group,w in [(first,(1-f)*(1-cap)),(last,f*(1-cap)),(support,cap)]:
                w=w*fade+(1-fade)*weights.get(group.index,0)/total
                if w>0: group.add([vertex.index],total*w,'REPLACE')
                elif group.index in weights: group.remove([vertex.index])
    spread_weights(('upper_arm','shoulder','breast'),.18)
    spread_weights(('thigh','pelvis'),.22)
    for name,a,b,strength in sockets:
        first,last=groups[a],groups[b]
        support=groups.new(name=name)
        for vertex in body.data.vertices:
            weights={g.group:g.weight for g in vertex.groups}
            x,y=weights.get(first.index,0),weights.get(last.index,0)
            if min(x,y)<=0: continue
            # Transfer equal parts of the two links to their midpoint.
            # Fade near unrelated bones to stay inside the glTF weight budget.
            fade=min(1,max(0,(x+y-.70)/.25))
            amount=4*strength*(x*y)**1.5*fade
            if amount<=0: continue
            first.add([vertex.index],x-amount,'REPLACE')
            last.add([vertex.index],y-amount,'REPLACE')
            support.add([vertex.index],2*amount,'REPLACE')
    for frame in range(1,scene.frame_end+1):
        scene.frame_set(frame)
        for name,a,b,_ in hinges+sockets:
            bone=pb[name]
            q=rotation(a).to_quaternion().slerp(rotation(b).to_quaternion(),.5)
            m=q.to_matrix().to_4x4() @ bone.bone.matrix_local
            m.translation=pb[b].head
            bone.matrix=m
            for prop in ['location','rotation_quaternion','scale']:
                bone.keyframe_insert(prop,frame=frame,group=name)
    update()

def spread_weights(links,radius):
    # Diffuse weights only along connected edges. Keep the trunk and upper
    # arm shaft fixed, and avoid propagating across the armpit gap.
    neighbors=[[] for v in body.data.vertices]
    for e in body.data.edges:
        i,j=e.vertices
        neighbors[i].append(j)
        neighbors[j].append(i)
    groups=body.vertex_groups
    for side in 'LR':
        center=rig.data.bones['DEF-'+links[0]+'.'+side].head_local
        ids=[groups['DEF-'+k+'.'+side].index for k in links]
        weights=[{g.group:g.weight for g in v.groups if g.group in ids} for v in body.data.vertices]
        region={}
        for i,v in enumerate(body.data.vertices):
            distance=(v.co-center).length
            if distance<radius and sum(weights[i].values())>.01:
                region[i]=min(1,(radius-distance)/.095)
        import numpy as np
        w=np.array([[row.get(k,0) for k in ids] for row in weights])
        for _ in range(22):
            w[list(region)]=[.3*w[i]+.7*w[neighbors[i]].mean(axis=0) for i in region]
        for i,f in region.items():
            total=sum(weights[i].values())
            for k,value in zip(ids,w[i]/w[i].sum()):
                groups[k].add([i],float(total*f*value+(1-f)*weights[i].get(k,0)),'REPLACE')
