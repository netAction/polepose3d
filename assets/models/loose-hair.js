import * as THREE from '../../vendor/three/three.module.js';
import { stageHeight } from '../stage.js';

const V=THREE.Vector3;
const {sin,cos,PI,floor}=Math;
const smooth=THREE.MathUtils.smoothstep;
const down=new V(0,-1,0);
const center=new V(0,1549,49);

// Work in world millimetres. Index nearby skin samples once per pose.
function obstacles(rig,origin) {
    const arms=[], cells=new Map(), delta=new V(), push=new V();
    const key=(x,y,z)=>x+256*(y+256*z);
    function insert(v) {
        const id=key(floor(v.x/32),floor(v.y/32),floor(v.z/32));
        if(!cells.has(id)) cells.set(id,[]);
        cells.get(id).push(v);
    }
    for(const mesh of rig.torso) {
        const {index,attributes:{position}}=mesh.geometry;
        const vertices=Array.from({length:position.count},(_,i)=>
            mesh.getVertexPosition(i,new V()).applyMatrix4(mesh.matrixWorld).multiplyScalar(1000));
        vertices.forEach((v,i)=>{
            if(v.distanceToSquared(origin)>550**2) return;
            insert(v);
            if(Math.abs(position.getX(i))>.14 && v.distanceToSquared(origin)<180**2) arms.push(v);
        });
        // Fill large triangles so locks cannot slip between shoulder vertices.
        for(let i=0;i<index.count;i+=3) {
            const a=vertices[index.getX(i)], b=vertices[index.getX(i+1)], c=vertices[index.getX(i+2)];
            if(a.distanceToSquared(origin)>550**2) continue;
            const n=Math.ceil(Math.max(a.distanceTo(b),a.distanceTo(c),b.distanceTo(c))/10);
            for(let u=0;u<n;u++) for(let v=1;v<n-u+1;v++) {
                if(!u && v===n) continue;
                insert(a.clone().multiplyScalar(1-(u+v)/n).addScaledVector(b,u/n).addScaledVector(c,v/n));
            }
        }
    }
    // Where a raised arm lies beside the head, sweep the roots around
    // the contact rather than pushing them through the scalp.
    function partAroundArm(q,normal) {
        for(let i=0;i<5;i++) {
            push.setScalar(0);
            for(const v of arms) {
                const d=q.distanceTo(v);
                if(d<24) push.addScaledVector(delta.subVectors(q,v),24-d);
            }
            if(!push.lengthSq()) break;
            push.addScaledVector(normal,-push.dot(normal)).normalize();
            q.addScaledVector(push,6);
        }
    }
    function avoid(q,r) {
        const id=key(floor(q.x/32),floor(q.y/32),floor(q.z/32));
        q.y=Math.max(q.y,stageHeight*1000+r+1);
        const reach=r+4;
        push.setScalar(0);
        let move=0;
        for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++) {
            const cell=cells.get(id+key(x,y,z));
            if(!cell) continue;
            for(const v of cell) {
                const d=q.distanceToSquared(v);
                if(d>=reach*reach) continue;
                const depth=reach-Math.sqrt(d);
                push.addScaledVector(delta.subVectors(q,v),depth);
                move=Math.max(move,depth);
            }
        }
        q.addScaledVector(push.normalize(),move);
        q.y=Math.max(q.y,stageHeight*1000+r+1);
        const radial=Math.hypot(q.x,q.z);
        if(radial<24+r) {
            q.x*=(24+r)/radial;
            q.z*=(24+r)/radial;
        }
    }
    return {avoid,partAroundArm};
}

