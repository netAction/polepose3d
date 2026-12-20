import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function randomSequence(seed) {
    return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

function texture(width,height,paint) {
    const canvas=document.createElement('canvas');
    canvas.width=width;
    canvas.height=height;
    paint(canvas.getContext('2d'),width,height);
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=THREE.RepeatWrapping;
    return map;
}

// One metre-scaled oak texture for the deck, reveals and window seats.
// All shading here is diffuse, with no projected window or sun pattern.
function oak() {
    return texture(1536,1536,(c,n)=>{
        const random=randomSequence(73);
        c.fillStyle='#bead99';
        c.fillRect(0,0,n,n);
        const row=n/60;
        for(let y=0;y<n-.1;y+=row) {
            for(let x=-270*random();x<n;) {
                const w=196+140*random();
                c.fillStyle='hsl(34 33% '+(79+random()*5)+'%)';
                c.fillRect(x,y,w-.7,row-.75);
                for(let j=0;j<20;j++) {
                    const v=y+1+random()*(row-3);
                    c.strokeStyle=j%3?'rgba(130,87,49,.065)':'rgba(255,255,255,.19)';
                    c.lineWidth=.4+random();
                    c.beginPath();
                    c.moveTo(x,v);
                    c.bezierCurveTo(x+w*.4,v+random()*3,x+w*.55,v-random()*3,x+w,v);
                    c.stroke();
                }
                x+=w;
            }
        }
    });
}

// A continuous view beyond the openings. The window reveals and the
// landscape sit at different depths, so the view shifts as the camera moves.
function landscape() {
    const map=texture(4096,768,(c,w,h)=>{
        const wash=c.createLinearGradient(0,0,0,h);
        wash.addColorStop(0,'#c6def2');
        wash.addColorStop(.52,'#fffdf7');
        wash.addColorStop(1,'#e1e9e9');
        c.fillStyle=wash;
        c.fillRect(0,0,w,h);
        const random=randomSequence(39);
        for(const [layer,color] of ['#dae4ea','#cbdbe2','#c0d3d7','#b8cdca'].entries()) {
            c.beginPath();
            c.moveTo(0,h);
            for(let i=0;i<=w;i++) {
                const a=i/w*Math.PI*2;
                const y=320+layer*39+22*Math.sin(5*a+2*layer)+14*Math.cos(11*a-layer)
                    +6*Math.cos(23*a+layer)+2*Math.sin(51*a)+random()*(layer===3?9:2);
                c.lineTo(i,y);
            }
            c.lineTo(w,h);
            c.fillStyle=color;
            c.fill();
        }
        const haze=c.createLinearGradient(0,340,0,534);
        haze.addColorStop(0,'rgba(249,249,245,0)');
        haze.addColorStop(1,'#e4ece9');
        c.fillStyle=haze;
        c.fillRect(0,340,w,h-340);
    });
    const vista=new THREE.Mesh(new THREE.CylinderGeometry(15,15,18,96,1,true),
        new THREE.MeshBasicMaterial({map,side:THREE.BackSide}));
    vista.position.y=.4;
    return vista;
}

// Vertex shading keeps the architecture independent of the rotating key light.
function tint(geo,hex,shade) {
    const {position,normal}=geo.attributes, colors=[];
    const color=new THREE.Color(hex);
    for(let i=0;i<position.count;i++) {
        const k=shade(position,normal,i);
        colors.push(color.r*k,color.g*k,color.b*k);
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    return geo;
}

function box(parts,w,h,d,x,y,z,color,vertical=false) {
    const geo=new THREE.BoxGeometry(w,h,d);
    const {uv}=geo.attributes;
    tint(geo,color,(p,n,i)=>{
        const u=p.getX(i)+x, v=p.getY(i)+y, depth=p.getZ(i)+z;
        const along=Math.abs(n.getX(i))>.5 ? depth : u;
        const across=Math.abs(n.getY(i))>.5 ? depth : v;
        uv.setXY(i,.5+(vertical?across:along)/12,.5+(vertical?along:across)/12);
        return .92+.08*n.getY(i)-.12*Math.abs(n.getX(i))-.04*Math.abs(n.getY(i));
    });
    parts.push(geo.translate(x,y,z));
}

function planter(x,z) {
    const parts=[],random=randomSequence(81);
    const pot=new THREE.CylinderGeometry(.235,.175,.44,36);
    parts.push(tint(pot,0xeae5da,(p,n,i)=>.86+.12*n.getX(i)+.33*p.getY(i)).translate(0,.22,0));
    parts.push(tint(new THREE.CylinderGeometry(.205,.205,.01,36),0x6a594a,()=>1).translate(0,.441,0));
    for(let i=0;i<17;i++) {
        const a=i*2.4, reach=.22+random()*.42, rise=1.6-reach*1.55+random()*.36;
        const point=(r,y)=>new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);
        const spine=new THREE.QuadraticBezierCurve3(point(.1,.435),point(.12,.5+rise),point(reach,.35+rise));
        const stem=new THREE.TubeGeometry(spine,10,.006,5,false);
        parts.push(tint(stem,0x6e8662,()=>1));
        const leaf=new THREE.PlaneGeometry(1,1,2,12);
        const {position}=leaf.attributes;
        for(let j=0;j<position.count;j++) {
            const t=Math.floor(j/3)/12, side=j%3-1;
            const v=spine.getPoint(.36+.64*t);
            const width=Math.sin(Math.PI*t)**.88*.106;
            position.setXYZ(j,v.x-side*width*Math.sin(a),v.y+Math.abs(side)*width*.28,v.z+side*width*Math.cos(a));
        }
        parts.push(tint(leaf,i%2?0x789475:0x91a688,(p,n,j)=>.58+.32*(j%3)+.18*p.getY(j)));
    }
    const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
    mesh.position.set(x,0,z);
    return mesh;
}

export function createLoft() {
    const room=new THREE.Group(), height=5.2, half=6;
    room.name='White Loft';
    const timber=oak();
    const plaster=new THREE.MeshBasicMaterial({vertexColors:true});
    const wood=new THREE.MeshBasicMaterial({vertexColors:true,map:timber});
    const walls=[];
    const posts=[-5.8,-2,2,5.8];
    const bearing=height-.52;
    for(let i=0;i<4;i++) {
        const wall=new THREE.Group(), trim=[], oakParts=[];
        // Corner posts are shared. The perimeter lintels rest on the posts.
        for(const x of posts.slice(0,-1))
            box(trim,.4,bearing,.4,x,bearing/2,-5.8,0xfffcf6);
        box(trim,11.6,.52,.4,-.2,bearing+.26,-5.8,0xf5f3ed);
        // Continue the plinth below the cutaway floor for low camera angles.
        box(trim,12,10,.08,0,-5,-5.96,0xe6dbca);
        for(let bay=0;bay<3;bay++) {
            const x=(posts[bay]+posts[bay+1])/2;
            const w=posts[bay+1]-posts[bay]-.4;
            const solid=(i===2 && bay===1) || (i===1 && bay===0) || (i===3 && bay===2);
            if(solid) {
                box(trim,w,bearing,.18,x,bearing/2,-5.91,0xf5f3ef);
                if(i===2) {
                    // A recessed oak-lined seating alcove on the return wall.
                    box(oakParts,w-.08,3.2,.06,x,1.98,-5.79,0xf5ede4,true);
                    for(let j=-13;j<=13;j++)
                        box(oakParts,.095,3.2,.04,x+j*.125,1.98,-5.74,0xfffaf0,true);
                    box(oakParts,w,.095,.64,x,3.62,-5.59,0xffffff);
                }
            } else {
                // A single pane per opening, with a slim frame set into the reveal.
                box(trim,w,.44,.21,x,.22,-5.895,0xefece6);
                box(trim,w,.31,.21,x,bearing-.155,-5.895,0xf9f8f4);
                for(const sign of [-1,1])
                    box(trim,.055,3.93,.085,x+sign*(w/2-.0275),2.405,-5.875,0xadb4b5);
                for(const y of [.46,4.35]) box(trim,w,.048,.095,x,y,-5.87,0xb7bdbe);
            }
            const seat=i===2 || (i===0 && bay===0);
            box(trim,w,.105,.25,x,.0525,-5.83,0xd4cdc3);
            box(oakParts,w,.063,seat ? .73 : .42,x,.418,-5.585-(seat?0:.15),0xffffff);
            if(seat) {
                box(trim,w-.16,.065,.51,x,.0325,-5.67,0x95887b);
                box(oakParts,w-.04,.32,.6,x,.225,-5.63,0xece3d6);
                box(trim,w-.16,.092,.59,x,.495,-5.56,0xe2ded3);
            }
        }
        wall.add(new THREE.Mesh(mergeGeometries(trim),plaster),new THREE.Mesh(mergeGeometries(oakParts),wood));
        wall.rotation.y=i*Math.PI/2;
        room.add(wall);
        walls.push(wall);
    }
    const beams=[];
    box(beams,12,.1,12,0,height+.05,0,0xfffdf9);
    // Primary beams line up with the two pairs of opposing inner posts.
    for(const x of [-2,2]) box(beams,.36,.52,11.2,x,bearing+.26,0,0xf7f5f0);
    for(const z of [-2,2]) for(const x of [-3.88,0,3.88])
        box(beams,x===0?3.64:3.40,.25,.19,x,height-.125,z,0xf5f3ef);
    const ceiling=new THREE.Mesh(mergeGeometries(beams),plaster);
    const floorGeo=new THREE.PlaneGeometry(12,12,64,64);
    const plants=[[-2.43,-5.09],[4.92,5.06]];
    tint(floorGeo,0xffffff,(p,n,i)=>{
        const x=p.getX(i),z=-p.getY(i);
        const edge=Math.max(Math.abs(x),Math.abs(z));
        let brightness=1-.23*Math.exp(-Math.max(0,5.68-edge)*4)-.19*Math.exp(-(x*x+z*z)/.65);
        for(const [px,pz] of plants) brightness-=.32*Math.exp(-((px-x)**2+(pz-z)**2)/.14);
        return brightness;
    });
    const floor=new THREE.Mesh(floorGeo,wood);
    const shade=new THREE.Mesh(new THREE.PlaneGeometry(12,12),new THREE.ShadowMaterial({opacity:.27,depthWrite:false}));
    floor.rotation.x=shade.rotation.x=-Math.PI/2;
    shade.position.y=.001;
    shade.receiveShadow=true;
    room.add(floor,shade,ceiling,landscape(),...plants.map(([x,z])=>planter(x,z)));
    room.userData.update=({position:{x,y,z}})=>{
        // Cut away walls behind a camera that has zoomed out of the room.
        walls.forEach((side,i)=>side.visible=[-z,-x,z,x][i]<half-.55);
        ceiling.visible=y<height-.55;
    };
    return room;
}
