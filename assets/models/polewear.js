import * as THREE from '../../vendor/three/three.module.js';
import { tailor, fabricStrain } from './tailor.js';

const {min,max,abs,hypot}=Math;
const mix=THREE.MathUtils.lerp;
const ramp=(a,b,x)=>THREE.MathUtils.smoothstep(x,a,b);
const oval=(x,y,w,h)=> (1-hypot(x/w,y/h))*min(w,h);

// One continuous shoulder section from front to back. Keep the armholes
// inside the axilla where the arm and torso almost touch in the bind pose.
function tank({x,y,z},cut) {
    x=abs(x);
    const back=z<0, nova=cut==='nova', body=cut==='imogen';
    const racer=nova && back;
    const strap=body?16:nova?26:15;
    const centre=racer?92*ramp(1250,1350,y):nova?85:98;
    const arm=mix(145,centre+strap,ramp(racer?1140:1200,racer?1250:1310,y));
    // A curved cut below the armpit prevents the shoulder weights from
    // pulling a triangular flap up the arm when the hand is overhead.
    const underarm=1156-y+.008*(z+5)**2;
    const edge=(centre+strap-x)*2;
    const curve=.5*(underarm+edge+hypot(underarm-edge,19));
    const armhole=min(arm-x,curve);
    const scoop=back?(body?1150:1212):(body?1203:nova?1300:1230);
    const curveNeck=scoop-y+(nova?35:68)*(x/80)**2;
    const inner=x-centre+strap;
    const neck=racer?max(1295-y,inner):.5*(curveNeck+inner+hypot(curveNeck-inner,16));
    const base=body?980:nova?1125:1110;
    let top=min(armhole,neck,y-base);
    if (nova && back) top=min(top,-oval(x,y-1120,78,59));
    if (cut==='gigi') {
        const window=back?oval(x,y-1155,108,25):min(y-1132,oval(x,y-1131,61,38));
        top=min(top,-window);
    }
    return top;
}

// A shallow X on both sides, with the upper wrap sitting over the lower.
function wrap({x,y,z},side) {
    const slope=x/hypot(x,z-35);
    return min(140-abs(x),16-abs(y-1100-side*34*slope));
}

function briefs({x,y,z},body) {
    x=abs(x);
    const front=ramp(-34,52,z);
    // High-cut rear with a narrow centre taper and a continuous gusset.
    const rear=757+(body?147:130)*ramp(1,body?112:94,x);
    const leg=mix(rear,755+(body?145:113)*ramp(8,145,x),front);
    const crotch=24*(1-ramp(5,32,x));
    if (body) return y-leg+crotch;
    const angle=Math.atan2(x,z-14);
    const rise=mix(867,958,ramp(0,1.58,angle))-26*ramp(1.58,3.14,angle)
        +6*ramp(-15,55,z)*ramp(65,118,x);
    // Cut both straps from the same waist curve, with a higher lower edge.
    const opening=oval(110*(angle-1.6),y-rise+35,106,15);
    const hem=mix(leg,rise-70,ramp(50,112,x));
    // A slim seat with a radiused transition into the lower hip band.
    // The two edges meet tangentially, including where the band rises.
    const inset=19+.037*(y-760)+4*(1-ramp(760,795,y))-x;
    const band=y-rise+70;
    const radius=39;
    const seat=hypot(max(0,inset+radius),max(0,band+radius))-radius;
    return min(mix(min(seat,y-734),y-hem+crotch,ramp(-46,5,z)),rise-y,-opening);
}

export const cuts={
    nova:p=>max(min(p.y-94,1030+14*ramp(35,120,abs(p.x))-p.y),tank(p,'nova'),wrap(p,-1)),
    gigi:p=>max(briefs(p,false),tank(p,'gigi')),
    imogen:p=>{
        const {y,z}=p;
        // The hole goes right around the flank. No backing, piping or
        // decorative layer covers the side of the waist at pole height.
        const flank=Math.atan2(z-43,abs(p.x));
        const width=mix(77,66,ramp(-.4,.65,flank));
        const waist=oval(100*flank,y-1034+.24*(z-43),width,72);
        const suit=min(briefs(p,true),max(min(1085-y,160-abs(p.x)),tank(p,'imogen')),-waist);
        const thigh=min(5-abs(y-706),abs(p.x)-1);
        const tab=min(6-abs(z-38-.11*(y-706)),y-706,905-y,abs(p.x)-120);
        return max(suit,thigh,tab);
    }
};

