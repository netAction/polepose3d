import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Bake the light spill and ribbing into a repeating wall panel. Furniture
// and fixtures remain geometry, with parallax at every viewing angle.
function wallMap() {
    const canvas=document.createElement('canvas');
    canvas.width=2048;
    canvas.height=1024;
    const c=canvas.getContext('2d');
    c.fillStyle='#100c21';
    c.fillRect(0,0,2048,1024);
    for(const [x,color] of [[351,'#18eaff'],[1024,'#9154ff'],[1697,'#ff31bd']]) {
        const glow=c.createRadialGradient(x,480,10,x,460,590);
        glow.addColorStop(0,color+'44');
        glow.addColorStop(1,color+'00');
        c.fillStyle=glow;
        c.fillRect(x-590,0,1180,1024);
    }
    for(let i=0;i<2048;i+=15) {
        c.fillStyle='#08051d55';
        c.fillRect(i,0,6,1024);
        c.fillStyle='#dddfff0c';
        c.fillRect(i+6,0,2,1024);
    }
    function tube(path,color) {
        c.save();
        c.shadowColor=color;
        c.strokeStyle=color;
        for(const [blur,width] of [[90,18],[36,12],[12,7],[4,3]]) {
            c.shadowBlur=blur;
            c.lineWidth=width;
            if(width===3) c.strokeStyle='white';
            c.stroke(path);
        }
        c.restore();
    }
    for(const [x,color] of [[351,'#13cbfc'],[1024,'#9055ff'],[1697,'#fb37ce']]) {
        const arch=new Path2D();
        arch.moveTo(x-293,928);
        arch.arc(x,442,293,Math.PI,2*Math.PI);
        arch.lineTo(x+293,928);
        tube(arch,color);
        for(let i=-5;i<=5;i++) {
            const h=545+43*Math.cos(i*1.6)+59*Math.abs(i);
            c.fillStyle=color+'60';
            c.fillRect(x+32*i,h,6,940-h);
        }
    }
    const led=new Path2D();
    led.rect(0,32,2048,946);
    tube(led,'#7345da');
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    return map;
}

