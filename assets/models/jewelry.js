import * as THREE from '../../vendor/three/three.module.js';

import { stageHeight } from '../stage.js';

const V=THREE.Vector3;
const down=new V(0,-1,0);

// Locate the chain on the neutral neck once. Each link follows the same
// triangle as the underlying skin even when the head turns or tilts.
function neckAnchors(body,count) {
    const {index,attributes:{position}}=body.geometry;
    const points=Array.from({length:position.count},(_,i)=>new V().fromBufferAttribute(position,i));
    const faces=[];
    for(let i=0;i<index.count;i+=3) {
        const ids=[0,1,2].map(j=>index.getX(i+j));
        if(ids.some(k=>Math.abs(points[k].y-1.405)<.035 && Math.abs(points[k].x)<.085))
            faces.push(ids);
    }
    const ray=new THREE.Ray(new V(0,1.406,.023)),hit=new V();
    return Array.from({length:count},(_,i)=>{
        const angle=i*2*Math.PI/count;
        ray.direction.set(Math.sin(angle),-.22*Math.cos(angle),Math.cos(angle)).normalize();
        let best=Infinity,anchor;
        for(const ids of faces) {
            const [a,b,c]=ids.map(k=>points[k]);
            if(!ray.intersectTriangle(a,b,c,false,hit)) continue;
            const distance=hit.distanceTo(ray.origin);
            if(distance>=best) continue;
            best=distance;
            const weights=THREE.Triangle.getBarycoord(hit,a,b,c,new V()).toArray();
            anchor=()=>ids.reduce((p,k,j)=>p.addScaledVector(body.getVertexPosition(k,new V()),weights[j]),new V())
                .applyMatrix4(body.matrixWorld);
        }
        return anchor;
    });
}

function crystalChoker(body,silver,crystal) {
    const count=64, anchors=neckAnchors(body,count);
    const group=new THREE.Group();
    group.name='Crystal Choker';
    const settings=new THREE.InstancedMesh(new THREE.BoxGeometry(.006,.008,.002),silver,count);
    const stones=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.0036,1),crystal,count+1);
    group.add(settings,stones);
    const matrix=new THREE.Matrix4();
    function fit() {
        const loop=anchors.map(sample=>sample());
        const centre=loop.reduce((c,p)=>c.add(p),new V()).divideScalar(count);
        for(let i=0;i<count;i++) {
            const a=loop[i], b=loop[(i+1)%count];
            const x=b.clone().sub(a).normalize();
            const p=a.clone().lerp(b,.5);
            const y=p.clone().sub(centre).cross(x).normalize();
            const z=x.clone().cross(y);
            matrix.makeBasis(x,y,z).setPosition(p.addScaledVector(z,.0016));
            settings.setMatrixAt(i,matrix.clone().scale(new V((a.distanceTo(b)+.0005)/.006,1,1)));
            matrix.setPosition(p.addScaledVector(z,.0014));
            stones.setMatrixAt(i,matrix.clone().scale(new V(a.distanceTo(b)/.0076,1,.75)));
            if(!i) {
                // A larger faceted centre stone just below the front row.
                p.copy(a).addScaledVector(y,-.007).addScaledVector(z,.004);
                stones.setMatrixAt(count,matrix.setPosition(p).scale(new V(1.35,1.65,1)));
            }
        }
        for(const mesh of group.children) {
            mesh.instanceMatrix.needsUpdate=true;
            mesh.computeBoundingSphere();
        }
    }
    return {group,fit};
}

// Bind the piercing between the front and back faces of the ear lobe.
function earAnchor(body,side) {
    const {index,attributes:{position}}=body.geometry;
    const origin=new V(side*.0775,1.489,.043);
    const faces=[-1,1].map(sign=>{
        const ray=new THREE.Ray(origin,new V(0,0,sign)), hit=new V();
        const a=new V(),b=new V(),c=new V();
        let best=Infinity,face;
        for(let i=0;i<index.count;i+=3) {
            a.fromBufferAttribute(position,index.getX(i));
            b.fromBufferAttribute(position,index.getX(i+1));
            c.fromBufferAttribute(position,index.getX(i+2));
            if(!ray.intersectTriangle(a,b,c,false,hit) || origin.distanceTo(hit)>=best) continue;
            best=origin.distanceTo(hit);
            const weights=THREE.Triangle.getBarycoord(hit,a,b,c,new V()).toArray();
            face=weights.map((weight,j)=>({id:index.getX(i+j),weight:weight*.5}));
        }
        return face;
    }).flat();
    return point=>{
        point.set(0,0,0);
        for(const {id,weight} of faces) point.addScaledVector(body.getVertexPosition(id,new V()),weight);
        point.applyMatrix4(body.matrixWorld);
    };
}

