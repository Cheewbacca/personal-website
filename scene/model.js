import * as T from "./vendor/three.module.js";

// Pilot at the origin, +Y up. Dimensions are in metres. Bake fixed parts into
// one indexed mesh, keeping the throttle on its own mechanical pivot.
const vec = (x,y,z) => new T.Vector3(x,y,z);
const pi = Math.PI;
const rubber = 0x161616, recess = 0x08090a, iron = 0x393a3a, steel = 0x656563;
const alloy = 0x90908a, shell = 0x292b2c, bronze = 0x88462a;
const amber = 0xff973e, ivory = 0xffdfad, ice = 0x94dafa, red = 0xf34e2b;
const pivotY = -.975, pivotZ = -1.935;

// build.mjs supplies one bit per stationary triangle. The editable, unbundled
// scene remains a full reference model. The moving lever is never culled.
const hullMask = typeof __VISIBLE__ === "string" ? atob(__VISIBLE__) : "";

function batch(material, mask="", collect) {
  const positions = [], normals = [], pigments = [], finishes = [], indices = [], lamps = [];
  let originalVertex=0, triangle=0;
  let remap=new Int32Array(128);
  const matrix = new T.Matrix4(), nmat = new T.Matrix3(), v = new T.Vector3();
  const cache = new Map();
  const root = new T.Group();
  function group(parent,x,y,z,rx=0,ry=0,rz=0) {
    const part = new T.Group();
    part.position.set(x,y,z);
    part.rotation.set(rx,ry,rz,"YXZ");
    parent.add(part);
    return part;
  }
  function stamp(parent, geometry, color, emission = 0, size = [1,1,1]) {
    parent.updateWorldMatrix(true,false);
    matrix.copy(parent.matrixWorld).scale(v.fromArray(size));
    nmat.getNormalMatrix(matrix);
    const {position,normal} = geometry.attributes;
    const base = originalVertex;
    originalVertex += position.count;
    if (collect) collect(matrix,geometry,positions.length/3);
    const tint = new T.Color(color);
    // Project in the part's own machining direction before baking transforms.
    // The third component identifies chamfers on extrusions, not triangle edges.
    const metal = color===alloy ? 1 : color===steel ? .83 : color===bronze ? .54
      : color===iron ? .31 : color===shell ? .19 : 0;
    const turned = geometry.type==="CylinderGeometry";
    const extruded = geometry.type==="ExtrudeGeometry";
    const arch = geometry.userData.ring;
    const offset = base*.618034 % 1;
    function addVertex(i) {
      const x=position.getX(i)*size[0], y=position.getY(i)*size[1], z=position.getZ(i)*size[2];
      const face=Math.abs(normal.getZ(i));
      let u=x, w=y, edge=0;
      if (turned) {
        u=y;
        w=geometry.attributes.uv.getX(i)*size[0]*2*pi;
        edge=.23;
      } else if (extruded) {
        edge=face>.02 && face<.998 ? .84 : 0;
        if (arch) {
          const [rx,ry,cy]=arch;
          u=Math.atan2(x/rx,(y-cy)/ry)*rx;
          w=Math.hypot(x/rx,(y-cy)/ry)*ry+z;
        } else if (Math.abs(normal.getX(i))>.7) {
          u=y;
          w=z;
        } else if (face<.7) w=z;
        else if (geometry.userData.vertical) { u=y; w=x; }
      }
      finishes.push(u+offset,w+offset*.7,edge,metal);
      v.fromBufferAttribute(position,i).applyMatrix4(matrix);
      positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(normal,i).applyNormalMatrix(nmat);
      normals.push(v.x,v.y,v.z);
      pigments.push(tint.r,tint.g,tint.b,emission);
    }
    const idx = geometry.index?.array;
    const count=idx ? idx.length : position.count;
    if (!mask) {
      for (let i=0;i<position.count;i++) addVertex(i);
      for (let i=0;i<count;i++) indices.push(base+(idx ? idx[i] : i));
    } else {
      if (position.count>remap.length) remap=new Int32Array(position.count);
      remap.fill(-1,0,position.count);
      const p=position.array, n=normal.array;
      for (let i=0;i<count;i+=3,triangle++) {
        if (!(mask.charCodeAt(triangle>>3) & (1<<(triangle&7)))) continue;
        for (let k=i;k<i+3;k++) {
          const j=idx ? idx[k] : k;
          // Extruded bevels emit two separate triangles per quad. Weld
          // only exact matches, keeping hard normals and texture seams.
          if (!idx && remap[j]<0) {
            for(let a=j-1;a>=0 && a>=j-5;a--) {
              if(remap[a]>=0 && p[3*a]===p[3*j] && p[3*a+1]===p[3*j+1] && p[3*a+2]===p[3*j+2]
                 && n[3*a]===n[3*j] && n[3*a+1]===n[3*j+1] && n[3*a+2]===n[3*j+2]) {
                remap[j]=remap[a];
                break;
              }
            }
          }
          if (remap[j]<0) {
            remap[j]=positions.length/3;
            addVertex(j);
          }
          indices.push(remap[j]);
        }
      }
    }
    if (emission) lamps.push(...parent.getWorldPosition(v).toArray(),tint.r,tint.g,tint.b,emission);
  }
  const unit = new T.BoxGeometry();
  function box(parent,x,y,z,w,h,d,color,b=0,emission=0) {
    const pivot = group(parent,x,y,z);
    if (!b) stamp(pivot,unit,color,emission,[w,h,d]);
    else {
      const key = [w,h,d,b].join("/");
      if (!cache.has(key)) {
        const depth = Math.max(.0001,d-2*b);
        const a=w/2-b, c=h/2-b, cut=Math.min(b*1.2,a*.6,c*.6);
        const outline = new T.Shape();
        outline.moveTo(-a+cut,-c);
        for (const [u,v] of [[a-cut,-c],[a,-c+cut],[a,c-cut],[a-cut,c],[-a+cut,c],[-a,c-cut],[-a,-c+cut]])
          outline.lineTo(u,v);
        outline.closePath();
        const g = new T.ExtrudeGeometry(outline,{depth,bevelThickness:b,bevelSize:b,bevelSegments:2});
        g.userData.vertical=h>w;
        if (collect) g.userData.innerBox=[a-cut*.51,c-cut*.51,d/2];
        cache.set(key,g.translate(0,0,-depth/2));
      }
      stamp(pivot,cache.get(key),color,emission);
    }
  }
  const cylinder = new T.CylinderGeometry(1,1,1,16);
  const stud = new T.CylinderGeometry(1,1,1,6);
  function rod(parent,from,to,r,color,hex=false) {
    const p = vec(...from), q = vec(...to), axis=q.clone().sub(p);
    const center = p.lerp(q,.5);
    const pivot = group(parent,center.x,center.y,center.z);
    pivot.quaternion.setFromUnitVectors(vec(0,1,0),axis.clone().normalize());
    stamp(pivot,hex ? stud : cylinder,color,0,[r,axis.length(),r]);
  }
  function screw(parent,x,y,z,r=.014) {
    rod(parent,[x,y,z],[x,y,z+.008],r*1.35,recess);
    rod(parent,[x,y,z+.008],[x,y,z+.016],r,steel,true);
    rod(parent,[x,y,z+.016],[x,y,z+.017],r*.48,rubber,true);
  }
  function emit(parent,x,y,z,w,h,tint,mode=1) {
    box(parent,x,y,z,w,h,.007,tint,0,mode);
  }
  function mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
    g.setAttribute("pigment",new T.Float32BufferAttribute(pigments,4));
    g.setAttribute("finish",new T.Float32BufferAttribute(finishes,4));
    g.setIndex(indices);
    return new T.Mesh(g,material);
  }
  return {root,group,box,rod,screw,emit,mesh,lamps,stamp};
}

