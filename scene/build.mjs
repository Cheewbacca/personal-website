import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Vector3 } from './vendor/three.module.js';
import { buildModel } from './model.js';

const blockers = [];
function collect(matrix, geometry) {
  // Inscribed solids only. A triangle can disappear if all three vertices
  // are strictly inside the same convex, opaque part of the fixed hull.
  const cylinder = geometry.type==='CylinderGeometry';
  const box = geometry.type==='BoxGeometry' ? [.5,.5,.5] : geometry.userData.innerBox;
  if (!cylinder && !box) return;
  const [x,y,z] = box || [1,.5,1];
  const inverse = matrix.clone().invert();
  const center = new Vector3().setFromMatrixPosition(matrix);
  const bound = new Vector3(x,y,z).applyMatrix4(matrix).distanceToSquared(center);
  const radius = cylinder ? Math.cos(Math.PI/geometry.parameters.radialSegments) : 0;
  const local = new Vector3();
  function inside(point) {
    const p = local.copy(point).applyMatrix4(inverse);
    if (Math.abs(p.y)>=y-.0001) return false;
    return cylinder ? p.x*p.x+p.z*p.z < radius*radius-.0001 :
      Math.abs(p.x)<x-.0001 && Math.abs(p.z)<z-.0001;
  }
  // A smaller inscribed box also proves occlusion of parts *behind* it.
  // For a fixed eye, the shadow of a convex box is convex, so checking
  // all triangle corners suffices. Swap eye and target for the eye box.
  const half=[cylinder?radius*.7:x,y,cylinder?radius*.7:z].map(n=>n-.0002);
  const eyes=[];
  for (const px of [-.23,.23]) for(const py of [-.012,.13]) for(const pz of [-.001,.44])
    eyes.push(new Vector3(px,py,pz).applyMatrix4(inverse).toArray());
  function hides(point){
    local.copy(point).applyMatrix4(inverse);
    for(const e of eyes){
      let lo=.000001,hi=.999999;
      for(let axis=0;axis<3;axis++){
        const dir=local.getComponent(axis)-e[axis];
        if(Math.abs(dir)<1e-10) {
          if(Math.abs(e[axis])>=half[axis]) return false;
          continue;
        }
        const t=-e[axis]/dir,r=half[axis]/Math.abs(dir);
        lo=Math.max(lo,t-r);
        hi=Math.min(hi,t+r);
        if(hi<=lo) return false;
      }
    }
    return true;
  }
  blockers.push({center,bound,inside,hides});
}

const {hull,lever} = buildModel(undefined,collect);
const {index,attributes:{position}} = hull.geometry;
const mask = Buffer.alloc(Math.ceil(index.count/24));
const a=new Vector3(), b=new Vector3(), c=new Vector3();
const normal=new Vector3(), edge=new Vector3(), eye=new Vector3();
let back=0, buried=0;
for (let i=0;i<index.count;i+=3) {
  a.fromBufferAttribute(position,index.getX(i));
  b.fromBufferAttribute(position,index.getX(i+1));
  c.fromBufferAttribute(position,index.getX(i+2));
  normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
  // Enclose ALL camera positions in scene.js including shake, drag and
  // portrait offsets, then test the most favourable corner for this face.
  eye.set(normal.x>0?.23:-.23,normal.y>0?.13:-.012,normal.z>0?.44:-.001);
  if (normal.dot(eye.sub(a))<-.00001) { back++; continue; }
  if (blockers.some(s=>s.center.distanceToSquared(a)<=s.bound*3+.002 &&
    ((s.inside(a) && s.inside(b) && s.inside(c)) || (s.hides(a) && s.hides(b) && s.hides(c))))) {
    buried++;
    continue;
  }
  const t=i/3;
  mask[t>>3] |= 1<<(t&7);
}

// All surviving triangles must retain their exact original attributes,
// including UV offsets, surface normals, and vertex order.
const compact=buildModel(undefined,undefined,mask.toString('latin1'));
const out=compact.hull.geometry;
let k=0;
for(let i=0;i<index.count;i++){
  const tri=Math.floor(i/3);
  if (!(mask[tri>>3] & (1<<(tri&7)))) continue;
  const src=index.getX(i),dst=out.index.getX(k++);
  for(const [name,attr] of Object.entries(out.attributes)){
    for(let j=0;j<attr.itemSize;j++) {
      assert(attr.getComponent(dst,j)===hull.geometry.attributes[name].getComponent(src,j),name);
    }
  }
}
assert.equal(k,out.index.count);
assert.deepEqual(compact.lever.geometry.attributes.position.array,lever.geometry.attributes.position.array);
function bytes({geometry:g}){
  return Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,g.index.array.byteLength);
}
console.log({beforeBytes:bytes(hull)+bytes(lever),afterBytes:bytes(compact.hull)+bytes(compact.lever)});

const result=await build({
  absWorkingDir:fileURLToPath(new URL('.',import.meta.url)),
  entryPoints:['scene.js'], outfile:'../site/hyperdrive/three/scene.min.js',
  format:'esm', platform:'browser', target:'es2020', bundle:true, minify:true,
  define:{__VISIBLE__:JSON.stringify(mask.toString('base64'))},
  legalComments:'inline', metafile:true,
});
const total=(index.count+lever.geometry.index.count)/3;
console.log({total,back,buried,kept:total-back-buried,js:Object.values(result.metafile.outputs)[0].bytes});