// The print follows the garment through bending and inversion. Use an
// integral repeat count around each leg and the torso to close the seam.
const prints={
    nova:`
        float legs=1.-smoothstep(735.,850.,p.y);
        vec2 axis=vec2(p.x-sign(p.x)*legs*(125.-.04*p.y),
                       p.z-mix(32.,-34.+.06*p.y,legs));
        float angle=atan(axis.x,axis.y)/6.2831853;
        vec2 uv=vec2(angle*(p.y<800.?16.:32.),p.y/23.);
        vec2 cell=fract(uv)-.5;
        float turn=mod(floor(uv.x)+floor(uv.y),2.)*2.-1.;
        vec2 q=mat2(.8,.6*turn,-.6*turn,.8)*cell;
        float stripe=max(abs(q.y)-.3, max(abs(q.x)-.37,abs(fract(q.x*4.+.5)-.5)*.25-.064));
        float ink=1.-smoothstep(-.018,.025+min(.19,fwidth(stripe)),stripe);
        ink*=.55+.45*smoothstep(0.,6.,abs(p.y-800.));
        ink*=.45+.55*smoothstep(0.,5.,abs(p.x)-18.+.18*abs(p.y-766.));
        diffuseColor.rgb*=1.-.33*ink;
        roughnessFactor=mix(roughnessFactor,.115,ink);
        diffuseColor.rgb*=1.-.14*(1.-smoothstep(0.,1.4,abs(p.y-946.-14.*smoothstep(35.,120.,abs(p.x)))));
    `,
    gigi:`
        float bib=step(1236.+.0018*p.x*p.x,p.y)*step(40.,p.z);
        float mesh=max(max(bib,step(1116.,p.y)*step(p.y,1127.)),step(70.,abs(p.x))*step(850.,p.y)*step(p.y,950.));
        float weave=.5+.5*cos(p.x*3.)*cos(p.y*3.);
        diffuseColor.rgb+=mesh*vec3(.047,.031,.026)*(.66+.34*weave);
    `,
    imogen:`
        vec2 uv=vec2(32.*atan(p.x,p.z-28.)/6.2831853,p.y/21.);
        uv.x+=.5*mod(floor(uv.y),2.);
        float d=length(fract(uv)-.5);
        float aa=clamp(fwidth(d),.01,.22);
        float jewel=step(780.,p.y)*(1.-smoothstep(.076-aa,.076+aa,d))*smoothstep(3.,7.,patternPos.w)
                    *min(1.,.092/aa);
        float flash=pow(abs(dot(normal,normalize(vec3(.4,.6,.75)))),12.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.76,.82),jewel);
        roughnessFactor=mix(roughnessFactor,.11,jewel);
        totalEmissiveRadiance+=vec3(.12+flash*.9)*jewel;
    `
};

function printedMaterial(cut,envMap) {
    const material=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,envMap,envMapIntensity:.85});
    material.customProgramCacheKey=()=>cut;
    material.onBeforeCompile=shader=>{
        shader.vertexShader='attribute vec4 pattern; varying vec4 patternPos;\n'+
            shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npatternPos=pattern;');
        shader.fragmentShader='varying vec4 patternPos;\n'+shader.fragmentShader.replace(
            '#include <normal_fragment_maps>',`#include <normal_fragment_maps>
            vec3 p=patternPos.xyz;
            ${prints[cut]}
            diffuseColor.rgb*=.64+.36*smoothstep(2.,3.5,patternPos.w);
            `);
    };
    return material;
}