function canopy({root,group,box,rod,screw,emit,stamp}) {
  // Elliptical pressure rings with concentric gaskets, ribbing and fasteners.
  const rings = [[3.44,2.64,-1.69,-4.04],[2.83,2.15,-.52,-2.43],[2.56,2.05,-.37,-.95]];
  function edge([rx,ry,cy,z],a,offset=0) {
    return [(rx+offset)*Math.sin(a),cy+(ry+offset)*Math.cos(a),z];
  }
  function band(ring,r,w,d,z,color) {
    const depth=ring[3];
    const shape = new T.Shape();
    const start=-pi*.68,end=pi*.68;
    for (let j=0;j<=96;j++) {
      const [x,y]=edge(ring,start+(end-start)*j/96,r+w/2);
      if (!j) shape.moveTo(x,y); else shape.lineTo(x,y);
    }
    for (let j=96;j>=0;j--) {
      const [x,y]=edge(ring,start+(end-start)*j/96,r-w/2);
      shape.lineTo(x,y);
    }
    shape.closePath();
    const b = Math.min(.014,w/4,d/4);
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelSegments:2,bevelThickness:b,bevelSize:b,curveSegments:4});
    g.userData.ring=ring;
    stamp(group(root,0,0,depth+z-d/2),g,color);
  }
  for (const ring of rings) {
    band(ring,0,.215,.235,0,shell);
    band(ring,-.146,.058,.167,-.032,rubber);
    band(ring,.154,.056,.14,-.028,rubber);
    band(ring,-.082,.028,.05,.116,steel);
    band(ring,.091,.025,.045,.124,alloy);
    band(ring,.005,.108,.033,.116,iron);
    band(ring,.041,.009,.019,.137,recess);
    for (let i=-16;i<=16;i++) {
      const a=i*.087;
      const [x,y,z]=edge(ring,a);
      const joint=group(root,x,y,z+.136,0,0,-Math.atan2(ring[1]*Math.sin(a),ring[0]*Math.cos(a)));
      if (i%4===2 || i%4===-2) {
        box(joint,0,0,.004,.011,.16,.011,recess);
        box(joint,.013,0,.006,.006,.16,.012,steel);
      } else screw(joint,0,0,0,.017);
    }
  }

  for (const a of [-1.34,-.79,0,.79,1.34]) {
    const [x,y,z]=edge(rings[0],a);
    const foot=group(root,x,y-.055,z+.204,0,0,-a*.82);
    box(foot,0,.063,0,.377,.392,.156,rubber,.038);
    box(foot,0,.055,.064,.312,.348,.119,iron,.026);
    box(foot,0,-.031,.129,.25,.158,.046,shell,.012);
    box(foot,0,-.036,.155,.157,.065,.017,recess,.006);
    for (let j=-2;j<=2;j++) emit(foot,j*.023,-.036,.166,.015,.018,amber);
    for (const side of [-1,1]) screw(foot,.104*side,-.079,.156,.012);
    for (const s of [-1,1]) {
      // Replaceable clamp shoes with a seam and a small witness mark.
      box(foot,s*.165,.08,.05,.061,.29,.139,steel,.012);
      box(foot,s*.166,.065,.121,.024,.194,.006,rubber);
      box(foot,s*.166,.002,.126,.025,.017,.004,bronze);
      screw(foot,s*.165,.19,.12,.013);
    }

    for (let n=0;n<2;n++) {
      const p=vec(...edge(rings[n],a)), q=vec(...edge(rings[n+1],a));
      const length=p.distanceTo(q);
      const beam=group(root,...p.lerp(q,.5).toArray());
      const dir=q.sub(vec(...edge(rings[n],a))).normalize();
      const lateral=vec(Math.cos(a),-Math.sin(a),0);
      const normal=lateral.clone().cross(dir).normalize();
      beam.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(dir.clone().cross(normal),dir,normal));
      box(beam,0,0,0,.253,length,.184,rubber,.018);
      box(beam,0,0,.042,.198,length,.155,iron,.025);
      box(beam,0,0,.121,.135,length*.94,.013,shell,.005);
      for (const s of [-1,1]) {
        rod(beam,[s*.109,-length*.49,.095],[s*.109,length*.49,.095],.021,steel);
        rod(beam,[s*.135,-length*.49,.043],[s*.135,length*.49,.043],.013,rubber);
        for(const t of [-.32,-.12,.12,.32]) {
          box(beam,s*.111,length*t,.09,.056,.041,.071,shell,.008);
          screw(beam,s*.072,length*t,.127,.01);
        }
      }
      for (let i=-2;i<=2;i++) {
        box(beam,0,length*.185*i,.133,.112,length*.166,.014,iron,.006);
        box(beam,0,length*.185*i+.041,.141,.083,.009,.004,rubber);
      }
      if(n===0) {
        // Narrow tubes along the pressure ribs, with dark retaining collars.
        const s=a<0?-1:1;
        for(let j=0;j<2;j++) {
          const x=s*(.147+j*.022);
          rod(beam,[x,-length*.454,.072],[x,length*.454,.072],.0105,j?steel:shell);
        }
        for(const t of [-.45,-.24,.01,.24,.45]) {
          box(beam,s*.14,length*t,.072,.096,.039,.052,rubber,.007);
          box(beam,s*.14,length*t,.092,.095,.019,.023,steel,.004);
        }
      }
    }
  }
}