export function createClub() {
    const room=new THREE.Group(), interior=new THREE.Group(), ceiling=new THREE.Group();
    room.name='Neon Club';
    room.add(interior,ceiling);
    const height=4.15, radius=10.4, width=2*radius*Math.tan(Math.PI/8);
    const wall=new THREE.Mesh(new THREE.PlaneGeometry(width+.01,height),
        new THREE.MeshBasicMaterial({map:wallMap()}));
    const pieces=[];
    // Prelight the static furniture and batch each bay into a single draw.
    function part(geometry,x,y,z,tint) {
        const color=new THREE.Color(tint);
        const normals=geometry.attributes.normal;
        const colors=new Float32Array(normals.count*3);
        for(let i=0;i<normals.count;i++) {
            const light=.71+.27*normals.getY(i)+.16*normals.getX(i);
            colors.set([color.r*light,color.g*light,color.b*light],3*i);
        }
        geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
        pieces.push(geometry.translate(x,y,z));
    }
    const box=(x,y,z,w,h,d,c)=>part(new THREE.BoxGeometry(w,h,d),x,y,z,c);
    const round=(x,y,z,r,h,c)=>part(new THREE.CylinderGeometry(r,r,h,24),x,y,z,c);
    const paint=new THREE.MeshBasicMaterial({vertexColors:true});
    function batch() {
        const geo=mergeGeometries(pieces);
        pieces.length=0;
        return new THREE.Mesh(geo,paint);
    }
    function lounge() {
        for(const side of [-1,1]) {
            const neon=side<0 ? 0x40eeff : 0xff67e3;
            const velvet=side<0 ? 0x294069 : 0x652457;
            const x=side*1.96;
            box(x,.21,.46,3.8,.4,.81,0x15122a);
            box(x,.09,.876,3.77,.028,.02,neon);
            for(let i=0;i<12;i++) {
                const px=x+(i-5.5)*.313;
                box(px,.79,.25,.302,.78,.26,velvet);
                box(px,1.18,.25,.302,.024,.27,side<0?0x557aae:0xab548f);
            }
            for(let i=-1;i<=1;i++) {
                box(x+i*1.25,.48,.56,1.23,.16,.71,velvet);
                box(x+i*1.25,.53,.92,1.23,.013,.012,0xaf76ab);
            }
            for(const offset of [-.97,.97]) {
                const t=x+offset,z=1.42;
                round(t,.035,z,.26,.07,0x161125);
                round(t,.38,z,.048,.73,0x75689c);
                round(t,.713,z,.35,.025,neon);
                round(t,.755,z,.37,.065,0x241d37);
                round(t,.84,z,.073,.12,0xffaf68);
                round(t,.906,z,.065,.016,0xffeed0);
                round(t+.16,.858,z-.05,.037,.14,0x93799b);
            }
        }
        return batch();
    }
    function bar() {
        box(0,.54,1.03,7.6,1.08,.72,0x21172e);
        for(let i=-37;i<=37;i++) box(i*.1,.55,1.4,.046,.93,.055,0x684274);
        box(0,1.1,1.05,7.78,.09,.98,0x38304d);
        box(0,1.04,1.52,7.72,.026,.03,0xff54d9);
        for(let row=0;row<3;row++) {
            const y=1.34+.42*row;
            box(0,y,.19,7.3,.05,.38,0x865abc);
            box(0,y,.39,7.3,.018,.02,0x68faff);
            for(let i=-20;i<=20;i++) {
                if(i%7===0) continue;
                const c=[0x468093,0x947049,0x7763aa,0x37a7ad][(i+20+row)%4];
                const h=.14+.06*Math.cos(i*7+row);
                round(i*.17,y+.03+h/2,.22,.046,h,c);
                round(i*.17,y+.07+h,.22,.02,.088,c);
            }
        }
        return batch();
    }
    const seating=lounge(), counter=bar();
    for(let i=0;i<8;i++) {
        const bay=new THREE.Group(), panel=wall.clone();
        panel.position.y=height/2;
        bay.add(panel,(i%4===2?counter:seating).clone());
        bay.rotation.y=i*Math.PI/4;
        bay.translateZ(-radius);
        interior.add(bay);
    }

    // The ceiling is one-sided so an overhead inspection still sees the pose.
    const lid=new THREE.Mesh(new THREE.CircleGeometry(12,64),
        new THREE.MeshBasicMaterial({color:0x100d21}));
    lid.rotation.x=Math.PI/2;
    lid.position.y=height;
    room.add(lid);
    for(const r of [1.65,1.8,3.6,5.9,8.6,9.1]) {
        const ring=new THREE.Mesh(new THREE.TorusGeometry(r,.024,8,128),
            new THREE.MeshBasicMaterial({color:r<3?0xff67dd:0x648aff}));
        ring.rotation.x=Math.PI/2;
        ring.position.y=height-.09;
        ceiling.add(ring);
    }
    for(let i=0;i<16;i++) {
        const truss=new THREE.Group();
        box(0,0,5.9,.13,.14,8.7,0x332a4c);
        for(const r of [3.9,7.3]) {
            round(0,-.17,r,.115,.22,0x28203d);
            round(0,-.285,r,.092,.012,i%2?0x72efff:0xff9beb);
        }
        truss.add(batch());
        truss.rotation.y=i*Math.PI/8;
        truss.position.y=height-.1;
        ceiling.add(truss);
    }

    // A mirrored copy shares the static meshes. The tinted tile layer above
    // it keeps the reflection faint without rendering a second camera.
    const mirror=interior.clone();
    mirror.scale.y=-1;
    const tiles=new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,
        vertexShader:`
            varying vec2 floorPos;
            void main() {
                floorPos=position.xy;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
        fragmentShader:`
            varying vec2 floorPos;
            void main() {
                vec2 p=floorPos;
                vec2 lines=abs(fract(p)-.5);
                float grout=1.-smoothstep(.002,.009,min(lines.x,lines.y));
                float grain=fract(sin(dot(floor(p*350.),vec2(13.45,39.61)))*43758.);
                vec3 wash=mix(vec3(.002,.046,.082),vec3(.076,.006,.064),smoothstep(-2.,2.,p.x));
                vec3 tint=vec3(.012,.008,.024)+wash*(.47+.18*grain);
                gl_FragColor=vec4(tint*(1.-grout*.67),.87+.11*grout);
                #include <colorspace_fragment>
            }`
    });
    const deck=new THREE.Mesh(new THREE.PlaneGeometry(24,24),tiles);
    deck.rotation.x=-Math.PI/2;
    deck.renderOrder=1;
    const shade=new THREE.Mesh(deck.geometry,new THREE.ShadowMaterial({opacity:.45,depthWrite:false}));
    shade.rotation.x=deck.rotation.x;
    shade.receiveShadow=true;
    shade.renderOrder=2;
    const base=new THREE.Mesh(deck.geometry,new THREE.MeshBasicMaterial({color:0x110e21}));
    base.rotation.x=deck.rotation.x;
    base.position.y=-height;
    room.add(mirror,deck,shade,base);
    room.userData.update=camera=>{
        ceiling.visible=camera.position.y<height-.4;
        mirror.visible=camera.position.y>0;
    };
    return room;
}
