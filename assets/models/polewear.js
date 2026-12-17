import * as THREE from '../../vendor/three/three.module.js';
import { tailor } from './tailor.js';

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
    const strap=body?19:24;
    const centre=racer?96*ramp(1265,1352,y):96;
    const arm=mix(145,centre+strap,ramp(racer?1140:1200,racer?1250:1310,y));
    // A curved cut below the armpit prevents the shoulder weights from
    // pulling a triangular flap up the arm when the hand is overhead.
    const underarm=1163-y+.008*(z+5)**2;
    const edge=(centre+strap-x)*2;
    const curve=.5*(underarm+edge+hypot(underarm-edge,19));
    const armhole=min(arm-x,curve);
    const scoop=back?(body?1150:1198):(body?1199:nova?1227:1216);
    const neck=racer?max(1295-y,x-centre+strap):
        max(scoop-y+54*(x/80)**2,x-96+strap);
    const base=body?980:nova?1128:1110;
    let top=min(armhole,neck,y-base);
    if (nova && back) top=min(top,-oval(x,y-1120,78,59));
    if (cut==='gigi') {
        const window=back?oval(x,y-1157,92,29):min(y-1132,oval(x,y-1131,62,47));
        top=min(top,-window);
    }
    return top;
}

// A shallow X on both sides, with the upper wrap sitting over the lower.
function wrap({x,y,z},side) {
    const slope=x/hypot(x,z-35);
    return min(140-abs(x),14-abs(y-1100-side*34*slope));
}

function briefs({x,y,z},body) {
    x=abs(x);
    const front=ramp(-34,52,z);
    const side=ramp(30,168,x);
    const leg=mix(748+115*ramp(28,170,x),750+116*ramp(16,154,x),front);
    const crotch=23*(1-ramp(0,28,x));
    if (body) return y-leg+crotch;
    const angle=Math.atan2(x,z-14);
    const rise=mix(870,958,ramp(0,1.58,angle))-39*ramp(1.58,3.14,angle);
    // Keep at least 19 mm of strap on both sides of each tapered opening.
    const opening=oval(110*(angle-1.6),y-rise+40,95,21);
    return min(y-min(leg,rise-80)+crotch,rise-y,-opening);
}

export const cuts={
    nova:p=>max(min(p.y-111,1027-p.y),tank(p,'nova'),wrap(p,-1)),
    gigi:p=>max(briefs(p,false),tank(p,'gigi')),
    imogen:p=>{
        const {y,z}=p;
        // The hole goes right around the flank. No backing, piping or
        // decorative layer covers the side of the waist at pole height.
        const flank=Math.atan2(z-43,abs(p.x));
        const width=mix(133,86,ramp(-.4,.65,flank));
        const waist=oval(100*flank,y-1030+.6*(z-43),width,104);
        return min(briefs(p,true),max(min(1085-y,160-abs(p.x)),tank(p,'imogen')),-waist);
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
        diffuseColor.rgb*=1.-.33*ink;
        roughnessFactor=mix(roughnessFactor,.115,ink);
        diffuseColor.rgb*=1.-.14*(1.-smoothstep(0.,1.4,abs(p.y-966.)));
    `,
    gigi:`
        float bib=step(1210.+.006*p.x*p.x,p.y)*step(40.,p.z);
        float mesh=max(bib,step(1116.,p.y)*step(p.y,1127.));
        float weave=.5+.5*cos(p.x*3.)*cos(p.y*3.);
        diffuseColor.rgb+=mesh*vec3(.047,.031,.026)*(.66+.34*weave);
    `,
    imogen:`
        vec2 uv=vec2(36.*atan(p.x,p.z-28.)/6.2831853,p.y/21.);
        uv.x+=.5*mod(floor(uv.y),2.);
        float d=length(fract(uv)-.5);
        float aa=clamp(fwidth(d),.01,.22);
        float jewel=(1.-smoothstep(.076-aa,.076+aa,d))*smoothstep(3.,7.,patternPos.w)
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

export function polewear(form,cut,envMap) {
    const material=printedMaterial(cut,envMap);
    material.userData.sticky=cut==='nova';
    const suit=new THREE.Group(), panels=[];
    suit.name=cut;
    function panel(field,offset) {
        const layer=tailor(form,field,(p,d)=>{
            // Span the centre front with a little extra ease.
            const bridge=13*(1-ramp(0,55,abs(p.x)))*ramp(1135,1175,p.y)*(1-ramp(1220,1255,p.y))*ramp(83,122,p.z);
            return offset+bridge+.5*(1-ramp(0,3,d));
        },{bounds:p=>p.y>(cut==='nova'?60:650)});
        const mesh=new THREE.Mesh(layer.geometry,material);
        mesh.castShadow=true;
        suit.add(mesh);
        panels.push(layer);
    }
    panel(cuts[cut],1.85);
    if(cut==='nova') panel(p=>wrap(p,1),3.1);
    let key;
    function update(poseKey) {
        if (key===poseKey) return;
        const body=form.sample();
        for(const layer of panels) layer.fit(body);
        key=poseKey;
    }
    return {suit,material,update};
}