// Shift cut lines along the surface, never the underlying skin. In the
// shoulder zone measure from each strap centre, at the gusset from x=0.
// Ease out towards the cups, waistband and the two independent legs.
function measureCloth(cut,{dx,dy},form,body) {
    const posed=new THREE.Vector3(),center=new THREE.Vector3(),rest=new THREE.Vector3();
    const {skeleton}=form.points[0].mesh;
    const chest=skeleton.getBoneByName('DEF-spine003');
    const chestSpace=chest.matrixWorld.clone().multiply(skeleton.boneInverses[skeleton.bones.indexOf(chest)]).invert();
    // The broad Nova neckline shares the front of the shoulder. When the
    // arm folds inward, allow its inner edge to follow the compressed panel.
    const inset=side=>{
        let total=0,count=0;
        form.points.forEach(({p},i)=>{
            if (p.y<=1290 || p.y>=1340 || p.z<=0 || side*p.x<=90 || side*p.x>=120) return;
            total+=side*(p.x-posed.copy(body.positions[i]).applyMatrix4(chestSpace).x*1000);
            count++;
        });
        return 33*ramp(17,42,total/max(1,count));
    };
    const neckline=cut==='nova'?[inset(-1),inset(1)]:null;
    const hip=skeleton.getBoneByName('DEF-spine');
    const hipSpace=hip.matrixWorld.clone().multiply(skeleton.boneInverses[skeleton.bones.indexOf(hip)]).invert();
    // The gusset slides over the thighs. Use a single pelvic centre line
    // between front and back instead of stretching each half with its leg.
    // Avoid the rear crease where a single vertex can follow one thigh.
    const anchors=[];
    const angle=p=>Math.atan2(p.z,900-p.y);
    if(cut!=='nova') {
        form.points.forEach(({p},id)=>{
            if(abs(p.x)>2 || p.y<740 || p.y>870 || (p.z< -10 && p.y<810)) return;
            const x=posed.copy(body.positions[id]).applyMatrix4(hipSpace).multiplyScalar(1000).x;
            anchors.push({angle:angle(p),x:THREE.MathUtils.clamp(x-p.x,-24,24),p,center:posed.clone()});
        });
        anchors.sort((a,b)=>a.angle-b.angle);
    }
    function gussetWidth(p) {
        const {z}=p, a0=angle(p);
        let i=1;
        while(i<anchors.length-1 && anchors[i].angle<a0) i++;
        const a=anchors[i-1],b=anchors[i];
        const t=THREE.MathUtils.clamp((a0-a.angle)/max(.001,b.angle-a.angle),0,1);
        const offset=mix(a.x,b.x,t);
        const lateral=posed.x-offset*(cut==='gigi' ? .45+.55*ramp(0,55,z) : 1);
        // A lifted thigh can point forward. Account for depth as well as width
        // above the gusset, where the panel flares out over the front.
        center.lerpVectors(a.center,b.center,t);
        rest.lerpVectors(a.p,b.p,t);
        const arc=posed.distanceTo(center)*abs(p.x)/max(1,p.distanceTo(rest));
        return mix(lateral,Math.sign(p.x)*max(.9*abs(p.x),arc),ramp(8,50,z));
    }
    // Measure shoulder lift once per side. The two sides of the top
    // slide together over the ribs as the strap is lifted.
    const lift=[0,0], counts=[0,0];
    if(cut==='gigi') form.points.forEach(({p},id)=>{
        if(p.y<1330 || p.y>1380 || abs(p.x)<75 || abs(p.x)>112 || abs(p.z)>55) return;
        const i=p.x>0?1:0;
        lift[i]+=body.positions[id].clone().applyMatrix4(chestSpace).y*1000-p.y;
        counts[i]++;
    });
    const shoulder=lift.map((v,i)=>THREE.MathUtils.clamp(v/max(1,counts[i]),-12,44));
    return (p,ids,w)=>{
        const {x,y,z}=p;
        if(y<650) return p;
        const local=a=>a[ids[0]]*w.x+a[ids[1]]*w.y+a[ids[2]]*w.z;
        const uv=p.clone(),side=Math.sign(x);
        if(y>1200) {
            const centre=cut==='nova'?(z<0?92*ramp(1250,1350,y):85):98;
            const distance=x-side*centre;
            const weight=ramp(1200,1280,y)*(1-ramp(35,75,abs(distance)));
            uv.x+=distance*(local(dx)-1)*weight;
            // The rear strap can slide across the shoulder blade. Follow the
            // chest when shoulder rotation carries the skin out onto the arm.
            posed.setScalar(0);
            for (let j=0;j<3;j++) posed.addScaledVector(body.positions[ids[j]],w.getComponent(j));
            const lateral=posed.applyMatrix4(chestSpace).x*1000;
            const slide=ramp(1220,1290,y)*ramp(0,40,-z)*ramp(10,32,abs(lateral)-abs(x));
            uv.x=mix(uv.x,lateral,.75*slide);
            if (neckline) uv.x+=side*neckline[side>0?1:0]*ramp(0,15,abs(x))*ramp(0,40,z)*ramp(1240,1310,y)*(1-ramp(50,90,abs(x)));
        } else if(y<920) {
            if(cut!=='nova' && y>715 && y<900 && abs(x)<119) {
                posed.setScalar(0);
                for(let j=0;j<3;j++) posed.addScaledVector(body.positions[ids[j]],w.getComponent(j));
                posed.applyMatrix4(hipSpace).multiplyScalar(1000);
                const weight=ramp(715,750,y)*(1-ramp(800,885,y))*(1-ramp(68,119,abs(x)));
                uv.x=mix(x,gussetWidth(p),weight);
            }
            if(cut==='imogen') uv.y+=(y-706)*(local(dy)-1)*(1-ramp(8,28,abs(y-706)));
        } else if(cut==='nova') {
            uv.y+=(y-1100)*(local(dy)-1)*(1-ramp(46,102,abs(y-1100)));
        }
        if(cut==='gigi' && y>715) {
            posed.setScalar(0);
            for(let j=0;j<3;j++) posed.addScaledVector(body.positions[ids[j]],w.getComponent(j));
            if(y<1030) {
                posed.applyMatrix4(hipSpace).multiplyScalar(1000);
                const back=1-ramp(-46,6,z);
                const waist=ramp(805,875,y)*(1-ramp(974,1030,y));
                const seat=back*ramp(765,814,y)*(1-ramp(900,990,y));
                const fit=max(seat,waist);
                uv.x=mix(uv.x,posed.x,fit);
                // A folded thigh can reach the same height as the belt.
                // Keep the cut on the hip side of that fold and ease into
                // the full pelvic correction as the skin descends.
                const rise=posed.y-y;
                const lift=rise>0 ? 17*Math.tanh(rise/30)*ramp(816,880,y) : rise;
                uv.y=y+lift*max(waist,seat*ramp(765,833,y));
                uv.z=mix(z,posed.z,waist*(1-.45*ramp(0,20,rise)));
            } else {
                posed.applyMatrix4(chestSpace).multiplyScalar(1000);
                const rise=mix(shoulder[0],shoulder[1],ramp(-98,98,x));
                const strap=ramp(1150,1230,y);
                uv.y=mix(y,posed.y,ramp(1030,1090,y)*(1-ramp(1250,1320,y)))
                    -rise*ramp(1030,1110,y)*(.46+.54*strap)*(1-ramp(1250,1320,y));
                const rear=.78*ramp(0,32,-z)*ramp(1150,1210,y)*(1-ramp(1240,1320,y))*(1-ramp(115,145,abs(x)));
                uv.x=mix(uv.x,posed.x,rear);
                if(abs(x)>125) uv.y=mix(uv.y,y,ramp(125,149,abs(x))*ramp(1140,1200,y));
            }
        }
        return uv;
    };
}

