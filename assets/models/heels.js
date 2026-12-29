import * as THREE from '../../vendor/three/three.module.js';

import { tailor } from './tailor.js';

// Millimetres in the shoe last. +Z points towards the open toe, +X outwards.
// The toe joint compensates the pitch so that the ball rests on the platform.
const pitch=.75, yaw=.225;
const V=THREE.Vector3, M=THREE.Matrix4, Q=THREE.Quaternion;
const {sin,cos,PI}=Math;

function surface() {
    const pos=[],ix=[];
    function strip(rows,wrap=false) {
        const base=pos.length/3, n=rows[0].length;
        rows.forEach((row,j)=>row.forEach((p,i)=>{
            pos.push(...p);
            if(j && (i || wrap)) {
                const b=base+j*n+i,a=i?b-1:b+n-1;
                ix.push(a-n,b-n,b,b,a,a-n);
            }
        }));
    }
    function geometry() {
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
        g.setIndex(ix);
        g.computeVertexNormals();
        return g;
    }
    return {strip,geometry,get count(){return ix.length;}};
}

function sole() {
    const shell=surface();
    // Heel cup, narrow waist, rolled toe. [length, footbed, centre, half width]
    const profile=[[-77,-27,1,1],[-74,-29,1,16],[-68,-33,1,26],[-57,-39,2,31],
        [-42,-46,3,33],[-31,-52,4,34],[-22,-60,5,35],[-13,-70,6,36],
        [-4,-84,6,38],[6,-101,7,41],[17,-114,7,44],[28,-125,7,46],
        [40,-132,6,47],[54,-136,5,47],[68,-136,2,46],[81,-135,-2,43],
        [95,-133,-7,37],[105,-131,-11,29],[112,-130,-13,19],[116,-129,-14,1]];
    const edge=(x,h,z,w=1)=>profile.map(([l,y,c,r])=>[c+x*r*w,y+h,l+z]);
    shell.strip([edge(-.95,0,0),edge(.95,0,0)]);
    for (const side of [-1,1]) {
        shell.strip([edge(side*.95,0,0),edge(side,-1.7,0),edge(side,-6,0),edge(side*.95,-8,0)]);
    }
    shell.strip([edge(.95,-8,0),edge(-.95,-8,0)]);
    for (const i of [0,profile.length-1]) {
        const [l,y,c,r]=profile[i];
        shell.strip([0,-8].map(h=>[-1,1].map(s=>[c+s*r,y+h,l])));
    }

    // Rounded platform with a small toe rocker and a recessed lower edge.
    const top=profile.slice(9);
    const outline=[...top.map(([z,y,c,w])=>[c+w*.97,y-5,z]),
        ...top.slice().reverse().map(([z,y,c,w])=>[c-w*.97,y-5,z])];
    const layers=[0,.12,.92,.975,1].map(t=>outline.map(([x,y,z])=>{
        const u=(z-6)/110,base=-204+14*Math.pow(Math.max(0,(u-.57)/.43),2);
        return [x*(1-t*.124),THREE.MathUtils.lerp(y,base,t),z+t*(19-25*u)];
    }));
    // The last platform bevel and its tread share the rubber material.
    const tread=shell.count+3*outline.length*6;
    shell.strip(layers,true);
    const lower=layers.at(-1);
    shell.strip(top.map((_,i)=>[lower[i],lower[lower.length-i-1]]));
    const stiletto=shell.count;
    // Stiletto and replaceable heel tip.
    const rings=[[-40,-63,0,0],[-43,-62,17,11],[-48,-59,24,16],
        [-55,-54,28,21],[-61,-54,22,18],[-79,-53,15,12],[-103,-51,10,8],
        [-140,-49,7,6],[-181,-47,5.5,5],[-198,-46,5.2,5],[-199,-46,5.8,5.5],
        [-204,-46,5.8,5.5],[-204,-46,0,0]];
    shell.strip(rings.map(([y,z,rx,rz])=>Array.from({length:16},(_,i)=>
        [3+rx*cos(i*PI/8),y,z+rz*sin(i*PI/8)])),true);
    const tip=stiletto+9*16*6;
    const geometry=shell.geometry();
    geometry.addGroup(0,tread,0);
    geometry.addGroup(tread,stiletto-tread,1);
    geometry.addGroup(stiletto,tip-stiletto,0);
    geometry.addGroup(tip,shell.count-tip,1);
    return geometry;
}

