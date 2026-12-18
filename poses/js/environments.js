// Direction-space panoramas. Each horizontal repeat count is integral so
// the two sides of the atan seam meet when orbiting behind the pole.
export const panoramas = `
    uniform int environmentId;
    uniform vec3 backdrop;
    const float tau = 6.28318530718;

    float hash(float n) {
        return fract(sin(n * 43.17 + 7.31) * 15731.13);
    }
    float panes(float x, float width, float feather) {
        return smoothstep(width, width + feather, abs(fract(x) - .5));
    }
    vec3 studio(vec3 d) {
        float pool = glow((d.y + .22) * 4.3);
        float side = .58 + .42 * cos(4. * atan(d.x,-d.z) + 1.);
        vec3 pigment=backdrop + vec3(.002,.002,.003);
        vec3 wall=pigment*(.19+1.32*pool*side)+vec3(.0025)*pool;
        return mix(wall, pigment*.46, smoothstep(.31,.59,-d.y));
    }
    vec3 loft(float a, float h) {
        // Recessed windows with pale steel mullions and diffuse daylight.
        float x = fract(a * 10. + .53) - .5;
        float y = h + .335;
        float edge = min(.40 - abs(x), min(y - .035, .66 - y));
        float glass = smoothstep(-.003,.003,edge);
        float frame = panes(x * 5., .022, .021) * panes((y-.035)*6.4, .024,.022);
        vec3 wall = vec3(.68,.65,.60) * (.93 + .07*cos(x*18.));
        wall *= 1. - .24 * glow((edge+.008)*75.);
        vec3 light = mix(vec3(1.38,1.27,1.12),vec3(.51,.72,1.04),smoothstep(.04,.33,y));
        vec3 room = mix(wall,mix(vec3(.39,.43,.46),light,frame),glass);
        room += vec3(.11,.12,.13) * glow(edge*12.);
        float reflection = glow(x*3.) * glow(4.*y);
        vec3 floorColor = vec3(.51,.49,.46) + vec3(.34,.36,.38)*reflection;
        return mix(floorColor,room,smoothstep(-.007,.003,y));
    }
    uniform vec3 sunDirection;
    float noise2(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        float k=dot(i,vec2(1.,157.));
        return mix(mix(hash(k),hash(k+1.),f.x),mix(hash(k+157.),hash(k+158.),f.x),f.y);
    }
    float clouds(vec2 p) {
        return .51*noise2(p)+.27*noise2(p*2.15)+.15*noise2(p*4.5)+.07*noise2(p*9.);
    }
    float skyline(float a,float h,float count,float seed) {
        float u = fract(a + .5) * count;
        float id = floor(u);
        float roof = .022 + .105 * pow(hash(id+seed),2.);
        float tower = abs(fract(u)-.5);
        roof += .013 * (1.-smoothstep(.18,.26,tower))*step(.6,hash(id+7.));
        return (1.-smoothstep(roof-.002,roof+.002,h))*(1.-smoothstep(.465,.52,tower));
    }
    vec3 sunset(vec3 d,float a,float h) {
        float y=h+.112;
        float dist=length(d-sunDirection);
        vec3 sky=mix(vec3(1.46,.57,.17),vec3(.53,.14,.22),smoothstep(.06,.27,y));
        sky=mix(sky,vec3(.047,.045,.155),smoothstep(.2,.52,y));
        vec2 wind=vec2(d.x*7.+d.z*3.,h*32.+d.z*4.);
        float cloud=clouds(wind+clouds(wind*.54)*.6);
        float cover=smoothstep(.35,.76,cloud)*smoothstep(.05,.24,y);
        sky=mix(sky,vec3(.26,.084,.162),cover*.78);
        sky+=vec3(.48,.22,.11)*glow((cloud-.48)*13.)*glow((y-.24)*8.);
        sky+=vec3(.93,.49,.11)*glow(dist*6.)+vec3(2.,1.7,.96)*(1.-smoothstep(.022,.024,dist));
        vec3 city=vec3(.095,.035,.066);
        sky=mix(sky,vec3(.42,.155,.14),.68*skyline(a,y,224.,37.));
        sky=mix(sky,vec3(.15,.062,.093),.92*skyline(a,y+.036,146.,13.));
        vec2 windows=vec2(a*948.,y*164.);
        float lit=step(.85,hash(dot(floor(windows),vec2(1.,121.))));
        city+=vec3(.55,.21,.057)*lit*panes(windows.x,.26,.1)*panes(windows.y,.24,.1);
        sky=mix(sky,city,skyline(a,y+.061,98.,73.));
        if(y>=0.) return sky;

        // Broken glints on distant water, tapering towards the skyline.
        vec2 water=d.xz/max(.08,-h);
        float ripple=noise2(water*vec2(13.,47.))*.65+noise2(water*vec2(25.,92.))*.35;
        float glint=length(normalize(d.xz)-normalize(sunDirection.xz));
        float path=glow(glint/(.035-.24*y+.03*ripple));
        vec3 sea=mix(vec3(.036,.024,.064),vec3(.36,.112,.127),ripple*glow(4.*y));
        sea+=vec3(1.45,.59,.13)*path*(.1+smoothstep(.48,.76,ripple))*glow(3.2*y);
        return mix(city,sea,smoothstep(0.,.006,-y));
    }
    vec3 panorama(vec3 d) {
        float a = atan(d.x,-d.z)/tau;
        vec3 color=backdrop;
        if(environmentId==1) color=studio(d);
        else if(environmentId==2) color=loft(a,d.y);
        else if(environmentId==4) color=sunset(d,a,d.y);

        // Fade architectural details near the zenith.
        return mix(color, environmentId==2 ? vec3(.68,.67,.64) : vec3(.014,.01,.036),
                   smoothstep(.22,.62,d.y));
    }
`;
