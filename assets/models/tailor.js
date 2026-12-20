import * as THREE from '../../vendor/three/three.module.js';

// Work in bind-space millimetres. Weld the GLB's UV and material seams so
// the offset normals agree even at the boundary of the original sportswear.
const V = THREE.Vector3;
export function dressForm(meshes) {
    const points=[], faces=[], welded=new Map();
    for (const mesh of meshes) {
        const {index,attributes:{position}}=mesh.geometry;
        const ids=[];
        for (let i=0;i<position.count;i++) {
            const p=new V().fromBufferAttribute(position,i).multiplyScalar(1000);
            if (Math.abs(p.x)>205 || p.y>1430) continue;
            const key=p.toArray().map(n=>Math.round(n*1000)).join('/');
            if (!welded.has(key)) {
                welded.set(key,points.length);
                points.push({mesh,i,p});
            }
            ids[i]=welded.get(key);
        }
        for (let i=0;i<index.count;i+=3) {
            const face=[ids[index.getX(i)],ids[index.getX(i+1)],ids[index.getX(i+2)]];
            if (!face.includes(undefined)) faces.push(face);
        }
    }
    function sample() {
        const positions=points.map(({mesh,i})=>mesh.getVertexPosition(i,new V()).applyMatrix4(mesh.matrixWorld));
        const normals=points.map(()=>new V()), n=new V();
        for (const [a,b,c] of faces) {
            THREE.Triangle.getNormal(positions[a],positions[b],positions[c],n);
            normals[a].add(n); normals[b].add(n); normals[c].add(n);
        }
        normals.forEach(v=>v.normalize());
        // Compress only the offset at the gallery's 44 mm pole. Interpolate
        // the scale from the same vertices as the normals to avoid cracks.
        const compression=positions.map(p=>.23+.77*THREE.MathUtils.smoothstep(
            Math.hypot(p.x,p.z),.023,.043));
        return {positions,normals,compression};
    }
    return {points,faces,sample};
}

// Compare transverse and longitudinal distances on the same triangles in
// the bind pose and the displayed pose. Project each measuring axis onto
// the local skin plane so a rigid rotation contributes no apparent stretch.
export function fabricStrain(form,body) {
    const n=form.points.length;
    const dx=new Float32Array(n),dy=new Float32Array(n),area=new Float32Array(n);
    const {positions:p}=body;
    const u=new V(),v=new V(),a=new V(),b=new V(),tmp=new V();
    for(const ids of form.faces) {
        const [i,j,k]=ids;
        const origin=form.points[i].p;
        if(origin.y<590 || origin.y>1420) continue;
        u.subVectors(form.points[j].p,origin);
        v.subVectors(form.points[k].p,origin);
        a.subVectors(p[j],p[i]); b.subVectors(p[k],p[i]);
        const uu=u.lengthSq(),vv=v.lengthSq(),uv=u.dot(v);
        const weight=Math.sqrt(Math.max(0,uu*vv-uv*uv));
        if(weight<1e-5) continue;
        function stretch(axis) {
            const l=u[axis]*vv-v[axis]*uv,m=v[axis]*uu-u[axis]*uv;
            const rest=tmp.copy(u).multiplyScalar(l).addScaledVector(v,m).length();
            if(rest<.25*weight*weight) return 1;
            return THREE.MathUtils.clamp(tmp.copy(a).multiplyScalar(l).addScaledVector(b,m).length()*1000/rest,axis==='x' && origin.y>1200 ? .38 : .8,2.8);
        }
        const x=stretch('x'),y=stretch('y');
        for(const id of ids) {
            dx[id]+=x*weight; dy[id]+=y*weight; area[id]+=weight;
        }
    }
    for(let i=0;i<n;i++) {
        dx[i]=area[i]?dx[i]/area[i]:1;
        dy[i]=area[i]?dy[i]/area[i]:1;
    }
    return {dx,dy};
}

