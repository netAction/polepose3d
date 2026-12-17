import * as THREE from '../../vendor/three/three.module.js';

// Pattern making uses millimetres, Y up, Z forward. The same fitter runs
// in the viewer and in the Blender build via wine-export.mjs.
const V = THREE.Vector3;
const rad = Math.PI / 180;
const smooth = (a,b,t) => THREE.MathUtils.smoothstep(t,a,b);
const mix = THREE.MathUtils.lerp;
const at = (p, t) => p[0].clone().lerp(p[1],t);
const thickness = 1.8;

// Index only the torso and hip area. Rays start inside the torso so a
// nearby hand or the upper arm cannot replace the first surface hit.
function surface(vertices, faces) {
    function split(items) {
        const box = new THREE.Box3();
        for (const {a,b,c} of items) box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
        if (items.length <= 8) return { box, items };
        const d = box.getSize(new V());
        const k = d.x > d.y && d.x > d.z ? 'x' : d.y > d.z ? 'y' : 'z';
        items.sort((a,b) => a.centre[k]-b.centre[k]);
        const i = items.length >> 1;
        return { box, left: split(items.slice(0,i)), right: split(items.slice(i)) };
    }
    const root = split(faces.map(ids => {
        const tri = new THREE.Triangle(...ids.map(i=>vertices[i]));
        tri.ids = ids;
        tri.centre = tri.getMidpoint(new V());
        tri.normal = tri.getNormal(new V());
        return tri;
    }));
    const temp = new V(), nearest = new V();
    function hit(origin, direction) {
        const ray = new THREE.Ray(origin,direction.normalize());
        let target, distance = Infinity;
        function visit(node) {
            if (!ray.intersectsBox(node.box)) return;
            if (!node.items) { visit(node.left); visit(node.right); return; }
            for (const tri of node.items) {
                if (!ray.intersectTriangle(tri.a,tri.b,tri.c,false,temp)) continue;
                const d = temp.distanceToSquared(origin);
                if (d < distance) { target = tri; distance = d; nearest.copy(temp); }
            }
        }
        visit(root);
        if (!target) throw new Error('Pattern missed torso at '+origin.toArray()+' / '+direction.toArray());
        return { ids: target.ids, weights: target.getBarycoord(nearest,new V()).toArray(), rest: nearest.clone() };
    }
    // Project the outer surface away from nearby skin after smoothing.
    function separate(p, margin) {
        let best = 12*12, face;
        function visit(node) {
            if (node.box.clampPoint(p,temp).distanceToSquared(p) > best) return;
            if (!node.items) { visit(node.left); visit(node.right); return; }
            for (const tri of node.items) {
                tri.closestPointToPoint(p,temp);
                const d = temp.distanceToSquared(p);
                if (d < best) { best = d; face = tri; nearest.copy(temp); }
            }
        }
        visit(root);
        if (!face) return;
        temp.subVectors(p,nearest);
        if (temp.dot(face.normal) < 0 || best < 1e-10) p.copy(nearest).addScaledVector(face.normal,margin);
        else if (best < margin*margin) p.copy(nearest).addScaledVector(temp,margin/Math.sqrt(best));
    }
    function cuts(a,b) {
        const d=temp.subVectors(b,a).length();
        const ray=new THREE.Ray(a,temp.clone().normalize());
        function check(node) {
            if(!ray.intersectsBox(node.box)) return false;
            if(!node.items)return check(node.left)||check(node.right);
            return node.items.some(t=>ray.intersectTriangle(t.a,t.b,t.c,false,temp)&&temp.distanceTo(a)<d);
        }
        return check(root);
    }
    return { hit, separate, cuts };
}