function cut(rig,root,waves) {
    const world=root.matrixWorld.clone().premultiply(new THREE.Matrix4().makeScale(1000,1000,1000));
    const local=world.clone().invert();
    const {avoid,partAroundArm}=obstacles(rig,center.clone().applyMatrix4(world));
    const cap=root.children[0].geometry.attributes.position;
    const pos=[],uv=[],colors=[],indices=[];
    const guides=[], directions=[];
    const up=new V(0,1,0).transformDirection(world);
    const inverted=smooth(up.dot(down),-.65,.30);

    // From a slightly offset parting fan out over the sampled scalp.
    function onCap(dir) {
        const col=(Math.atan2(dir.x,dir.z)/(2*PI)+1)%1*80;
        function sample(x) {
            const v=new V().fromBufferAttribute(cap,x).sub(center);
            const start=Math.asin(v.y/v.length());
            const row=THREE.MathUtils.clamp((Math.asin(dir.y)-start)/(PI/2-start)*22,0,21.999);
            const i=x+81*floor(row);
            return new V().fromBufferAttribute(cap,i).lerp(new V().fromBufferAttribute(cap,i+81),row%1);
        }
        return sample(floor(col)).lerp(sample(floor(col)+1),col%1);
    }
    const head=center.clone().applyMatrix4(world);
    const floorY=stageHeight*1000;
    const forward=new V(0,0,1).transformDirection(world).setY(0).normalize();
    // Open the underlayers when gravity exposes the back of the head.
    const gravity=down.clone().transformDirection(local);
    const rearFall=smooth(-gravity.z,.58,.85);
    const layers=rearFall>0 ? 12 : 5;
    // The part, intermediate layers and hairline share one cut. The
    // lower roots start closer to the ends, especially at the nape.
    for(const sign of [-1,1]) for(let layer=0;layer<layers;layer++) {
        // Parting, upper sides, lower sides, nape and temples.
        const rear=layer>=5;
        const count=rear ? 6 : [28,17,17,21,14][layer];
        for(let j=0;j<count;j++) {
            const fine=layer===0 ? j%2===1 : j%4===2;
            const f=(j+.26*sin(2.7*j+layer))/(count-1);
            const fringe=layer===4;
            const azimuth=layer===0 ? .79 : .92;
            const a=sign*(fringe ? .84+.3*f-inverted*.82*(1-f)**2 : azimuth+f*(PI-azimuth));
            const phase=(fringe ? .31 : .55)*j+sign*.8+layer*2.7;
            const radial=new V(sin(a),0,cos(a));
            const outward=radial.clone().transformDirection(world);
            const across=new V(cos(a),0,-sin(a)).transformDirection(world);
            const part=1.16-1.65*Math.min(1,f*1.52);
            const start=new V(-.09+sign*.025,cos(part),sin(part)).normalize();
            const end=radial.clone().setY(.06+.17*(1-f)**5).normalize();
            if(rear) {
                const angle=(layer-5)*.212-.46;
                const x=sign*(.045+.65*f)+.6*gravity.x;
                start.set(x,cos(x)*sin(angle),-cos(x)*cos(angle)).normalize();
                across.set(1,0,0).transformDirection(world);
                outward.set(0,cos(angle),sin(angle)).transformDirection(world);
            } else if(fringe) {
                const angle=sign*(.018+.91*f);
                start.set(sin(angle),.47-.22*f,cos(angle)).normalize();
            } else if(layer) {
                const edge=onCap(radial.clone().setY(-2).normalize()).sub(center).normalize();
                const ear=.19-1.2*smooth(Math.abs(a),1.85,2.38);
                const altitude=Math.max(ear,Math.asin(edge.y)+[0,.95,.55,.25][layer]+.06*sin(phase*3));
                start.copy(radial).multiplyScalar(cos(altitude)).setY(sin(altitude));
            }
            const normalRoot=start.clone().transformDirection(world);
            const release=inverted+(1-inverted)*.42*smooth(outward.dot(down),.45,1);
            const rootPoint=onCap(start);
            const rootWorld=rootPoint.clone().addScaledVector(start,layer===3?6:1).applyMatrix4(world);
            if(layer) partAroundArm(rootWorld,normalRoot);
            // Part roots sideways where the scalp touches the pole. Pushing
            // radially away from the pole here would bury them in the head.
            const rootRadius=Math.hypot(rootWorld.x,rootWorld.z);
            if(rootRadius<36) {
                const tangent=new V(-head.z,0,head.x).normalize();
                const offset=rootWorld.dot(tangent);
                rootWorld.addScaledVector(tangent,(offset<0?-1:1)*Math.sqrt(36**2-rootRadius**2+offset**2)-offset);
            }
            avoid(rootWorld,3);
            const path=[rootWorld];
            // Gravity releases the outer layer close to the parting when
            // inverted. Preserve its length by spending the freed arc below.
            const crown=layer && !fringe ? 0 : Math.round(16*(1-.89*release));
            for(let i=1;i<=crown;i++) {
                const u=i/16*(1-.82*release);
                const dir=start.clone().multiplyScalar(cos(u*PI/2)).addScaledVector(end,sin(u*PI/2)).normalize();
                const volume=(fine?12:9)+1.4*sin(phase*1.8);
                const p=onCap(dir).addScaledVector(dir,1+smooth(u,0,.42)*volume);
                p.applyMatrix4(world);
                avoid(p,(fine?8:12)*smooth(u,0,.8));
                path.push(p);
            }
            const extra=rear ? rearFall*(33+8*(layer-5)+12*cos(phase)) : fringe ? (16-crown)*(4+2.6*(1-f))-14 : layer ? (rootPoint.y-1555)*(1-.55*inverted)+48*inverted : (16-crown)*7;
            const length=Math.max(45,(waves?324+44*sin(phase*2)-85*(1-f)**5*(rear?0:1):109+42*(1-f)**3*(rear?0:1)+6*sin(phase*3))+extra);
            const free=Math.ceil(length/9);
            const flow=down.clone().addScaledVector(normalRoot,Math.max(0,-normalRoot.dot(down))+.17).normalize();
            const dir=layer && !fringe ? flow : path[crown].clone().sub(path[crown-1]).normalize().lerp(flow,.93*release).normalize();
            const step=length/free;
            const fan=rootWorld.clone().sub(head).setY(0).normalize();
            const sweep=forward.clone().addScaledVector(fan,.61).normalize();
            const loft=(waves ? .36 : .51)*smooth(head.y-floorY,140,300)*inverted*(fringe ? 0 : rear ? .27 : 1);
            const radius=82+14*cos(phase);
            for(let i=1;i<=free;i++) {
                const t=i/free, prev=path.at(-1);
                const bend=waves ? .58*sin(t*PI*4.4+phase*.57)*smooth(t,0,.18):-.46*smooth(t,.54,1);
                const gather=fringe ? inverted*(1-smooth(f,0,.68)) : 0;
                const target=down.clone().addScaledVector(outward,bend*(1-.66*gather)+.22*release*(1-t))
                    .addScaledVector(across,(1-.9*gather)*(waves ? .31*cos(t*PI*4.4+phase*.57):.07*sign));
                // Lift at the roots and turn the ends back into the cut.
                target.addScaledVector(fan,loft*(1-1.6*smooth(t,.14,.76)));
                if(rear) {
                    target.addScaledVector(across,.26*cos(phase*.56+t*4)-.2*sign);
                    target.addScaledVector(outward,.31*cos(t*5+layer*.6));
                }
                dir.lerp(target.normalize(),waves ? .32:.24).normalize();
                // Start curving before contact. Spend remaining length along
                // the stage, keeping a little height variation between locks.
                const gap=prev.y-floorY-14;
                if(gap<radius) {
                    const contact=1-smooth(gap,0,radius);
                    const slide=sweep.clone().applyAxisAngle(new V(0,1,0),.26*sin(t*6+phase*.28));
                    slide.y=-Math.max(0,gap)/radius;
                    dir.lerp(slide.normalize(),contact*.78).normalize();
                }
                const q=prev.clone().addScaledVector(dir,step);
                for(let k=0;k<3;k++) {
                    avoid(q,(fine?10:14)*smooth(i+crown,0,4)*(1-.48*smooth(t,waves ? .65:.9,1)));
                    dir.subVectors(q,prev).normalize();
                    if(k<2) q.copy(prev).addScaledVector(dir,step);
                }
                path.push(q);
            }
            // Round the transition from the scalp to freely hanging hair.
            for(let pass=0;pass<5;pass++) {
                const previous=path.slice();
                for(let i=1;i<path.length-1;i++) {
                    const mid=previous[i-1].clone().lerp(previous[i+1],.5);
                    path[i]=previous[i].clone().lerp(mid,i<crown+4 ? .68 : .34);
                }
            }
            for(let i=1;i<path.length;i++) {
                const t=(i-crown)/free;
                avoid(path[i],(fine?10:14)*smooth(i,0,Math.max(4,crown*.8))*(1-.48*smooth(t,waves ? .7 : .81,1)));
            }
            guides.push({path,sign,layer,j,phase,fine,across,crown,free});
        }
    }

    // Ease neighbouring roots into a continuous sweep over the forehead.
    // Leave locks on opposite sides of an obstacle independent.
    const fringeGuides=guides.filter(g=>g.layer===4).sort((a,b)=>a.sign*(a.j+.5)-b.sign*(b.j+.5));
    for(let pass=0;pass<4+Math.round(2*inverted);pass++) {
        const paths=fringeGuides.map(g=>g.path.slice());
        for(let j=1;j<paths.length-1;j++) {
            const {path,crown}=fringeGuides[j];
            const rows=Math.min(paths[j-1].length,path.length,paths[j+1].length);
            for(let i=1;i<rows;i++) {
                const a=paths[j-1][i], b=paths[j+1][i];
                const reach=50+42*inverted;
                if(a.distanceTo(path[i])>reach || b.distanceTo(path[i])>reach) continue;
                const p=path[i].clone().lerp(a.clone().lerp(b,.5),waves ? .36 : .58);
                avoid(p,(fringeGuides[j].fine ? 10+4*inverted : 14)*smooth(i,0,Math.max(4,crown*.8)));
                path[i]=p;
            }
        }
    }

    // One row holds a curved ribbon, two fine hairs and the underlying sheet.
    const stride=10;
    function quad(a,b,c,d) {
        indices.push(a,b,c,a,c,d);
    }
    function vertex(p,tangent,x,u,tint) {
        const radius=Math.hypot(p.x,p.z);
        if(radius<23) {p.x*=23/radius;p.z*=23/radius;}
        p.y=Math.max(p.y,stageHeight*1000+1);
        pos.push(...p.applyMatrix4(local));
        directions.push(...tangent);
        colors.push(tint,tint,tint);
        uv.push(x,u);
    }
    for(const guide of guides) {
        const {path,phase,fine,across,crown,free,j}=guide;
        const tint=(fine?1.03:.94)+.077*cos(phase*3);
        let widthAxis=across.clone();
        guide.base=pos.length/3;
        for(let i=0;i<path.length;i++) {
            const u=i/(path.length-1), t=Math.max(0,(i-crown)/free);
            const tangent=path[Math.min(path.length-1,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize();
            widthAxis.addScaledVector(tangent,-widthAxis.dot(tangent)).normalize();
            if(i>=crown/2 && i<=crown+1) {
                const flat=across.clone().addScaledVector(tangent,-across.dot(tangent)).normalize();
                if(flat.dot(widthAxis)<0) flat.negate();
                widthAxis.lerp(flat,.25).normalize();
            }
            const normal=tangent.clone().cross(widthAxis);
            tangent.transformDirection(local);
            const spread=smooth(i,0,Math.max(4,crown*.56));
            const taper=1-smooth(t,waves ? (fine ? .54 : .7) : .73,1);
            const width=(fine?6:12)*(.9+.1*sin(phase*4))*(.2+.8*spread)*taper;
            function strand(x,lift,v,shade) {
                const p=path[i].clone().addScaledVector(widthAxis,x).addScaledVector(normal,lift);
                vertex(p,tangent,v,u,shade);
                const d=pos.length/3-1;
                if(i && v>0 && v<=1) quad(d-stride-1,d-stride,d,d-1);
            }
            for(let k=0;k<=4;k++) {
                const x=k/2-1;
                strand(x*width,width*(.22-.26*x*x),k/4,tint*(1-.09*x*x));
            }
            for(const side of [-1,1]) {
                const drift=sin(phase*7+side+u*5);
                const offset=side*(width*.69+(2+drift*2)*spread);
                const lift=spread*(2.6+1.6*drift);
                const radius=(.19+.09*cos(phase))*smooth(1-u,0,.12);
                strand(offset-radius,lift,1.1,tint*1.1);
                strand(offset+radius,lift,1.2,tint*1.1);
                const d=pos.length/3-1;
                if(i) quad(d-stride-1,d-stride,d,d-1);
            }
            vertex(path[i].clone(),tangent,2+j*.25,u,.84);
        }
    }
    // Stitch neighbouring guides into continuous layers. Let the hair
    // separate around a shoulder or the pole, and feather the last rows.
    function join(a,b) {
        const rows=Math.min(a.path.length,b.path.length);
        let previous=false;
        for(let i=0;i<rows-1;i++) {
            const p=a.path[i], q=b.path[i], span=p.distanceTo(q);
            const limit=(waves?39:45)*(1-smooth(i/(rows-1),.68,.94));
            let clear=span<limit;
            if(clear && span>9) {
                const mid=p.clone().lerp(q,.5), check=mid.clone();
                avoid(check,Math.max(3,span*.24));
                clear=check.distanceToSquared(mid)<.01;
            }
            if(clear && previous) {
                const x=a.base+i*stride+9, y=b.base+i*stride+9;
                quad(x-stride,y-stride,y,x);
            }
            previous=clear;
        }
    }
    let previousRear;
    for(let layer=0;layer<layers;layer++) {
        const left=guides.filter(g=>g.layer===layer && g.sign<0);
        const right=guides.filter(g=>g.layer===layer && g.sign>0);
        for(const side of [left,right]) {
            for(let j=1;j<side.length;j++) join(side[j-1],side[j]);
        }
        if(layer>=5) {
            // Cross-link the rear rows as well, so the volume is covered
            // when viewed along gravity from underneath the falling ends.
            const row=[...left].reverse().concat(right);
            if(previousRear) {
                const undercoat=g=>g.base+4*stride+9;
                row.forEach((g,j)=>{
                    join(previousRear[j],g);
                    if(!j) return;
                    const patch=[previousRear[j-1],previousRear[j],g,row[j-1]];
                    const mid=new V();
                    for(const lock of patch) mid.addScaledVector(lock.path[4],.25);
                    const check=mid.clone();
                    avoid(check,7);
                    if(check.distanceToSquared(mid)<.01) quad(...patch.map(undercoat));
                });
            }
            previousRear=row;
        }
        if(layer===0) left.forEach((g,j)=>join(g,right[j]));
        else if(layer>=4) join(left[0],right[0]);
        else join(left.at(-1),right.at(-1));
    }
    const geo=new THREE.BufferGeometry();
    geo.setIndex(indices);
    for(const [name,array,n] of [['position',pos,3],['uv',uv,2],['flow',directions,3],['color',colors,3]])
        geo.setAttribute(name,new THREE.Float32BufferAttribute(array,n));
    geo.computeVertexNormals();
    return geo;
}

export function createLooseHair(rig,root,hair) {
    const material=new THREE.MeshStandardMaterial({roughness:.64,vertexColors:true,side:THREE.DoubleSide});
    material.color=hair.color;
    material.onBeforeCompile=shader=>{
        const varyings='varying vec2 lockUV; varying vec3 hairFlow;\n';
        shader.vertexShader='attribute vec3 flow; '+varyings+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nlockUV=uv; hairFlow=normalMatrix*flow;');
        shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            float a=6.283185*lockUV.x+.04*sin(lockUV.y*14.);
            float blend=smoothstep(.02,.72,lockUV.y+.05*sin(3.*a)+.55*(vColor.r-.95));
            float blond=smoothstep(.04,.55,diffuseColor.r);
            vec3 roots=mix(vec3(.64),vec3(.23,.18,.15),blond);
            diffuseColor.rgb*=mix(roots,vec3(1.+.14*blond),blend);
            float detail=1.-smoothstep(.03,.24,fwidth(a));
            diffuseColor.rgb*=1.+detail*(.092*sin(18.*a)+.06*sin(31.*a));
            float fade=smoothstep(.84,1.,lockUV.y+.044*sin(11.*a)+.09*step(2.,lockUV.x));
            if(fade>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))) discard;
        `).replace('#include <opaque_fragment>',`
            #if NUM_DIR_LIGHTS > 0
                vec3 halfDir=normalize(directionalLights[0].direction+geometryViewDir);
                float along=dot(normalize(hairFlow),halfDir);
                float silk=exp(-19.*along*along)*max(0.,dot(normal,halfDir));
                outgoingLight+=silk*(.036+.12*diffuseColor.rgb);
            #endif
            #include <opaque_fragment>
        `);
    };
    const mesh=new THREE.Mesh(new THREE.BufferGeometry(),material);
    mesh.castShadow=true;
    mesh.name='Loose hair';
    root.add(mesh);
    let last;
    return {mesh,fit(style,key) {
        if(last===style+key && key!==undefined) return;
        root.updateWorldMatrix(true,false);
        const geo=cut(rig,root,style==='waves');
        mesh.geometry.dispose();
        mesh.geometry=geo;
        last=style+key;
    }};
}