// A positive field is fabric. Subdivide only near the cut line, then clip
// the triangle against it. Store barycentric anchors, never nearest bones.
export function tailor(form, field, lift, {detail=6, bounds=()=>true, coordinates}={}) {
    const samples=[], index=[], coords=[], borders=[];
    function vertex(ids,w,p) {
        const uv=coordinates?coordinates(p,ids,w):p;
        return {ids,w,p,uv,d:field(uv)};
    }
    function along(a,b,t) {
        const p=a.p.clone().lerp(b.p,t);
        return vertex(a.ids,a.w.clone().lerp(b.w,t),p);
    }
    const lookup=new Map();
    function add(a) {
        const {x,y,z}=a.p;
        const key=Math.round(x*1000)+'/'+Math.round(y*1000)+'/'+Math.round(z*1000);
        if(lookup.has(key)) return lookup.get(key);
        lookup.set(key,samples.length);
        const i=samples.length;
        samples.push(a);
        coords.push(a.uv.x,a.uv.y,a.uv.z,Math.max(0,a.d));
        return i;
    }
    function cut(a,b,c) {
        // A short edge in the rest mesh can span much of the gusset after
        // a straddle. Clip at garment resolution even on those triangles.
        const size=Math.sqrt(Math.max(a.p.distanceToSquared(b.p),a.p.distanceToSquared(c.p),b.p.distanceToSquared(c.p)));
        const gusset=a.p.y>720 && a.p.y<860 && Math.abs(a.p.x)<85;
        const span=gusset ? Math.max(size,Math.sqrt(Math.max(a.uv.distanceToSquared(b.uv),
            a.uv.distanceToSquared(c.uv),b.uv.distanceToSquared(c.uv)))) : size;
        const hi=Math.max(a.d,b.d,c.d),lo=Math.min(a.d,b.d,c.d);
        if (hi < -span*1.8) return;
        if (size>detail*.4 && span>detail && lo<span*1.8) {
            const ab=along(a,b,.5),bc=along(b,c,.5),ca=along(c,a,.5);
            cut(a,ab,ca); cut(ab,b,bc); cut(ca,bc,c); cut(ab,bc,ca);
            return;
        }
        if (hi<=0) return;
        const poly=[],edge=[];
        const tri=[a,b,c];
        for(let i=0;i<3;i++) {
            const v=tri[i], next=tri[(i+1)%3];
            if (v.d>0) poly.push(add(v));
            if ((v.d>0)!==(next.d>0)) {
                    let end=along(v,next,v.d/(v.d-next.d));
                    if (gusset && Math.abs(end.d)>.08) {
                        let inside=v.d>0?v:next, outside=v.d>0?next:v;
                        for(let j=0;j<6;j++) {
                            if(end.d>0) inside=end; else outside=end;
                            end=along(inside,outside,.5);
                        }
                    }
                end.d=0;
                const id=add(end);
                poly.push(id);
                // The outside face winds from the leaving point to the entering one.
                edge[v.d>0?0:1]=id;
            }
        }
        for (let i=2;i<poly.length;i++) index.push(poly[0],poly[i-1],poly[i]);
        if (edge.length===2) borders.push(edge);
    }
    for(const ids of form.faces) {
        const points=ids.map(i=>form.points[i].p);
        if (!points.some(bounds)) continue;
        cut(...points.map((p,j)=>vertex(ids,new V().setComponent(j,1),p)));
    }
    const outer=samples.length;
    for(const [a,b] of borders) {
        const u=samples.length,v=u+1;
        samples.push(samples[a],samples[b]);
        for(const i of [a,b]) coords.push(...samples[i].uv.toArray(),0);
        index.push(b,a,u,b,u,v);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('pattern',new THREE.Float32BufferAttribute(coords,4));
    for (const name of ['position','normal'])
        geometry.setAttribute(name,new THREE.BufferAttribute(new Float32Array(samples.length*3),3));
    geometry.setIndex(index);
    const p=new V(),n=new V();
    function fit({positions,normals,compression}) {
        const {position,normal}=geometry.attributes;
        for(let k=0;k<samples.length;k++) {
            const {ids,w,p:rest,d}=samples[k];
            p.set(0,0,0); n.set(0,0,0);
            for(let j=0;j<3;j++) {
                p.addScaledVector(positions[ids[j]],w.getComponent(j));
                n.addScaledVector(normals[ids[j]],w.getComponent(j)*compression[ids[j]]);
            }
            // Linear interpolation of offset vertices keeps all subdivisions
            // on the same plane, including edges shared across detail levels.
            p.addScaledVector(n,.001*(k<outer?lift(rest,d):.05));
            n.normalize();
            position.setXYZ(k,p.x,p.y,p.z);
            normal.setXYZ(k,n.x,n.y,n.z);
        }
        // Keep the side of the hem distinct from the face of the cloth.
        for(let i=0;i<borders.length;i++) {
            const [a,b]=borders[i], u=outer+2*i;
            p.fromBufferAttribute(position,b).sub(n.fromBufferAttribute(position,a));
            n.fromBufferAttribute(normal,a).cross(p).normalize().negate();
            normal.setXYZ(u,n.x,n.y,n.z);
            normal.setXYZ(u+1,n.x,n.y,n.z);
        }
        position.needsUpdate=normal.needsUpdate=true;
        geometry.computeBoundingSphere();
    }
    return {geometry,fit};
}
