import * as THREE from '../../vendor/three/three.module.js';

// Pattern coordinates in millimetres. Y up, Z forward.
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
    return {hit,separate};
}

export function winePattern(rest, triangles) {
    const faces = triangles.filter(ids => ids.every(i => {
        const p = rest[i];
        return p.y > 635 && p.y < 1440 && Math.abs(p.x)<210;
    }));
    const {hit} = surface(rest,faces);
    const around = (angle,y) => hit(new V(0,y,18),new V(Math.sin(angle*rad),0,Math.cos(angle*rad)));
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
    // Heartbreak: each cup tapers to its own outer wing. The centre is
    // open except for two narrow laces running to the opposite neckline.
    const front=(x,y)=>hit(new V(x,y,18),new V(0,0,1));
    function ribbon(name,steps,width,path,lift) {
        panel(name,4,steps,(_,t)=>path(t),lift);
        pieces.at(-1).width=width;
    }
    ribbon('Back',68,9,t=>around(95+170*t,1147),3.7);
    for(const s of [-1,1]) {
        const inner=v=>11+32*v**2.15+8*smooth(.25,.55,v)*(1-smooth(.6,1,v));
        panel('Cup'+s,40,26,(u,v)=>{
            const a=mix(inner(v),97,(u+1)/2);
            const side=smooth(47,97,a);
            const hem=mix(1151+14*smooth(10,36,a),1143,side);
            return around(s*a,mix(hem,mix(1263,1151,side),v));
        },4.1);
        // Straps continue over the shoulder and cross down to the opposite hip.
        ribbon('Shoulder'+s,112,8.5,t=>{
            const j=t*112;
            if(j<12) return front(s*88,mix(1253,1308,j/12));
            if(j<=46) {
                const a=(j-12)*Math.PI/34;
                return hit(new V(s*88,1308,0),new V(0,Math.sin(a),Math.cos(a)));
            }
            if(j<=82) return hit(new V(s*mix(88,-47,(j-46)/36),mix(1308,1118,(j-46)/36),0),new V(0,0,-1));
            return around(-s*mix(144,94,(j-82)/30),mix(1118,958,(j-82)/30));
        },s===1?5.7:3.7);
        ribbon('Neckline'+s,28,7,t=>front(s*mix(-31,88,t),mix(1181,1257,t)),s===1?6.3:4.3);
        ribbon('Cross'+s,46,7.5,t=>front(s*mix(-30,27,t),mix(933,1159,t)),s===1?5.8:3.8);
        for(const upper of [false,true]) {
            ribbon((upper?'High hip':'Low hip')+s,58,upper?10:8,t=>{
                const angle=mix(upper?41:22,upper?157:158,t);
                const rise=Math.sin(t*Math.PI);
                const y=upper?mix(940,939,t)+48*rise:mix(858,923,t)+45*rise;
                const anchor=around(s*angle,y);
                anchor.raised=around(s*angle,y+(upper?28:55)*rise);
                return anchor;
            },4.4);
        }
    }
    // Continuous front, gusset and rear. Construct rows from a centre
    // line, without borrowing moving thigh vertices as width anchors.
    const strip = [];
    for (let j=10; j<=80; j++) {
        const a = (j/80-.5)*Math.PI;
        const mid = hit(new V(0,852,0),new V(0,-Math.cos(a),Math.sin(a)));
        const y = mid.rest.y;
        const h = Math.max(0,y-766), tail = Math.max(0,y-844);
        const gusset = 10 + 9*smooth(-15,55,mid.rest.z);
        const half = mix(gusset+.0048*tail*tail,19+.086*h+.00132*h*h,smooth(15,55,mid.rest.z));
        const ease=5*smooth(-38,-8,mid.rest.z)*(1-smooth(26,69,mid.rest.z));
        strip.push({mid,half:half+ease});
    }
    // The lower arc and the upper scoop share the last three rows.
    // Leave the front panel and the narrow part of the string unchanged.
    const rearRows=22;
    for(let j=1;j<=rearRows;j++) {
        const theta=Math.min(j/(rearRows-3),1)*Math.PI/2;
        const height=815+87*(1-(1-Math.sin(theta))**1.25)+5*Math.max(0,j-rearRows+3);
        const half=3.8+52*(1-Math.cos(theta))**.87;
        strip.unshift({mid:around(180,height),half});
    }
    for(let j=1;j<=12;j++) {
        const t=j/12;
        strip.push({mid:around(0,852+87*t),half:mix(36,101,t)});
    }
    panel('Gusset',24,strip.length-1,(u,t)=>{
        const j=Math.round(t*(strip.length-1)), {mid}=strip[j];
        const tuck=(1-smooth(815,847,mid.rest.y))*(1-smooth(-55,-18,mid.rest.z));
        const half=j<rearRows?strip[j].half:mix(strip[j].half,3.8,tuck);
        const end=smooth(0,1,Math.max(1-j/rearRows,1-(strip.length-1-j)/12));
        const rear=j<rearRows;
        const a=rear?180-28*u:48*u;
        const y=mid.rest.y+Math.pow(end,.65)*(rear?(13+17*smooth(0,3,3-j))*u*u:9*u*u-32*(1-smooth(.06,.3,Math.abs(u))));
        const anchor=end?around(a,y):mid;
        return {...anchor,offset:(1-end)*half*u, half, tuck};
    },4.9);
    // Sew ribbons to the already fitted panels, including in deep folds.
    const order=p=>!p.width?0:p.name.startsWith('Shoulder')?2:1;
    pieces.sort((a,b)=>order(a)-order(b));
    // Each side can slide up independently when the thigh approaches the waist.
    const probes=[-1,1].map(s=>[around(s*90,980),around(s*90,850),
        hit(new V(s*98,690,0),new V(s,0,0))]);
    return {pieces,faces,probes};
}