// Index nearby posed triangles once per ear. The padded cells include the
// wire thickness plus the space between neighbouring centreline samples.
function hoopClearance(surfaces,origin,{radius,tube}) {
    const margin=tube+.0003, reach=2*radius+margin;
    const cells=new Map(),cell=x=>Math.floor(x/.008),key=(x,y,z)=>x+32*y+1024*z;
    const box=new THREE.Box3(), nearest=new V();
    for(const {points,index} of surfaces) {
        for(let i=0;i<index.length;i+=3) {
            const a=points[index[i]],b=points[index[i+1]],c=points[index[i+2]];
            box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
            if(box.distanceToPoint(origin)>reach) continue;
            const face=new THREE.Triangle(a,b,c);
            box.expandByScalar(margin).min.sub(origin);
            box.max.sub(origin);
            for(let x=cell(box.min.x);x<=cell(box.max.x);x++)
                for(let y=cell(box.min.y);y<=cell(box.max.y);y++)
                    for(let z=cell(box.min.z);z<=cell(box.max.z);z++) {
                        const id=key(x,y,z);
                        if(!cells.has(id)) cells.set(id,[]);
                        cells.get(id).push(face);
                    }
        }
    }
    const p=new V(),samples=[];
    const count=Math.ceil(2*Math.PI*radius/.001);
    for(let i=0;i<count;i++) {
        const angle=i*2*Math.PI/count;
        const x=radius*Math.sin(angle),y=radius*(1-Math.cos(angle));
        samples.push({x,y,lobe:Math.hypot(x,y)<.0074});
    }
    return (width,fall)=>{
        let contacts=0;
        for(const {x,y,lobe} of samples) {
            p.copy(width).multiplyScalar(x).addScaledVector(fall,y);
            const faces=cells.get(key(cell(p.x),cell(p.y),cell(p.z)));
            p.add(origin);
            if(p.y<stageHeight+margin || p.x*p.x+p.z*p.z<(.022+margin)**2) contacts++;
            else if(!lobe && faces?.some(face=>face.closestPointToPoint(p,nearest).distanceToSquared(p)<margin*margin)) contacts++;
        }
        return contacts;
    };
}

function fitHoop(ring,origin,surfaces,width,fall) {
    const contacts=hoopClearance(surfaces,origin,ring.geometry.parameters);
    let best=Infinity;
    const x=new V(),y=new V(),z=new V();
    // Try the hanging orientation first, then pivot about the piercing.
    for(const rotation of swings) {
        x.copy(width).applyQuaternion(rotation);
        y.copy(fall).applyQuaternion(rotation);
        const hits=contacts(x,y);
        if(hits>=best) continue;
        best=hits;
        ring.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z.crossVectors(x,y)));
        ring.position.copy(y).multiplyScalar(ring.geometry.parameters.radius);
        if(!hits) break;
    }
}

const swings=[new THREE.Quaternion()];
for(let degrees=2;degrees<=24;degrees+=2) {
    // Turning around gravity preserves the vertical drop.
    for(const sign of [-1,1]) swings.push(new THREE.Quaternion().setFromAxisAngle(down,THREE.MathUtils.degToRad(sign*degrees)));
}
for(let degrees=5;degrees<=100;degrees+=5) {
    for(let i=0;i<32;i++) {
        const y=1-(2*i+1)/32,r=Math.sqrt(1-y*y),a=i*2.399963;
        const axis=new V(r*Math.cos(a),y,r*Math.sin(a));
        swings.push(new THREE.Quaternion().setFromAxisAngle(axis,THREE.MathUtils.degToRad(degrees)));
    }
}

export function createJewelry(rig,envMap=null) {
    const body=rig.torso.find(m=>m.material===rig.skin);
    const head=rig.bones['DEF-spine006'];
    const inverse=body.skeleton.boneInverses[body.skeleton.bones.indexOf(head)];
    const silver=new THREE.MeshStandardMaterial({color:0xf2f5ff,metalness:.93,roughness:.16,envMap});
    const crystal=new THREE.MeshStandardMaterial({color:0xf1faff,metalness:.48,roughness:.09,
        flatShading:true,envMap,envMapIntensity:1.55});
    const mini=new THREE.TorusGeometry(.008,.00165,12,40);
    const statement=new THREE.TorusGeometry(.031,.0016,12,72);
    const ears=[-1,1].map(side=>{
        const group=new THREE.Group();
        group.name='Hoop '+(side>0?'L':'R');
        const ring=new THREE.Mesh(mini,silver);
        group.add(ring);
        group.visible=false;
        rig.character.add(group);
        return {side,group,ring,piercing:earAnchor(body,side)};
    });
    let choker;
    return (style,necklace)=>{
        const transform=head.matrixWorld.clone().multiply(inverse);
        const surfaces=style==='none' ? [] : rig.torso.map(mesh=>({
            points:Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>
                mesh.getVertexPosition(i,new V()).applyMatrix4(mesh.matrixWorld)),
            index:mesh.geometry.index.array
        }));
        for(const {side,group,ring,piercing} of ears) {
            group.visible=style!=='none';
            if(!group.visible) continue;
            const large=style==='statement';
            ring.geometry=large?statement:mini;
            piercing(group.position);
            const out=new V(side,0,0).transformDirection(transform);
            const chin=down.clone().transformDirection(transform);
            const tilt=chin.dot(down);
            // Hang vertically until the cheek or inverted ear limits the swing.
            const stop=THREE.MathUtils.lerp(.85,-.22,THREE.MathUtils.smoothstep(tilt,-.45,.94));
            const fall=down.clone().addScaledVector(out,Math.max(0,Math.min(stop,1.04-out.y)-down.dot(out)));
            // On the upper ear of a sideways head the hoop rests toward the jaw.
            fall.addScaledVector(chin,THREE.MathUtils.smoothstep(out.y,.8,1)).normalize();
            const width=out.clone().cross(fall);
            const forward=new V(0,0,1).transformDirection(transform);
            if(width.lengthSq()<1e-8) width.copy(forward);
            width.normalize();
            // Roll the inverted ring away from the back of the ear.
            const twist=Math.min(0,forward.y)*side*THREE.MathUtils.smoothstep(-tilt,0,.8);
            width.applyAxisAngle(fall,twist);
            fitHoop(ring,group.position,surfaces,width,fall);
        }
        if(necklace && !choker) {
            choker=crystalChoker(body,silver,crystal);
            rig.character.add(choker.group);
        }
        if(choker) choker.group.visible=necklace;
        if(necklace) choker.fit();
    };
}