export function winePattern(rest, triangles) {
    const faces = triangles.filter(ids => ids.every(i => {
        const p = rest[i];
        return p.y > 635 && p.y < 1440 && Math.abs(p.x)<210;
    }));
    const {hit} = surface(rest,faces);
    const around = (angle,y) => hit(new V(0,y,18),new V(Math.sin(angle*rad),0,Math.cos(angle*rad)));
    const waist = a => mix(mix(852,887,smooth(60,125,Math.abs(a))),961,
        1-Math.pow(1-Math.abs(Math.sin(a*rad)),1.6));
    const pieces = [];
    function panel(name, cols, rows, point, lift=3.9, loop=false) {
        const grid = [];
        for (let j=0; j<=rows; j++) {
            const row = [];
            for (let i=0; i<(loop?cols:cols+1); i++) row.push(point(2*i/cols-1,j/rows));
            grid.push(row);
        }
        pieces.push({name,grid,lift,loop});
    }
    // Single wraparound upper panel. Lower edge curves upwards under
    // each cup. The back is a narrow band below the crossed straps.
    panel('Bust',192,20,(u,v)=>{
        const a = Math.abs(u)*180;
        const side = smooth(43,83,a);
        const hem = mix(1158+15*Math.sin(Math.min(1,a/78)*Math.PI),1132,side);
        const neckline = mix(1228+39*Math.sin(Math.min(1,a/79)*Math.PI),1162,side);
        return around(u*180,mix(hem,neckline,v));
    },4.85,true);
    for (const sign of [-1,1]) {
        panel('Shoulder'+sign,6,92,(u,t)=>{
            const step = t*92;
            const y = step < 13 ? mix(1240,1310,step/13) : mix(1310,1146,(step-54)/38);
            const x = sign*(step < 54 ? 96 : mix(96,-91,(step-54)/38)) + 11*u;
            if (step < 13 || step > 54) return hit(new V(x,y,0),new V(0,0,step<13?1:-1));
            const a = Math.PI*(step-13)/41;
            return hit(new V(x,1310,0),new V(0,Math.sin(a),Math.cos(a)));
        },sign===1?4.7:4);
        panel('Cross'+sign,8,66,(u,v)=>{
            const t = 2*v-1, a = sign*t*(t<0?37:56) + u*6.4;
            const start = waist(a)-3;
            const y = t<0 ? mix(1022,start,-t) : mix(1022,1175,t);
            return around(a,y);
        },sign===1?5.5:4);
    }
    panel('Hip band',180,4,(u,v)=>{
        const a = u*180;
        const height = waist(a)+16*(v-.5);
        // Allow the sides to slide up towards the waist if a flexed
        // thigh closes the space between the leg and the torso.
        const side = Math.min(Math.abs(a),180-Math.abs(a));
        const rise = 94*smooth(43,75,side);
        return {...around(a,height), high:around(a,height+rise)};
    },6.1,true);
    // Continuous front, gusset and rear. Construct rows from a centre
    // line, without borrowing moving thigh vertices as width anchors.
    const strip = [];
    for (let j=0; j<=80; j++) {
        const a = (j/80-.5)*Math.PI;
        const mid = hit(new V(0,852,0),new V(0,-Math.cos(a),Math.sin(a)));
        const y = mid.rest.y;
        const h = Math.max(0,y-766), tail = Math.max(0,y-844);
        const gusset = 10 + 9*smooth(-15,55,mid.rest.z);
        const half = mix(gusset+.0048*tail*tail,19+.086*h+.00132*h*h,smooth(15,55,mid.rest.z));
        strip.push({mid,half});
    }
    // Extend into the rising waistband at both ends.
    for (let j=1; j<=8; j++) {
        const t = j/8;
        strip.unshift({mid:around(180,852+35*t),half:mix(10.3,20,t)});
    }
    panel('Gusset',12,strip.length-1,(u,t)=>{
        const j = Math.round(t*(strip.length-1)), {mid}=strip[j];
        // Ease the back into the existing crease. Use rest coordinates so
        // the taper stays on the same fabric even in an inverted split.
        const tuck = (1-smooth(840,884,mid.rest.y))*(1-smooth(-55,-18,mid.rest.z));
        const half = mix(strip[j].half,3.8,tuck);
        const end = smooth(0,1,Math.max(1-j/12,1-(strip.length-1-j)/12));
        const angle = Math.atan2(half*u,Math.abs(mid.rest.z-18))/rad;
        const a = j<12 ? 180-angle : angle;
        const y = mid.rest.y + end*(waist(a)-(j<12?887:852));
        const anchor = end ? around(a,y) : mid;
        return {...anchor,offset:(1-end)*half*u, half, tuck};
    },4.9);
    return {pieces,faces};
}