function consoleDeck({root,group,box,rod,screw,emit}) {
  // Tilted deck. Each local +Z points out of its instrument face.
  // Keep the backing shell behind the sloping instrument faces, including
  // the lower row of toggle switches when viewed from the side.
  box(root,0,-1.68,-2.72,5.4,1.06,.71,rubber,.08);
  box(root,0,-2.81,-1.91,6.5,1.88,2.92,recess,.09);
  const desk=group(root,0,-1.13,-2.19,-.83);
  box(desk,0,-.25,-.18,4.85,1.65,.35,shell,.058);
  box(desk,0,.42,.017,3.46,.115,.16,iron,.02);
  box(desk,0,.436,.081,3.41,.032,.054,steel,.009);
  box(desk,0,.395,.091,3.37,.019,.033,rubber);
  box(desk,0,-.4,.012,.448,1.49,.20,iron,.035);
  box(desk,0,-.136,.085,.343,.928,.145,rubber,.024);
  // A recessed run of shutters closes the throttle track toward the seat.
  box(desk,0,-.784,.134,.346,.596,.055,shell,.018);
  for (let j=0;j<16;j++) {
    box(desk,0,-.547-j*.031,.165,.297,.021,.022,j%4?rubber:iron,.005);
  }
  for (const s of [-1,1]) {
    box(desk,.12*s,-.11,.158,.052,.741,.016,recess,.006);
    box(desk,.165*s,-.11,.167,.021,.77,.031,steel,.008);
    for(let j=0;j<17;j++) box(desk,s*.199,.24-j*.034,.117,j%4?.012:.022,.003,.006,alloy);
    box(desk,s*.325,.09,.115,.15,.53,.212,shell,.021);
    for(let j=0;j<7;j++) {
      box(desk,s*.327,.278-j*.047,.221,.09,.03,.008,rubber);
      emit(desk,s*.327,.278-j*.047,.226,.071,.016,j<2?ivory:amber,2+j);
    }
    // Recessed telemetry instruments and switch banks.
    const module=group(desk,s*.756,.052,.046,0,-.065*s,0);
    box(module,0,0,0,.67,.703,.145,rubber,.031);
    box(module,0,.01,.058,.627,.667,.072,iron,.014);
    box(module,0,.098,.093,.567,.397,.06,recess,.022);
    box(module,0,.098,.123,.505,.329,.014,0x0b161b,.006);
    for (const sign of [-1,1]) {
      box(module,sign*.254,.096,.129,.009,.298,.01,steel,.003);
      for (let j=0;j<3;j++) box(module,sign*(.178+j*.019),-.069,.134,.01,.008,.004,alloy);
    }
    for (const k of [-1,1]) {
      screw(module,k*.278,.298,.095);
      screw(module,k*.278,-.273,.095);
      for (let i=0;i<6;i++) box(module,k*.22,.204-i*.045,.132,.03,.003,.004,steel);
    }
    for (let i=0;i<12;i++) emit(module,-.219+.04*i,.237,.136,.025,.005,i%5?ice:amber);
    for (let j=0;j<3;j++) {
      box(module,0,.037+j*.052,.131,.399,.003,.003,0x345260);
    }
    if (s<0) {
      for(let j=0;j<36;j++) {
        const t=j*pi/18;
        const mark=group(module,.107*Math.sin(t),.085+.107*Math.cos(t),.137,0,0,-t);
        emit(mark,0,0,0,.006,j%3?.011:.021,j<8?amber:ice);
      }
      emit(module,0,.085,.139,.128,.005,ivory);
      emit(module,0,.085,.139,.006,.065,ivory);
    } else {
      for(let i=0;i<24;i++) {
        const h=.032+.077*(1+Math.cos(i*.51))*.5+.034*Math.sin(i*5)**2;
        emit(module,-.181+i*.0157,.009+h/2,.136,.008,h,i>18?amber:ice);
      }
    }
    for(let j=0;j<6;j++) {
      const x=-.209+j*.083;
      box(module,x,-.191,.105,.071,.09,.052,rubber,.012);
      box(module,x,-.179,.134,.053,.056,.028,j%4===0?bronze:steel,.006);
      for (let k=-1;k<=1;k++) box(module,x,-.18+k*.011,.149,.041,.004,.003,iron);
      emit(module,x,-.139,.129,.033,.007,j%3?amber:red);
    }
    box(module,0,-.265,.097,.45,.014,.005,rubber);
    for (const k of [-1,1]) {
      box(module,.204*k,-.265,.102,.041,.006,.003,alloy);
    }
    const bank=group(desk,s*1.348,.015,.046,0,-.12*s);
    box(bank,0,0,0,.46,.684,.15,rubber,.022);
    box(bank,0,.006,.07,.413,.64,.062,iron,.012);
    for (const k of [-1,1]) {
      screw(bank,k*.17,.278,.103,.01);
      screw(bank,k*.17,-.268,.103,.01);
    }
    for(let i=-1;i<=1;i++) {
      const x=i*.12;
      for(let j=0;j<3;j++) {
        const y=.142-.167*j;
        rod(bank,[x,y,.106],[x,y,.134],.045,rubber);
        rod(bank,[x,y,.134],[x,y,.145],.032,steel,true);
        const throwY = (i===s && j!==1) || j===2 ? -.036 : .038;
        rod(bank,[x,y,.145],[x,y+throwY,.219],.012,alloy);
        rod(bank,[x,y,.145],[x,y+throwY*.23,.162],.023,shell);
        rod(bank,[x,y+throwY*.69,.196],[x,y+throwY,.224],.019,s===1&&j===1?bronze:rubber);
        rod(bank,[x,y+throwY*.68,.195],[x,y+throwY*.73,.2],.021,steel);
        emit(bank,x,y+.069,.105,.036,.009,j===0?amber:ivory);
      }
    }
    // Raised housings on either side of the pilot, conduits and cooling fins.
    const side=group(root,2.08*s,-1.045,-2.08,-.59,-.45*s,.11*s);
    box(side,0,-.215,-.12,1.06,1.36,.53,rubber,.065);
    box(side,0,.01,.08,.95,.79,.227,iron,.052);
    box(side,0,.05,.174,.828,.583,.116,shell,.031);
    box(side,0,.146,.218,.727,.262,.054,recess,.013);
    for(let j=0;j<8;j++) box(side,0,.032+.032*j,.246,.691,.016,.024,iron,.004);
    for (const k of [-1,1]) {
      box(side,k*.243,.146,.247,.015,.247,.028,shell,.004);
      screw(side,k*.372,.279,.235,.012);
      screw(side,k*.372,-.183,.235,.012);
    }
    for(let j=-3;j<=3;j++) {
      box(side,j*.092,-.123,.246,.072,.107,.056,rubber,.016);
      if(j%3!==0)emit(side,j*.092,-.115,.276,.041,.023,j%2?amber:ice);
    }
    for(let j=0;j<3;j++) {
      const x=(1.65+.06*j)*s;
      rod(desk,[x,-.67,.125],[x,.341,.125],.025,j===1?bronze:rubber);
      rod(desk,[x,-.68,.125],[x,-.622,.125],.032,steel);
    }
    box(desk,s*1.712,-.701,.095,.249,.125,.161,shell,.021);
    for(const y of [-.256,.174]) box(desk,s*1.712,y,.125,.216,.045,.081,steel,.008);
    const rim=group(root,3.059*s,-1.961,-2.21,0,-s*.15);
    box(rim,0,0,0,.53,1.82,3.49,shell,.065);
    for (let k=0;k<3;k++) {
      rod(rim,[-.26*s,.888-k*.079,-1.76],[-.26*s,.888-k*.079,1.74],.036,k===0?steel:rubber);
    }
    for(let k=0;k<7;k++) {
      box(rim,-.266*s,.54,-1.56+k*.5,.08,.68,.092,iron,.013);
    }
    const lower=group(desk,s*.706,-.647,.056,0,-.04*s);
    box(lower,0,0,0,.883,.608,.143,rubber,.032);
    box(lower,0,0,.069,.819,.562,.052,shell,.014);
    for (let j=0;j<3;j++) {
      const x=s*(j-1)*.246;
      box(lower,x,.037,.095,.202,.33,.024,recess,.01);
      rod(lower,[x,.074,.114],[x,.074,.152],.085,iron);
      rod(lower,[x,.074,.15],[x,.074,.213],.067,rubber);
      box(lower,x,.108,.215,.009,.044,.004,alloy);
      for (const k of [-1,1]) {
        box(lower,x+.043*k,-.065,.124,.068,.074,.046,iron,.008);
        if(j===1 || k===s) emit(lower,x+.043*k,-.061,.151,.044,.009,j===1?amber:ivory);
      }
      box(lower,x,-.191,.105,.201,.019,.014,rubber);
    }
    for (const k of [-1,1]) screw(lower,k*.352,.222,.096);
    box(desk,.189*s,-.082,.174,.105,.313,.154,iron,.021);
    rod(root,[s*.145,pivotY,pivotZ],[s*.24,pivotY,pivotZ],.108,iron);
    rod(root,[s*.145,pivotY,pivotZ],[s*.222,pivotY,pivotZ],.115,rubber);
    rod(root,[0,pivotY,pivotZ],[s*.177,pivotY,pivotZ],.063,shell);
    for(let j=0;j<19;j++) {
      const t=j*.17;
      const gear=group(root,s*.185,pivotY+.115*Math.sin(t),pivotZ+.115*Math.cos(t),-t);
      box(gear,0,0,0,.071,.01,.015,steel);
    }
  }
}