// Bridge the inner thigh crease in pelvic space, where the skin
// normals of opposing thighs can point in opposite directions.
function tensionGusset(geometry,form) {
    const {skeleton}=form.points[0].mesh;
    const hip=skeleton.getBoneByName('DEF-spine');
    const world=hip.matrixWorld.clone().multiply(skeleton.boneInverses[skeleton.bones.indexOf(hip)]);
    const local=world.clone().invert();
    const {position,pattern}=geometry.attributes;
    const p=new THREE.Vector3();
    for(let i=0;i<position.count;i++) {
        const y=pattern.getY(i),z=pattern.getZ(i);
        const weight=(1-ramp(768,800,y))*(1-ramp(22,65,abs(z+16)));
        if(!weight) continue;
        p.fromBufferAttribute(position,i).applyMatrix4(local);
        const depth=max(0,-p.z-.029);
        const fold=ramp(-.076,-.045,p.z)*ramp(.752,.775,p.y);
        p.z-=weight*fold*min(.016,depth);
        p.applyMatrix4(world);
        position.setXYZ(i,p.x,p.y,p.z);
    }
    geometry.computeBoundingSphere();
}

export function polewear(form,cut,envMap) {
    const material=printedMaterial(cut,envMap);
    material.userData.sticky=cut==='nova';
    const suit=new THREE.Group(), panels=[];
    suit.name=cut;
    function panel(field,offset) {
        const mesh=new THREE.Mesh(new THREE.BufferGeometry(),material);
        mesh.castShadow=true;
        suit.add(mesh);
        panels.push({mesh,field,lift:(p,d)=>{
            // Span the centre front with a little extra ease.
            const bridge=13*(1-ramp(0,55,abs(p.x)))*ramp(1135,1175,p.y)*(1-ramp(1220,1255,p.y))*ramp(83,122,p.z);
            return offset+bridge+.5*(1-ramp(0,3,d));
        }});
    }
    panel(cuts[cut],1.85);
    if(cut==='nova') panel(p=>wrap(p,1),3.1);
    let key;
    function update(poseKey) {
        if (key===poseKey) return;
        const body=form.sample();
        const coordinates=measureCloth(cut,fabricStrain(form,body),form,body);
        for(const {mesh,field,lift} of panels) {
            const layer=tailor(form,field,lift,{coordinates,bounds:p=>p.y>(cut==='nova'?60:650)});
            layer.fit(body);
            if(cut==='gigi') tensionGusset(layer.geometry,form);
            mesh.geometry.dispose();
            mesh.geometry=layer.geometry;
        }
        key=poseKey;
    }
    return {suit,material,update};
}