export function fitWine(pattern,vertices) {
    const {faces,pieces} = pattern;
    const {separate,cuts} = surface(vertices,faces);
    const normals = vertices.map(()=>new V());
    const tmp = new V();
    for (const [a,b,c] of faces) {
        THREE.Triangle.getNormal(vertices[a],vertices[b],vertices[c],tmp);
        normals[a].add(tmp); normals[b].add(tmp); normals[c].add(tmp);
    }
    function sample(anchor, lift) {
        const p = new V(), n = new V();
        anchor.ids.forEach((id,i)=>{
            p.addScaledVector(vertices[id],anchor.weights[i]);
            n.addScaledVector(normals[id],anchor.weights[i]);
        });
        return p.addScaledVector(n.normalize(),lift);
    }
    const hip = pieces.find(p=>p.name==='Hip band').grid[2];
    const across = sample(hip[135],0).sub(sample(hip[45],0)).normalize();
    const positions = [], indices = [[],[],[]], ranges = [];
    for (const {name,grid,lift,loop} of pieces) {
        const rows=grid.length, cols=grid[0].length, start=positions.length;
        const gusset = name==='Gusset';
        // Keep clearance for the inner shell when it rounds the pelvis.
        const lifts = grid.map(row => gusset ? mix(lift,thickness+1.65,row[0].tuck) : lift);
        let cloth = grid.map((row,j)=>row.map(anchor=>{
            const p = sample(anchor,lifts[j]);
            if (anchor.offset) p.addScaledVector(across,anchor.offset);
            return p;
        }));
        if (name==='Hip band') {
            for (const start of [0,cols/2]) {
                const end = start+cols/2;
                const blocked = cloth.some(row=>{
                    const hits = [];
                    for(let i=start+1;i<end;i++) if(cuts(row[i-1],row[i])) hits.push(i);
                    return hits.length>1 && hits.at(-1)-hits[0]>8;
                });
                if (blocked) {
                    cloth.forEach((row,j)=>{
                        for(let i=start;i<end;i++) row[i]=sample(grid[j][i].high,lift);
                    });
                }
            }
        }
        // A tensioned chord between the supported left and right sides.
        // Leave the central fabric free of all sternum skin weights.
        const span = (cols/2)-20;
        const up = name!=='Bust' ? null : cloth.at(-1)[span].clone().sub(cloth[0][span])
            .add(cloth.at(-1)[cols-span]).sub(cloth[0][cols-span]).normalize();
        function tension() {
            for (let j=0;j<rows;j++) {
                const row = cloth[j];
                if (name==='Bust') {
                    const ends = [row[span],row[cols-span]];
                    for (let i=span+1;i<cols-span;i++) {
                        const t = (i-span)/(cols-2*span);
                        const dip=(8+17*j/(rows-1))*(1-smooth(0,.5,Math.abs(t-.5)));
                        const chord=at(ends,t).addScaledVector(up,-dip);
                        row[i].lerp(chord,smooth(0,.15,Math.min(t,1-t)));
                    }
                }
                if (gusset) {
                    const mid = (cols-1)/2;
                    const width = grid[j][mid].half;
                    // Bridge concave folds under the pelvis without pinching
                    // the centre of the fabric into the skin.
                    if (grid[j][mid].rest.y<780) {
                        const ends=[row[0],row[cols-1]];
                        const bridge=.6*(1-grid[j][mid].tuck);
                        for (let i=1;i<cols-1;i++) row[i].lerp(at(ends,i/(cols-1)),bridge);
                    }
                    // Constrain the transverse arc length on both halves.
                    // The sloped ends flare out into the waistband.
                    const extra = Math.max(0,1-j/12,1-(rows-1-j)/12);
                    for (const dir of [-1,1]) {
                        let prev = row[mid], dist=0;
                        for (let k=1;k<=mid;k++) {
                            const p=row[mid+dir*k];
                            dist += p.distanceTo(prev);
                            prev=p;
                        }
                        const f = width*(1+extra*extra*.78)/dist;
                        for (let k=1;k<=mid;k++) {
                            const p=row[mid+dir*k];
                            p.sub(row[mid]).multiplyScalar(f).add(row[mid]);
                        }
                    }
                }
            }
        }
        tension();
        for (let pass=0;pass<(gusset?12:6);pass++) {
            cloth = cloth.map((row,j)=>row.map((p,i)=>{
                const q = p.clone();
                if (j>0 && j<rows-1)
                    q.lerp(tmp.addVectors(cloth[j-1][i],cloth[j+1][i]).multiplyScalar(.5),.34);
                if (loop || i>0 && i<cols-1)
                    q.addScaledVector(tmp.addVectors(row[(i+1)%cols],row[(i-1+cols)%cols]).multiplyScalar(.5).sub(p),.32);
                return q;
            }));
            tension();
            for (let j=0;j<rows;j++) for (const p of cloth[j]) separate(p,lifts[j]-.4);
        }
        if (gusset) tension();
        const outer = cloth.flat();
        positions.push(...outer);
        const inside=start+outer.length;
        const ns=outer.map(()=>new V());
        const edges=[];
        function quad(mat,a,b,c,d) {
            indices[mat].push(a,b,c, a,c,d);
        }
        // Wind every panel outwards, including the two mirrored straps.
        const i0 = Math.floor(rows/2)*cols + Math.floor(cols/2);
        const outward = sample(grid.flat()[i0],1).sub(sample(grid.flat()[i0],0));
        const flip = THREE.Triangle.getNormal(outer[i0],outer[i0+1],outer[i0+cols],tmp).dot(outward)<0;
        for (let j=0;j<rows-1;j++) for (let i=0;i<cols-(loop?0:1);i++) {
            const a = i+j*cols, b = (i+1)%cols+j*cols, c=b+cols, d=a+cols;
            const border = loop ? (j===0||j===rows-2) : (i===0||i===cols-2);
            const buckle = name.startsWith('Shoulder') && (j===9||j===11);
            const mat = buckle?2:border?1:0;
            const ring = flip ? [a,d,c,b] : [a,b,c,d];
            quad(mat,...ring.map(v=>v+start));
            quad(1,...ring.map(v=>v+inside).reverse());
            for (let k=0;k<4;k++) {
                const v = ring[k], next = ring[(k+1)%4], last = ring[(k+3)%4];
                ns[v].add(THREE.Triangle.getNormal(outer[v],outer[next],outer[last],tmp));
            }
            if (!j) edges.push([a,b]);
            if (j===rows-2) edges.push([c,d]);
            if (!loop && !i) edges.push([d,a]);
            if (!loop && i===cols-2) edges.push([b,c]);
        }
        outer.forEach((p,i)=>positions.push(p.clone().addScaledVector(ns[i].normalize(),-thickness)));
        for (const [a,b] of edges) {
            const u=flip?b:a, v=flip?a:b;
            quad(1,start+v,start+u,inside+u,inside+v);
        }
        ranges.push({name,start,rows,cols});
    }
    // Brass eyelet resting on the crossover, oriented in the fabric plane.
    const cross = ranges.find(r=>r.name==='Cross1');
    const k = cross.start + (cross.rows*cross.cols-1)/2;
    const axis = positions[k+1].clone().sub(positions[k-1]).normalize();
    const normal = axis.clone().cross(positions[k+cross.cols].clone().sub(positions[k-cross.cols])).normalize();
    const centre = positions[k].clone().addScaledVector(normal,1.3);
    const ring = new THREE.TorusGeometry(10.5,1.9,8,36);
    const rotation = new THREE.Quaternion().setFromUnitVectors(new V(0,0,1),normal);
    const start = positions.length;
    for (let i=0;i<36;i++) for (let j=0;j<8;j++) {
        positions.push(new V().fromBufferAttribute(ring.attributes.position,j*37+i).applyQuaternion(rotation).add(centre));
        const a=start+i*8, b=start+(i+1)%36*8, t=(j+1)%8;
        indices[2].push(a+j,b+j,b+t, a+j,b+t,a+t);
    }
    ring.dispose();
    ranges.push({name:'Eyelet',start,rows:36,cols:8,solid:true});
    return {positions,indices,ranges};
}

