import * as T from "./vendor/three.module.js";
import {buildModel} from "./model.js";

// A screen-space long exposure of projected stars. Each instance spans its
// shutter interval in depth; the bright head is nearest to the viewer.
function starField(particles, uniforms) {
  const geometry = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(1,1);
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.attributes.position);
  const stars = particles.flatMap(p => [p.x,p.y,p.depth,p.group, p.y,-p.x,p.depth,3]);
  geometry.setAttribute("star", new T.InstancedBufferAttribute(new Float32Array(stars),4));
  const material = new T.ShaderMaterial({
    uniforms, depthWrite:false, depthTest:false, transparent:true, blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 star;
      uniform vec2 viewport, horizon;
      uniform float distanceFlown, speed;
      varying vec2 uvStar;
      varying float intensity, stretch;
      void main(){
        bool farField=star.w>2.5;
        float z = farField ? 1.14+fract(star.z-distanceFlown*.33) : .066 + fract(star.z-distanceFlown);
        float spread = min(viewport.x*.84,viewport.y*1.26);
        vec2 tip = star.xy*spread/z;
        vec2 tail = star.xy*spread/(z + speed*(farField ? .084 : .13+.089*star.w));
        vec2 dir = normalize(star.xy);
        float width = (.87+.38*star.w)*(1.+speed*.98)*(1.21-.47*z)*max(1.,viewport.y/850.);
        if(farField) width=max(.87,width*.68);
        float len = length(tip-tail);
        vec2 point = (tip+tail)*.5 + dir*position.x*(len+width*3.)
                        + vec2(-dir.y,dir.x)*position.y*width*3.;
        gl_Position = vec4(horizon+2.*point/viewport,.99,1.);
        uvStar = position.xy*2.;
        stretch = len/(len+width*3.);
        intensity = (.35+.29*star.w)*smoothstep(.07,.14,z)*(1.-smoothstep(.84,1.066,z));
        if(farField) intensity=(.31+speed*.24)*smoothstep(1.14,1.31,z)*(1.-smoothstep(1.98,2.14,z));
      }`,
    fragmentShader:`
      varying vec2 uvStar;
      varying float intensity, stretch;
      void main(){
        float r = uvStar.y*uvStar.y;
        float core = exp(-19.*r)+.18*exp(-3.8*r);
        float head = mix(exp(-8.*uvStar.x*uvStar.x),
            smoothstep(-1.,.6,uvStar.x)*(1.-smoothstep(.85,1.,uvStar.x)),stretch);
        gl_FragColor = vec4(.88,.933,1.,intensity*core*head);
      }`
  });
  const mesh = new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=-5;
  return mesh;
}

// One repeatable 65 cm tile. R = uneven finish, G = brushed grooves,
// B = scratches and chips, A = pits. Mipmaps keep it stable during the jump.
function metalTexture() {
  const size=512, mask=size-1;
  let seed=917;
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const data=new Uint8ClampedArray(size*size*4);
  const cloud=new Float32Array(size*size);
  for (let cells=4;cells<=256;cells*=2) {
    const noise=Float32Array.from({length:cells*cells},()=>random()-.5);
    const scale=cells/size, amount=109*Math.pow(4/cells,.25);
    for (let y=0;y<size;y++) {
      const row=y*scale|0, a=row*cells, b=((row+1)%cells)*cells;
      let v=y*scale-row;
      v=v*v*(3-2*v);
      for (let x=0;x<size;x++) {
        const left=x*scale|0, right=(left+1)%cells;
        let u=x*scale-left;
        u=u*u*(3-2*u);
        const top=noise[a+left]*(1-u)+noise[a+right]*u;
        const bottom=noise[b+left]*(1-u)+noise[b+right]*u;
        cloud[y*size+x]+=amount*(top+(bottom-top)*v);
      }
    }
  }
  for (let y=0;y<size;y++) {
    let hairline=0;
    for(let x=0;x<size;x++) {
      const i=y*size+x;
      hairline=hairline*.948+(random()-.5)*.52;
      data[i*4]=128+cloud[i];
      data[i*4+1]=128+hairline*112+(random()-.5)*67;
      data[i*4+3]=random()*255;
    }
  }
  // Fine cuts in groups, with broken ends and an occasional deeper gouge.
  for(let k=0;k<510;k++) {
    const x=random()*size, y=random()*size;
    const angle=(random()-.5)*(k%3 ? .36 : Math.PI);
    const dx=Math.cos(angle), dy=Math.sin(angle);
    const len=3+random()**4*45;
    for(let j=0;j<(k%9 ? 1 : 4);j++) {
      const offset=j*random()*5, strength=76+random()*171;
      for(let t=0;t<len;t+=.7) {
        if(random()<.1) continue;
        const u=Math.floor(x+dx*t-dy*offset)&mask;
        const v=Math.floor(y+dy*t+dx*offset)&mask;
        const index=(u+size*v)*4+2;
        data[index]=Math.max(data[index],strength*Math.min(1,t*.55,(len-t)*.24));
      }
    }
  }
  const map=new T.DataTexture(new Uint8Array(data.buffer),size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

function surface(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      attribute vec4 pigment, finish;
      varying vec3 world, n;
      varying vec4 paint, coating;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        n=transpose(mat3(viewMatrix))*normalMatrix*normal;
        paint=pigment;
        coating=finish;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D metalMap, cabinDepth;
      uniform vec2 viewport, lens, clipPlanes;
      uniform float speed, power, clockTime, contactSamples;
      varying vec3 world, n;
      varying vec4 paint, coating;

      // Sample other surfaces in a small view-space hemisphere around the
      // current fragment. Both the shaft and the stationary deck write depth.
      float contact(vec3 N){
        vec2 uv=gl_FragCoord.xy/viewport;
        vec3 p=(viewMatrix*vec4(world,1.)).xyz;
        vec3 axis=mat3(viewMatrix)*N;
        float f=clipPlanes.y, a=clipPlanes.x;
        float shade=0.;
        vec2 ray=vec2(.81,.586);
        for(int j=0;j<12;j++){
          if (float(j)>=contactSamples) break;
          float stepSize=(float(j)+1.)/12.;
          if (contactSamples<12.) stepSize*=1.5;
          vec2 sampleUV=uv+ray*(.0035+.112*stepSize*stepSize)*lens/(-2.*p.z);
          float z=texture2D(cabinDepth,sampleUV).r;
          float depth=a*f/(f-z*(f-a));
          vec3 q=vec3((sampleUV*2.-1.)/lens,-1.)*depth;
          vec3 delta=q-p;
          float r=max(length(delta),.0001);
          shade+=max(0.,dot(delta,axis)/r-.105)*(1.-smoothstep(.025,.175,r));
          ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
        }
        if (contactSamples<12.) shade*=1.5;
        return max(.16,exp(-.48*shade));
      }

      // A soft source reflected in a rough conductor or a painted surface.
      vec3 source(vec3 N,vec3 V,vec3 L,vec3 albedo,vec3 f0,float rough,float size){
        vec3 H=normalize(V+L);
        float nl=max(0.,dot(N,L)),nv=max(.05,dot(N,V));
        float nh=max(0.,dot(N,H)),vh=max(0.,dot(V,H));
        float alpha=rough*rough+size;
        float a2=alpha*alpha;
        float den=nh*nh*(a2-1.)+1.;
        float D=a2/(3.14159*den*den);
        float k=.5*alpha;
        float visibility=.25/(mix(nv,1.,k)*mix(nl,1.,k));
        vec3 F=f0+(1.-f0)*pow(1.-vh,5.);
        return nl*(albedo+F*D*visibility);
      }

      void main(){
        vec3 N=normalize(n);
        vec3 V=normalize(cameraPosition-world);
        vec2 uv=coating.xy/.65;
        vec4 m=texture2D(metalMap,uv);
        vec4 patina=texture2D(metalMap,uv*.31+.12);
        float steel=smoothstep(.45,.88,coating.w);
        float enamel=smoothstep(.01,.16,coating.w)*(1.-steel);
        float cloudy=m.r*.74+patina.r*.26;
        float cuts=m.b+.18*patina.b;
        float exposed=smoothstep(.53,.82,cloudy+.22*(m.a-.5)+.66*cuts);
        float chips=clamp(coating.z*(.1+1.49*exposed)+cuts*.46,0.,1.)*enamel;
        float metal=mix(.06,.9,max(steel,chips));
        float grooves=m.g-.5;
        float rough=clamp(.51-.24*steel-.19*chips+.32*(cloudy-.5)+.18*grooves,.17,.74);
        float height=(m.a-.5)*.00034+grooves*(.00056+.00052*steel)
                      -cuts*.00052+cloudy*.0011;
        vec3 dx=dFdx(world),dy=dFdy(world);
        vec3 r1=cross(dy,N),r2=cross(N,dx);
        float det=dot(dx,r1);
        vec3 slope=(dFdx(height)*r1+dFdy(height)*r2)*sign(det);
        float occlusion=contact(N);
        N=normalize(N-slope/max(abs(det),.000001));
        vec3 R=reflect(-V,N);
        vec3 base=mix(paint.rgb,vec3(.32,.33,.34),chips);
        base*=clamp(1.+(.5-cloudy)*1.1+grooves*.44+cuts*.26,.22,1.9);
        vec3 albedo=base*(1.-metal*.82);
        vec3 f0=mix(vec3(.032),base,metal);
        vec3 sky=vec3(.65,.805,1.);
        vec3 warm=vec3(1.,.45,.154);
        float ceiling=smoothstep(-1.5,-.6,world.y);
        float wash=speed*(1.+.12*sin(clockTime*26.+world.x*1.7+world.z));
        vec3 windowDir=normalize(vec3(.54*sin(clockTime*3.8)-.29,.76,-1.));
        vec3 light=source(N,V,windowDir,albedo,f0,rough,.096)*sky*(.68+2.55*wash);
        vec3 overhead=vec3(-1.62,1.2,-.64)-world;
        light+=source(N,V,normalize(overhead),albedo,f0,rough,.112)
              *vec3(.85,.92,1.)*(1.72/(1.+.48*dot(overhead,overhead)));
        // A broad sweep grazes one side of the frame before crossing the
        // opposite side. Only the window-facing facets catch the direct beam.
        float sweep=sin(clockTime*4.1);
        vec3 crosslight=normalize(vec3(1.25*sweep,.31,-.56));
        light+=source(N,V,crosslight,albedo,f0,rough,.072)*sky*wash*1.46;
        // The gauges shine across the central assembly. The ignition lamps
        // contribute only after the lever is seated.
        float side=world.x<0.?-1.:1.;
        vec3 dash=vec3(side*.68,-.795,-2.)-world;
        vec3 hot=vec3(side*.32,-.796,-2.03)-world;
        light+=source(N,V,normalize(dash),albedo,f0,rough,.18)
              *vec3(.22,.59,.73)*.41/(1.+10.*dot(dash,dash));
        light+=source(N,V,normalize(hot),albedo,f0,rough,.165)
              *warm*(.07+power*1.72)/(1.+26.*dot(hot,hot));

        // Elongated strips of sky skim the edge of the canopy. The warm
        // return comes from the instruments below the pilot's eyeline.
        float horizon=exp(-abs(R.y-.23+world.y*.09)*8./(rough+.22));
        float rim=pow(1.-clamp(dot(V,N),0.,1.),4.);
        float strip=exp(-abs(R.x+.42-.17*world.x)*10./(.15+rough))*smoothstep(-.5,.6,R.y);
        float streak=exp(-abs(R.y+.26-.29*sweep-.13*world.x)*7./(.24+rough));
        float windowMask=1.-smoothstep(-.48,.33,R.z);
        vec3 env=sky*(.043+.11*max(R.y,0.)+horizon*(1.24+wash*1.84)+strip*1.8);
        env+=sky*windowMask*(.2+wash*(.52+3.4*streak));
        env+=warm*(.038+power*.14)*max(0.,-R.y)*(1.-ceiling*.88);
        vec3 color=(light+albedo*(.056+.058*ceiling+.081*wash)
                   +env*(f0+.51*rim)*(1.-.69*rough))*occlusion*(.36+.64*ceiling);
        vec3 led=world-vec3(side*2.444,.146,-3.674);
        vec3 centerLed=world-vec3(0.,.86,-3.67);
        color+=warm*.021*occlusion*(exp(-12.*length(led))+exp(-12.*length(centerLed)));
        color*=1.+.21*wash;
        color=color/(1.+color*.86);
        if(paint.w>.5){
          float on=paint.w<1.5 ? 1. : smoothstep(paint.w-2.,paint.w-1.,power*7.);
          color=paint.rgb*(.009+on*(1.05+.14*m.a));
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
}

function glints(lamps,uniforms) {
  const geometry=new T.BufferGeometry();
  const data=new T.InterleavedBuffer(new Float32Array(lamps),7);
  geometry.setAttribute("position",new T.InterleavedBufferAttribute(data,3,0));
  geometry.setAttribute("pigment",new T.InterleavedBufferAttribute(data,4,3));
  return new T.Points(geometry,new T.ShaderMaterial({
    uniforms, depthWrite:false, transparent:true, blending:T.AdditiveBlending,
    vertexShader:`
      uniform vec2 viewport;
      uniform float power;
      attribute vec4 pigment;
      varying vec3 tint;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.z+=.015;
        gl_Position=projectionMatrix*p;
        float on=pigment.w<1.5 ? 1. : smoothstep(pigment.w-2.,pigment.w-1.,power*7.);
        float strength=pigment.b>pigment.r?.31:1.;
        tint=pigment.rgb*strength*on;
        gl_PointSize=clamp(viewport.y*.093/(-p.z),3.,82.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        vec2 d=gl_PointCoord-.5;
        gl_FragColor=vec4(tint,.26*exp(-17.*dot(d,d)));
      }`
  }));
}

export function createScene(canvas, particles, smooth) {
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  const scene=new T.Scene(), space=new T.Scene();
  const camera=new T.PerspectiveCamera(66,1,.055,16);
  const depth=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
  const depthOnly=new T.MeshDepthMaterial({colorWrite:false});
  const uniforms={
    contactSamples:{value:12},
    metalMap:{value:metalTexture()},cabinDepth:{value:depth.depthTexture},
    clipPlanes:{value:new T.Vector2(camera.near,camera.far)},lens:{value:new T.Vector2()},
    viewport:{value:new T.Vector2()}, horizon:{value:new T.Vector2()},
    power:{value:0},speed:{value:0}, clockTime:{value:0}, distanceFlown:{value:0}
  };
  const {hull,lever,lamps}=buildModel(surface(uniforms));
  const glow=glints(lamps,uniforms);
  scene.add(hull,lever,glow);
  const stars=starField(particles,uniforms);
  space.add(stars);
  renderer.autoClear=false;
  const touch=matchMedia("(pointer: coarse)");
  let portrait=0, previousFrame=0, slowFrames=0;
  function resize(w,h) {
    if (!w || !h) return;
    const ratio=Math.min(devicePixelRatio,1.65,Math.sqrt(2200000/(w*h)));
    renderer.setDrawingBufferSize(w,h,ratio);
    renderer.getDrawingBufferSize(uniforms.viewport.value);
    portrait=1-smooth(.56,1.45,w/h);
    camera.aspect=w/h;
    camera.fov=65+portrait*14;
    camera.updateProjectionMatrix();
    const projection=camera.projectionMatrix.elements;
    uniforms.lens.value.set(projection[0],projection[5]);
    depth.setSize(uniforms.viewport.value.x,uniforms.viewport.value.y);
    stars.geometry.instanceCount=2*(w<620?1600:particles.length);
  }
  function render({speed,time,sinceLock,travel,distance,looking,playing}) {
    // Only ease the cost of occlusion on a struggling small screen. Static
    // inspection, surface textures, silhouette and output resolution stay full.
    if (!playing || sinceLock<=-.68) {
      previousFrame=slowFrames=0;
      uniforms.contactSamples.value=12;
    } else if (camera.aspect<1 || touch.matches) {
      const now=performance.now();
      slowFrames=previousFrame && now-previousFrame>26 ? slowFrames+1 : 0;
      previousFrame=now;
      if (slowFrames>=5) uniforms.contactSamples.value=8;
    }
    const t=Math.max(0,sinceLock);
    const kick=Math.exp(-10*t)*Math.sin(56.55*t);
    const engine=smooth(0,.08,time)*(1-smooth(.1,.58,time));
    const thrust=smooth(.11,.81,time)-smooth(.91,1.7,time);
    const lean=Math.sin(time*4.2)*thrust;
    const shake=.006*kick+.0024*engine*Math.sin(69*time);
    camera.position.set(.039*lean-looking.x*.18,.06*thrust+shake+.05*portrait,.18*thrust+.25*portrait);
    camera.rotation.set(.022*thrust+looking.y*.31,looking.x*.49-.012*lean,-lean*.009+shake*.21,"YXZ");
    uniforms.horizon.value.set(camera.rotation.y*1.65/camera.aspect,-.12-camera.rotation.x*1.42);
    uniforms.speed.value=speed;
    uniforms.distanceFlown.value=distance;
    uniforms.clockTime.value=time;
    uniforms.power.value=smooth(0,.125,t);
    lever.rotation.x=-.27-travel*.73;
    renderer.setRenderTarget(depth);
    scene.overrideMaterial=depthOnly;
    glow.visible=false;
    renderer.clearDepth();
    renderer.render(scene,camera);
    scene.overrideMaterial=null;
    glow.visible=true;
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(space,camera);
    renderer.render(scene,camera);
  }
  function dispose() {
    for (const part of [hull,lever,stars,glow]) part.geometry.dispose();
    for (const material of [hull.material,stars.material,glow.material,depthOnly]) material.dispose();
    uniforms.metalMap.value.dispose();
    depth.dispose();
    renderer.dispose();
    canvas.width=canvas.height=1;
  }
  return {render,resize,dispose};
}