export function fitWine(pattern,vertices) {
    const {faces,pieces} = pattern;
    const {separate} = surface(vertices,faces);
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
    const hip=pieces.filter(p=>p.name.startsWith('High hip'));
    const across=sample(hip[1].grid[23][2],0).sub(sample(hip[0].grid[23][2],0)).normalize();
    const flex=pattern.probes.map(probe=>{
        const [waist,hip,leg]=probe.map(anchor=>sample(anchor,0));
        return smooth(.25,1.35,leg.sub(hip).angleTo(hip.sub(waist)));
    });
    const positions = [], indices = [[],[],[]], ranges = [];
    for (const {name,grid,lift,loop,width} of pieces) {
        const rows=grid.length, cols=grid[0].length, start=positions.length;
        const gusset = name==='Gusset';
        // Keep clearance for the inner shell when it rounds the pelvis.
        const lifts = grid.map(row => gusset ? mix(lift,thickness+2.1,row[0].tuck) : lift);
        let cloth = grid.map((row,j)=>row.map(anchor=>{
            const p = sample(anchor,lifts[j]);
            if (anchor.raised) p.lerp(sample(anchor.raised,lifts[j]),flex[name.endsWith('-1')?0:1]);
            if (anchor.offset) p.addScaledVector(across,anchor.offset);
            return p;
        }));
        // Parallel edges follow the centreline. A lifted shoulder can
        // change its length but cannot pull the strap sideways.
        const midCol=(cols-1)/2;
        const centres=cloth.map(row=>row[midCol]);
        if(width) {
            function sew(end,panel,row,col) {
                const r=ranges.find(r=>r.name===panel);
                const target=positions[r.start+row*r.cols+col];
                const delta=target.clone().sub(centres[end]);
                for(let i=0;i<rows;i++) centres[i].addScaledVector(delta,1-smooth(0,10,Math.abs(i-end)));
            }
            const s=name.endsWith('-1')?-1:1;
            const cup='Cup'+s;
            const last=pieces.find(p=>p.name==='Gusset').grid.length-1;
            if(name==='Back') {
                sew(0,'Cup1',13,39);
                sew(rows-1,'Cup-1',13,39);
            } else if(name.startsWith('Neckline')) {
                sew(0,'Cup'+(-s),7,1);
                sew(rows-1,cup,25,1);
            } else if(name.startsWith('Cross')) {
                sew(0,'Gusset',last-1,12-s*4);
                sew(rows-1,cup,2,1);
            } else if(name.startsWith('Shoulder')) {
                sew(0,cup,25,1);
                sew(rows-1,'High hip'+(-s),23,2);
            } else {
                const upper=name.startsWith('High');
                sew(0,'Gusset',last-(upper?1:10),12+s*10);
                // Continue the upper rim and lower arc in their fitted directions.
                const rear=ranges.find(r=>r.name==='Gusset');
                const edge=(row,col)=>positions[rear.start+row*rear.cols+12+s*col];
                const tangent=upper?edge(0,12).clone().sub(edge(0,9)):edge(3,12).clone().sub(edge(5,12));
                const tip=edge(upper?0:3,12);
                const up=edge(0,12).clone().sub(edge(3,12)).normalize();
                const join=tip.clone().addScaledVector(up,(upper?-1:1)*width*.5);
                // Blend into the existing hip path with matching tangents at
                // both ends. Overlap the seam slightly to hide the lining.
                tangent.normalize();
                join.addScaledVector(tangent,-4);
                const end=rows-1, span=13, far=centres[end-span];
                const reach=join.distanceTo(far)/3;
                const d=centres[end-span-1].clone().sub(far).normalize();
                const curve=new THREE.CubicBezierCurve3(join,join.clone().addScaledVector(tangent,reach),
                    far.clone().addScaledVector(d,-reach),far);
                for(let k=0;k<span;k++) curve.getPoint(k/span,centres[end-k]);
            }
        }
        if(width) {
            // Relax only along the strap. Keep both seam points pinned.
            for(let pass=0;pass<8;pass++) {
                const prev=centres.map(v=>v.clone());
                for(let j=1;j<rows-1;j++)
                    centres[j].lerp(tmp.addVectors(prev[j-1],prev[j+1]).multiplyScalar(.5),.55);
            }
        }
        const out=width?grid.map(row=>sample(row[midCol],1).sub(sample(row[midCol],0))):null;
        // Use the fitted centre seam as the longitudinal axis. Skinning can
        // otherwise flatten one half of the scoop during an inverted split.
        const up=gusset?centres[0].clone().sub(centres[14]).normalize():null;
        function tension(zone) {
            for(let j=0;j<rows;j++) {
                if(zone && !zone[j]) continue;
                const row=cloth[j];
                if(width) {
                    const tangent=centres[Math.min(rows-1,j+2)].clone().sub(centres[Math.max(0,j-2)]);
                    const axis=tangent.cross(out[j]).normalize();
                    row[midCol].lerp(centres[j],1-smooth(0,5,Math.min(j,rows-1-j)));
                    for(let i=0;i<cols;i++) if(i!==midCol)
                        row[i].copy(row[midCol]).addScaledVector(axis,width*(i/(cols-1)-.5));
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
                    if(j<18) {
                        const blend=1-smooth(5,18,j);
                        const depth=(13+17*(1-smooth(0,3,j)))*smooth(0,53,width);
                        for(let i=0;i<cols;i++) {
                            const u=Math.abs(i-mid)/mid;
                            const rise=depth*u*u*(1.7-.7*u);
                            const actual=tmp.subVectors(row[i],row[mid]).dot(up);
                            row[i].addScaledVector(up,(rise-actual)*blend);
                        }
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
                        const f = width*(1+extra*extra*.12)/dist;
                        for (let k=1;k<=mid;k++) {
                            const p=row[mid+dir*k];
                            p.sub(row[mid]).multiplyScalar(f).add(row[mid]);
                        }
                    }
                    // A folded ribbon can retain its arc length while both
                    // edges collapse onto each other. Keep the centre fixed.
                    if (grid[j][mid].tuck>.98 && row[0].distanceTo(row[cols-1])<width*1.25) {
                        for (let i=0;i<cols;i++)
                            row[i].copy(row[mid]).addScaledVector(across,width*(i-mid)/mid);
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
                if (!width && (loop || i>0 && i<cols-1))
                    q.addScaledVector(tmp.addVectors(row[(i+1)%cols],row[(i-1+cols)%cols]).multiplyScalar(.5).sub(p),.32);
                return q;
            }));
            tension();
            for (let j=0;j<rows;j++) for (const p of cloth[j]) separate(p,lifts[j]-.4);
        }
        if (gusset || width) tension();
        if (gusset) {
            // Relax along the grain between the rear string and front panel.
            // Keep each cross section taut, using the pelvis as its width axis.
            const zone=grid.map(row=>{
                const {y,z}=row[midCol].rest;
                return smooth(-68,-40,z)*(1-smooth(809,860,y));
            });
            for(let pass=0;pass<32;pass++){
                const next=cloth.slice();
                for(let j=1;j<rows-1;j++){
                    if(!zone[j]) continue;
                    const row=cloth[j], half=grid[j][midCol].half;
                    const mid=row[midCol].clone().lerp(tmp.addVectors(row[0],row[cols-1]).multiplyScalar(.5),.5);
                    const normal=across.clone().cross(tmp.subVectors(cloth[j+1][midCol],cloth[j-1][midCol])).normalize();
                    next[j]=row.map((p,i)=>{
                        const q=p.clone().lerp(tmp.addVectors(cloth[j-1][i],cloth[j+1][i]).multiplyScalar(.5),.72*zone[j]);
                        q.lerp(tmp.copy(mid).addScaledVector(across,half*(i/midCol-1)),.09*zone[j]);
                        // Let the last pass soften individual triangle contacts.
                        if(pass===31) q.lerp(p,.5);
                        const contact=q.clone();
                        separate(contact,pass===31?3.2:3.8);
                        const shift=contact.sub(q);
                        q.addScaledVector(shift,.7).addScaledVector(normal,.65*shift.length()*zone[j]);
                        return q;
                    });
                }
                cloth=next;
                tension(zone);
            }
        }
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
            const buckle = (name.startsWith('Shoulder') && [2,4,80,82].includes(j)) ||
                (name.startsWith('High hip') && [31,33].includes(j));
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
            // In Peter Pan and Bird of Paradise the back/torso presses on
            // the pole. Radial projection there would bury the straps in skin.
            if (frame!==2 && frame!==3) for (const p of positions) {
                const radius=Math.hypot(p.x,p.z);
                if (radius>0 && radius<22.5) {
                    p.x*=22.5/radius;
                    p.z*=22.5/radius;
                }
            }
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