// Intersect the actual posed foot with a plane. Fit a taut strap to the
// convex envelope of the section, leaving the inside of the sandal hollow.
function section(tris,distance,project,steps,offset) {
    const points=[];
    for (const tri of tris) {
        for(let i=0;i<3;i++) {
            const a=tri[i], b=tri[(i+1)%3], da=distance(a), db=distance(b);
            if((da<0)!==(db<0)) points.push(project(a.clone().lerp(b,da/(da-db))));
        }
    }
    const planes=Array.from({length:steps},(_,i)=>{
        const angle=i*2*PI/steps, c=cos(angle),s=sin(angle);
        return [c,s,offset+Math.max(...points.map(([x,y])=>x*c+y*s))];
    });
    return planes.map(([c,s,h],i)=>{
        const [u,v,k]=planes[(i+1)%steps], det=c*v-s*u;
        return [(h*v-k*s)/det,(k*c-h*u)/det];
    });
}

function straps(tris) {
    const shell=surface(), trim=surface();
    const cuff=[23,27,34,38].map(y=>
        section(tris,p=>p.y-y,p=>[p.x,p.z],32,1.8).map(([x,z])=>[x,y,z]));
    shell.strip(cuff,true);
    const buckle=cuff[1][1][0]+2;
    for(const s of [-1,1]) {
        const x=s>0?cuff[0][31][0]:cuff[0][16][0];
        // Join both ends directly to the lower cuff, including its curvature.
        const anchor=z=>{
            const ring=cuff[0];
            let outer=-Infinity;
            ring.forEach(([u,,a],i)=>{
                const [v,,b]=ring[(i+1)%ring.length];
                if ((a<z)!==(b<z)) outer=Math.max(outer,s*THREE.MathUtils.lerp(u,v,(z-a)/(b-a)));
            });
            return [s*outer,23,z];
        };
        shell.strip([[[3+s*32,-50,-44],[5+s*34,-61,-25]],
            [[3+s*34,-31,-37],[3+s*34,-31,-21]],
            [[x+s*2,-4,-27],[x+s*2,-4,-13]],
            [anchor(-17),anchor(-4)]]);
    }
    const vamp=[];
    for(const z of [14,22,31,40,49,58,66,72]) {
        const slope=(76-z)*.0068;
        const toZ=y=>z+slope*(y+130);
        const row=section(tris,p=>p.z-toZ(p.y),p=>[p.x,p.y],32,2.4);
        const [soleY,left,right]=[
            [-113,49,-36],[-122,51,-37],[-130,52,-39],[-135,52,-40],
            [-138,51,-41],[-139,50,-42],[-139,47,-42],[-139,45,-42]
        ][vamp.length];
        vamp.push([[left,soleY,z],...row.slice(0,16).map(([x,y])=>[x,y,toZ(y)]),
            [right,soleY,z]]);
    }
    shell.strip(vamp);
    // A slim silver frame on the outside of each ankle.
    const rect=(x,h,w)=>[[x,30-h,-3-w],[x,30+h,-3-w],[x,30+h,-3+w],[x,30-h,-3+w]];
    trim.strip([rect(buckle,9,10),rect(buckle+1,7,8)],true);
    trim.strip([[[buckle+1,29,-5],[buckle+1,31,-5]],[[buckle+1,29,6],[buckle+1,31,6]]]);
    return [shell.geometry(),trim.geometry()];
}

// The shaft rides the posed leg, while a rounded, rigid toe box spans the
// individual toes in last coordinates. The two styles share the entire sole.
function toeBox() {
    const shell=surface();
    // z, centre, half width, edge of sole, crown of vamp
    const rows=[
        [13,7,42,-112,-79],[21,7,45,-121,-84],[32,7,47,-130,-89],
        [44,6,47,-135,-90],[56,5,47,-138,-92],[69,2,45,-138,-96],
        [81,-2,44,-137,-99],[95,-7,38,-135,-102],[105,-11,30,-133,-105],
        [112,-13,20,-131,-111],[116,-14,8,-130,-121],[117,-14,.5,-130,-129]
    ];
    shell.strip(rows.map(([z,c,w,y,h])=>Array.from({length:25},(_,i)=>{
        const a=i*PI/24;
        return [c+w*cos(a),y+(h-y)*Math.pow(sin(a),.55),z];
    })));
    return shell.geometry();
}