export function buildModel(material, collect, mask=hullMask) {
  const fixed=batch(material,mask,collect);
  canopy(fixed);
  consoleDeck(fixed);
  const handle=batch(material);
  const {rod,root}=handle;
  for(const s of [-1,1]) {
    const x=s*.129;
    rod(root,[x,0,0],[x,.472,0],.025,alloy);
    rod(root,[x,.02,0],[x,.161,0],.038,iron);
    rod(root,[x,.397,0],[x,.468,0],.038,steel);
    for (let j=0;j<3;j++) rod(root,[x,.356+.013*j,0],[x,.362+.013*j,0],.026,rubber);
    rod(root,[s*.108,.47,0],[s*.169,.47,0],.056,iron);
    rod(root,[s*.131,.47,0],[s*.14,.47,0],.057,bronze);
    rod(root,[s*.17,.47,0],[s*.176,.47,0],.041,steel);
  }
  rod(root,[-.11,.47,0],[.11,.47,0],.04,rubber);
  for(let j=-9;j<=9;j++) rod(root,[j*.011-.003,.47,0],[j*.011+.003,.47,0],.0425,iron);
  const lever=handle.mesh();
  lever.position.set(0,pivotY,pivotZ);
  lever.scale.y=.91;
  return {hull:fixed.mesh(), lever, lamps:fixed.lamps};
}