export function patternForMeshes(meshes) {
    const rest = [], triangles = [];
    for (const mesh of meshes) {
        const {attributes:{position},index} = mesh.geometry;
        const base = rest.length;
        for (let i=0;i<position.count;i++) rest.push(new V().fromBufferAttribute(position,i).multiplyScalar(1000));
        for (let i=0;i<index.count;i+=3)
            triangles.push([0,1,2].map(k=>base+index.getX(i+k)));
    }
    return winePattern(rest,triangles);
}

export function fitMeshes(pattern, meshes) {
    const vertices = [];
    for (const mesh of meshes) {
        for (let i=0; i<mesh.geometry.attributes.position.count; i++) {
            const p = mesh.getVertexPosition(i,new V()).applyMatrix4(mesh.matrixWorld);
            vertices.push(p.multiplyScalar(1000));
        }
    }
    return fitWine(pattern,vertices);
}

export function wineSuit(meshes) {
    const pattern = patternForMeshes(meshes);
    const materials = [
        new THREE.MeshStandardMaterial({color:new THREE.Color(.295,.008,.049),roughness:.32,metalness:.26}),
        new THREE.MeshStandardMaterial({color:new THREE.Color(.185,.004,.027),roughness:.39,metalness:.23}),
        new THREE.MeshStandardMaterial({color:new THREE.Color(.83,.43,.12),roughness:.27,metalness:.55})
    ];
    const suit = new THREE.Mesh(new THREE.BufferGeometry(),materials);
    suit.name='Metallic Wine';
    suit.castShadow=true;
    const cache=new Map();
    function update(frame) {
        if (!cache.has(frame)) {
            const {positions,indices} = fitMeshes(pattern,meshes);
            const g=new THREE.BufferGeometry();
            g.setFromPoints(positions.map(p=>p.multiplyScalar(.001)));
            g.setIndex(indices.flat());
            let offset=0;
            indices.forEach((a,i)=>{g.addGroup(offset,a.length,i);offset+=a.length;});
            g.computeVertexNormals();
            cache.set(frame,g);
        }
        suit.geometry=cache.get(frame);
    }
    return {suit,update};
}
