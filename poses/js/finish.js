import * as THREE from '../../vendor/three/three.module.js';

// A small, fixed reflection studio. The pole and the patent surfaces share
// one filtered map, without rendering a second view of the character.
export function reflectionStudio() {
    const w=512, h=256, pixels=new Uint8Array(w*h*4);
    const panels = [
        [0,.23,0xe5edff], [.65,.055,0xffffff], [1.29,.34,0x8999bd],
        [2.28,.2,0xffd9eb], [2.59,.05,0xffffff], [3.38,.33,0x737e9a],
        [4.23,.29,0xffffff], [4.8,.08,0xa0eaff], [5.65,.17,0x94afd8]
    ].map(([a,width,c])=>[a,width,new THREE.Color(c)]);
    const base = new THREE.Color(), pixel = new THREE.Color();
    for(let j=0;j<h;j++) {
        const y=j/h*2-1;
        base.set(y<-.2 ? 0x34324d : 0x161926);
        base.multiplyScalar(1+2*Math.abs(y));
        for(let i=0;i<w;i++) {
            const a=i/w*2*Math.PI;
            pixel.copy(base);
            for (const [center,width,color] of panels) {
                const d = Math.acos(Math.cos(center-a));
                const light = 1-THREE.MathUtils.smoothstep(d,width*.72,width);
                pixel.lerp(color,light*(1-THREE.MathUtils.smoothstep(Math.abs(y),.27,.68)));
            }
            pixel.convertLinearToSRGB();
            const k=(j*w+i)*4;
            pixels[k]=pixel.r*255;
            pixels[k+1]=pixel.g*255;
            pixels[k+2]=pixel.b*255;
            pixels[k+3]=255;
        }
    }
    const texture=new THREE.DataTexture(pixels,w,h);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.mapping=THREE.EquirectangularReflectionMapping;
    texture.magFilter=texture.minFilter=THREE.LinearFilter;
    texture.needsUpdate=true;
    return texture;
}
