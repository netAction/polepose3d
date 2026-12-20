import * as THREE from 'three';

// Screen-space ambient occlusion in view-space metres. The depth and colour
// come from the same draw, so this also sees skinning and fitted clothes.
export function contactShading(renderer,scene,camera) {
    if(!renderer.capabilities.isWebGL2) return ()=>renderer.render(scene,camera);
    const hdr=renderer.extensions.has('EXT_color_buffer_float');
    const target=new THREE.WebGLRenderTarget(1,1,{
        type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType,
        depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType),
        samples:Math.min(4,renderer.capabilities.maxSamples)
    });
    const resolution=new THREE.Vector2();
    const uniforms={
        colorBuffer:{value:target.texture},depthBuffer:{value:target.depthTexture},
        inverseProjection:{value:camera.projectionMatrixInverse},
        resolution:{value:resolution},strength:{value:1}
    };
    const pass=new THREE.ShaderMaterial({
        uniforms,depthTest:false,depthWrite:false,
        vertexShader:`
            varying vec2 coord;
            void main(){
                coord=uv;
                gl_Position=vec4(position.xy,0.,1.);
            }`,
        fragmentShader:`
            varying vec2 coord;
            // Mobile GPUs can round depth samples before pointAt reconstructs
            // the surface, turning smooth gradients into visible AO contours.
            uniform highp sampler2D depthBuffer;
            uniform highp sampler2D colorBuffer;
            uniform mat4 inverseProjection;
            uniform vec2 resolution;
            uniform float strength;
            vec3 pointAt(vec2 uv) {
                float depth=textureLod(depthBuffer,uv,0.).x;
                vec4 p=inverseProjection*vec4(uv*2.-1.,depth*2.-1.,1.);
                return p.xyz/p.w;
            }
            // Use the nearer neighbour on each axis at silhouette edges.
            vec3 slope(vec3 p,vec2 stepUV) {
                vec3 a=pointAt(coord+stepUV)-p,b=p-pointAt(coord-stepUV);
                return abs(a.z)<abs(b.z)?a:b;
            }
            float occlusion() {
                vec3 p=pointAt(coord);
                if(p.z < -14.) return 0.;
                vec2 texel=1./resolution;
                vec3 dx=slope(p,vec2(texel.x,0.));
                vec3 dy=slope(p,vec2(0.,texel.y));
                vec3 normal=normalize(cross(dx,dy));
                float pixel=max(1e-6,-2.*p.z*inverseProjection[1][1]*texel.y);
                float radius=clamp(.065/pixel,4.,75.);
                float sum=0.;
                vec2 dir=vec2(1.,0.);
                for(int i=0;i<24;i++) {
                    float t=(float(i)+.5)/24.;
                    vec2 offset=dir*(1.25+radius*t*t);
                    vec3 d=pointAt(coord+offset*texel)-p;
                    float dist=max(.00001,length(d));
                    float horizon=max(0.,(dot(normal,d)-.00045)/dist-.085);
                    sum+=horizon*(1.-smoothstep(.012,.085,dist));
                    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
                }
                return min(.58,sum*.115);
            }
            void main(){
                vec3 rgb=texture2D(colorBuffer,coord).rgb;
                rgb*=1.-strength*occlusion();
                // Roll off bright highlights while leaving midtones intact.
                vec3 excess=max(rgb-.68,vec3(0.));
                rgb=min(rgb,vec3(.68))+excess/(1.+excess/.32);
                gl_FragColor=vec4(rgb,1.);
                #include <colorspace_fragment>
            }`
    });
    const screen=new THREE.Scene(),ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),pass));
    return strength=>{
        uniforms.strength.value=strength;
        renderer.getDrawingBufferSize(resolution);
        target.setSize(resolution.x,resolution.y);
        renderer.setRenderTarget(target);
        renderer.render(scene,camera);
        renderer.setRenderTarget(null);
        renderer.render(screen,ortho);
    };
}