function overknees(rig,patent,pair) {
    const form=rig.fittingForm();
    const top=p=>639+Math.min(15,p.z*.2);
    const shaft=tailor(form,p=>Math.min(top(p)-p.y,106-p.z+Math.max(0,p.y-40)),
        p=>Math.min(3.55,Math.max(1,p.y*.19))+
            1.6*(1-THREE.MathUtils.smoothstep(top(p)-p.y,12,16)),
        {detail:7,bounds:p=>p.y<700});
    const leather=patent.clone();
    leather.roughness=.13;
    leather.userData.sticky=true;
    const shaftMaterial=leather.clone();
    // Narrow folded cuff and a subtle centre-back welded seam.
    shaftMaterial.customProgramCacheKey=()=>'patent-shaft';
    shaftMaterial.onBeforeCompile=shader=>{
        shader.vertexShader='attribute vec4 pattern; varying vec4 boot;\n'+
            shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nboot=pattern;');
        shader.fragmentShader='varying vec4 boot;\n'+shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            float cuff=1.-smoothstep(11.,14.,boot.w);
            float rear=abs(abs(boot.x)-(126.-.042*boot.y));
            float seam=(1.-smoothstep(.8,2.4,rear))*(1.-smoothstep(-52.,-35.,boot.z));
            roughnessFactor+=.11*max(seam,cuff);
            diffuseColor.rgb*=1.-.27*max(seam,cuff);
            `);
    };
    const mesh=new THREE.Mesh(shaft.geometry,shaftMaterial);
    mesh.name='Sticky Overknees';
    mesh.castShadow=true;
    rig.character.add(mesh);
    const cap=toeBox();
    const toes=pair.map(({group})=>{
        const shoe=new THREE.Mesh(cap,leather);
        shoe.castShadow=true;
        group.add(shoe);
        shoe.updateMatrixWorld(true);
        return shoe;
    });
    let last;
    function update(frame,visible) {
        mesh.visible=visible;
        toes.forEach(m=>m.visible=visible);
        if (!visible) return;
        leather.color.copy(patent.color);
        shaftMaterial.color.copy(patent.color);
        if (last!==frame) shaft.fit(form.sample());
        last=frame;
    }
    return {mesh,toes,update};
}

export function createHeels(rig, envMap=null) {
    const patent=new THREE.MeshStandardMaterial({color:0x15121b,roughness:.16,metalness:.18,
        envMap,envMapIntensity:1.55,side:THREE.DoubleSide});
    const rubber=new THREE.MeshStandardMaterial({color:0x090909,roughness:1,metalness:0,side:THREE.DoubleSide});
    const silver=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.17,metalness:.9,
        envMap,side:THREE.DoubleSide});
    const base=sole(), body=rig.torso.find(m=>m.material===rig.skin);
    const {index,attributes:{position}}=body.geometry;
    const pair=['L','R'].map((side,i)=>{
        const sign=i?-1:1, foot=rig.bones['DEF-foot'+side], toe=rig.bones['DEF-toe'+side];
        const pivot=foot.getWorldPosition(new V());
        const toLocal=foot.matrixWorld.clone().invert().multiply(new M().makeTranslation(...pivot.toArray()))
            .multiply(new M().makeRotationY(sign*yaw));
        const axis=new V(1,0,0).transformDirection(toLocal);
        const group=new THREE.Group();
        group.name='Pole Heel '+side;
        group.matrix.copy(toLocal).multiply(new M().makeRotationX(-pitch))
            .scale(new V(sign*.001,.001,.001));
        group.matrixAutoUpdate=false;
        foot.add(group);
        const parts=[base,null,null].map((geometry,j)=>{
            const mesh=new THREE.Mesh(geometry||new THREE.BufferGeometry(),j===0?[patent,rubber]:j===2?silver:patent);
            mesh.castShadow=true;
            group.add(mesh);
            return mesh;
        });
        const ids=[];
        for(let j=0;j<index.count;j+=3) {
            const v=index.getX(j);
            if(position.getY(v)<.185 && sign*position.getX(v)>0) ids.push([v,index.getX(j+1),index.getX(j+2)]);
        }
        return {parts,group,foot,toe,axis,ids,cache:new Map()};
    });
    let boots;
    // With the platform pitch, neighbouring toe tips must move together.
    // Blend to rigid toe weights distally, keeping the ball of the foot flexible.
    const toeBindings=rig.torso.map(({geometry,skeleton})=>{
        const {skinIndex,skinWeight}=geometry.attributes;
        const shod=skinWeight.clone();
        let changed=false;
        for(let i=0;i<skinWeight.count;i++) {
            const weight=skinWeight.getX(i);
            if(weight<=.6 || weight>=1 || !skeleton.bones[skinIndex.getX(i)].name.startsWith('DEF-toe')) continue;
            const blend=THREE.MathUtils.smoothstep(weight,.6,.8);
            shod.setX(i,weight+(1-weight)*blend);
            for(let j=1;j<4;j++) shod.setComponent(i,j,skinWeight.getComponent(i,j)*(1-blend));
            changed=true;
        }
        return changed ? {geometry,skinWeight,shod} : null;
    }).filter(Boolean);
    const saved=new Map();
    function turn(bone,axis,angle) {
        saved.set(bone,bone.quaternion.clone());
        bone.quaternion.premultiply(new Q().setFromAxisAngle(axis,angle));
    }
    // Restore the clip before the mixer samples another frame or outfit.
    function release() {
        for(const [bone,q] of saved) bone.quaternion.copy(q);
        saved.clear();
        for(const {geometry,skinWeight} of toeBindings) geometry.setAttribute("skinWeight",skinWeight);
    }
    function update({frame,heelKneeExtension=0,heelContact},enabled,color,style='classic') {
        if(enabled) for(const {geometry,shod} of toeBindings) geometry.setAttribute("skinWeight",shod);
        const tall=enabled && style==='overknee';
        if (enabled && heelKneeExtension) {
            const knee=rig.bones['DEF-shinR'];
            const point=k=>rig.bones['DEF-'+k+'R'].getWorldPosition(new V());
            const axis=point('foot').sub(point('shin')).cross(point('shin').sub(point('thigh')))
                .normalize().applyQuaternion(knee.parent.getWorldQuaternion(new Q()).invert());
            turn(knee,axis,THREE.MathUtils.degToRad(heelKneeExtension));
        }
        // World-space ankle orientation, followed by a small knee correction.
        if (enabled && heelContact) for (const [i,[x,y,z,spread]] of heelContact.entries()) {
            const {foot}=pair[i], knee=rig.bones['DEF-shin'+(i?'R':'L')];
            const parent=foot.parent.getWorldQuaternion(new Q());
            const rotation=new Q().setFromEuler(new THREE.Euler(...[x,y,z].map(THREE.MathUtils.degToRad)));
            saved.set(foot,foot.quaternion.clone());
            foot.quaternion.premultiply(parent.clone().invert().multiply(rotation).multiply(parent));
            const axis=new V(0,0,1).applyQuaternion(knee.parent.getWorldQuaternion(new Q()).invert());
            turn(knee,axis,THREE.MathUtils.degToRad(spread));
        }
        const shapeKey=heelContact ? JSON.stringify([frame,heelContact]) : frame;
        patent.color.set(color);
        for (const {group,toe,axis} of pair) {
            group.visible=enabled;
            if(enabled) turn(toe,axis,-pitch);
        }
        rig.character.updateMatrixWorld(true);
        rig.fitClothes(enabled && !!(heelKneeExtension || heelContact));
        if (tall && !boots) boots=overknees(rig,patent,pair);
        boots?.update(shapeKey,tall);
        for (const {parts} of pair) parts[1].visible=parts[2].visible=!tall;
        if (!enabled || tall) return;
        for(const {group,parts,ids,cache} of pair) {
            if (!cache.has(shapeKey)) {
                const inv=group.matrixWorld.clone().invert().multiply(body.matrixWorld);
                const points=new Map();
                const triangles=ids.map(tri=>tri.map(i=>{
                    if(!points.has(i)) points.set(i,body.getVertexPosition(i,new V()).applyMatrix4(inv));
                    return points.get(i);
                }));
                cache.set(shapeKey,straps(triangles));
            }
            [parts[1].geometry,parts[2].geometry]=cache.get(shapeKey);
        }
    }
    return {pair,update,release,get boots() {return boots;}};
}
