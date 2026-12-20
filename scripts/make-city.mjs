// Offline. No generator or image processing dependencies ship to browsers.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { designs, plans } from '../city-plans.mjs';

const sharp = createRequire(import.meta.url)('sharp');
const root = new T.Group();
const material = new T.MeshStandardMaterial({ name:'Quayside', vertexColors:true });
const brick = 0, lime = 1, stone = 2, oak = 3;
const iron = 0x64696a, ivory = 0xffedc9, slate = 0x465155;
const paints = [0x41746e,0x994738,0x475972,0x72835a,0xd69552,0x56464a];
let pieces = [];
function finish(name) {
  const mesh = new T.Mesh(mergeGeometries(pieces),material);
  mesh.name = name;
  root.add(mesh);
  pieces = [];
}

// Project a face at a time, keeping UVs inset from adjacent atlas tiles.
function box(x,y,z,w,h,d,tile=stone,tint=0xffffff,roll=0,tilt=0) {
  const g = new T.BoxGeometry(w,h,d);
  const { position:p, normal:n, uv } = g.attributes;
  const colors = [];
  const color = new T.Color(tint);
  for (let i=0; i<p.count; i++) {
    const side = n.getX(i) !== 0, flat = n.getY(i) !== 0;
    const u = side ? p.getZ(i) : p.getX(i);
    const v = flat ? p.getZ(i) : p.getY(i);
    const wide = side ? d : w, tall = flat ? d : h;
    const size = [4.6,4,3.5,2.2][tile];
    const du = Math.min(.976,wide/size), dv = Math.min(.976,tall/size);
    const a = .5 + u/wide, b = .5 + v/tall;
    const s = .012 + du*a + (.976-du)*(.5+.48*Math.cos(y*7+z));
    const t = .012 + dv*b + (.976-dv)*(.5+.48*Math.sin(x*7+z));
    uv.setXY(i, ((tile%2)+s)/2, (Math.floor(tile/2)+1-t)/2);
    const shade = (flat && n.getY(i)<0 ? .5 : h>1 ? .68+.32*b : 1) * (tile===stone ? 2.35 : 1.56);
    colors.push(...color.clone().multiplyScalar(shade).toArray());
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.rotateZ(roll).rotateX(tilt).translate(x,y,z);
  pieces.push(g);
}
function partition(x,y,z,w,d) {
  box(x,y+1.45,z,w,2.9,d,lime,0xe6dccf);
  box(x,y+.095,z,w+.015,.19,d+.015,oak,0xa69781);
}
function stairs(w,level,levels,far) {
  const y = level*3;
  box((w-2.55)/2,y-.08,.65,w+2.95,.16,1.7);
  if (level) {
    box((w-2.55)/2,y+1,1.42,w+2.95,.07,.07,stone,iron);
    box((w-2.55)/2,y+.33,1.42,w+2.95,.05,.05,stone,iron);
    for (let x=-2.69;x<w+.2;x+=far?1.5:.38) box(x,y+.5,1.42,.037,1,.037,stone,iron);
    box(w+.13,y+.5,.68,.07,1,1.44,stone,iron);
  }
  if (level===levels-1) return;
  box(-2.67,y+1.5,-2.05,.14,3,3.88,brick);
  box(-1.48,y+1.5,-3.91,2.54,3,.16,brick);
  box(-1.48,y+1.41,-3.14,2.53,.18,1.42);
  if (far) return;
  for (let i=0;i<9;i++) {
    const rise = (i+1)/6, z = -.2-(i+.5)*2.24/9;
    for (const [x,h] of [[-2.04,rise],[-.84,3+1/6-rise]]) {
      box(x,y+h-.1,z,1.17,.2,.25);
      box(x,y+h-.023,z,1.17,.044,.254,stone,0xe4d7c5);
    }
  }
  for (const sign of [-1,1]) {
    box(-1.475,y+2.45+.75*sign,-1.32,.07,.07,2.73,stone,iron,0,sign*.59);
    for (let k=0;k<5;k++) box(-1.475,y+1.95+sign*(1.5-k*.375),-.22-k*.55,.04,1,.04,stone,iron);
  }
}

for (const plan of designs) for (const far of [false,true]) {
  const { span, units=1, levels=1, depth:d, partition:split, passages, dividers } = plan;
  const w = span*units;
  for (let level=0; level<levels; level++) {
    const y = level*3;
    box(w/2,y-.085,-d/2,w,.17,d,oak);
    if (level===levels-1) box(w/2,y+2.935,-d/2,w,.13,d,stone);
    if (levels>1) stairs(w,level,levels,far);
    if (far) continue;
    for (let unit=0;unit<units;unit++) {
      const u = unit*span;
      if (unit) partition(u+.03,y,-d/2,.06,d);
      // Wall-mounted fixtures stay inside the existing collision envelope.
      const lampX = u+span*.52, lampZ=-(split || 5)*.54;
      box(lampX,y+2.72,lampZ,.035,.28,.035,stone,iron);
      box(lampX,y+2.56,lampZ,.49,.09,.49,stone,iron);
      box(lampX,y+2.5,lampZ,.43,.065,.43,stone,ivory);
      const nearWall = u+(unit ? .06 : .2);
      const pictureZ = -(split || 3)*.57;
      box(nearWall+.025,y+1.62,pictureZ,.055,.79,1.13,oak,0x775d42);
      box(nearWall+.06,y+1.62,pictureZ,.025,.68,1.02,stone,ivory);
      box(nearWall+.08,y+1.62,pictureZ,.018,.57,.91,lime,paints[Math.floor(level+unit+span)%6]);
      box(u+span/2,y+.33,-d+.211,span-.35,.62,.04,oak,0x978474);
      if (!unit) {
        box(.217,y+.33,-d/2,.035,.62,d-.39,oak,0x978474);
        box(.231,y+.65,-d/2,.055,.045,d-.39,oak,0xb2855b);
      }
      if (unit===units-1) {
        box(w-.217,y+.33,-d/2,.035,.62,d-.39,oak,0x978474);
        box(w-.231,y+.65,-d/2,.055,.045,d-.39,oak,0xb2855b);
      }
      if (plan.entry) {
        for (const side of [4,6]) {
          let start=0;
          for (const end of [...(side===4?[1.11,4.51]:[1.11,4.51,8.06]),d+.46]) {
            partition(side,y,-(start+end-.46)/2,.12,end-.46-start);
            start=end+.46;
          }
          for (const dz of side===4?[3.6]:[3.6,7]) partition(side===4?2:8,y,-dz,4,.12);
        }
      } else {
        let start=0;
        for (const end of [...passages,span+.46]) {
          partition(u+(start+end-.46)/2,y,-split,end-.46-start,.12);
          start=end+.46;
        }
        for (const dx of dividers) partition(u+dx,y,-(split+d)/2,.12,d-split);
      }
    }
  }
  finish(plan.name+(far?'Far':''));
}

// All swinging doors use the same left-hand pivot and panel geometry.
box(.49,1.065,0,.98,2.13,.085,stone,0x536959);
for (const y of [.54,1.55]) for (const z of [-.05,.05]) {
  box(.49,y,z,.78,.8,.026,stone,0x384647);
  box(.49,y,z*1.2,.7,.72,.025,stone,0x69786b);
}
for (const side of [-1,1]) {
  box(.84,1,side*.083,.095,.29,.044,stone,ivory);
  box(.765,1.04,side*.127,.19,.035,.055,stone,iron);
}
finish('EntryLeaf');

function windowFrame(x,y,w,paint,seed) {
  for (const sign of [-1,1]) {
    box(x+sign*w/2,y,0,.09,1.48,.23,stone,ivory);
    box(x,y+sign*.71,.03,w+.25,.115,.34,stone,ivory);
  }
  box(x,y,0,.055,1.39,.09,stone,iron);
  box(x,y+.24,0,w,.05,.08,stone,iron);
  if (seed%3===0) {
    for (const side of [-1,1]) box(x,y+side*.25,.17,w+.26,.14,.048,oak,0xd4b58d,side*.12);
  } else if (seed%3===1) {
    box(x,y+.81,.19,w+.28,.1,.59,stone,paint,0,.22);
    box(x,y+.7,.46,w+.28,.14,.046,stone,paint);
  } else {
    for (const side of [-1,1]) box(x+side*(w/2+.16),y,.09,.23,1.36,.07,oak,paint);
  }
}

for (const [key,id] of Object.entries(plans)) {
  const lot = Number(key), { span,units=1,levels=1,depth:d,entry=1 } = designs[id];
  const w=span*units, h=levels*3;
  const paint=paints[lot%paints.length];
  const skin = [4,14,23,27,47,56,59].includes(lot) ? lime : brick;
  const tint = [0xffefda,0xe8d8c1,0xe5f0ec,0xdac9b0,0xffffff][lot%5];
  for (let l=0;l<levels;l++) {
    const y=l*3;
    const face=(a,b,low=0,high=3)=>{
      if (b>a) box((a+b)/2,y+(low+high)/2,-.095,b-a,high-low,.19,skin,tint);
    };
    for (let unit=0;unit<units;unit++) {
      const u=unit*span, door=u+entry;
      function windows(start,end) {
        const width=end-start;
        if (width<1.55) return face(start,end);
        const n=Math.max(1,Math.round(width/2.42)), bay=width/n;
        for (let i=0;i<n;i++) {
          const a=start+i*bay, b=a+bay, mid=(a+b)/2, ww=Math.min(1.55,bay-.65);
          face(a,mid-ww/2);
          face(mid+ww/2,b);
          face(mid-ww/2,mid+ww/2,0,.86);
          face(mid-ww/2,mid+ww/2,2.28,3);
          windowFrame(mid,y+1.57,ww,paint,lot+i+unit+l*2);
        }
      }
      windows(u,door-.52);
      windows(door+.52,u+span);
      face(door-.52,door+.52,2.2,3);
      for (const s of [-1,1]) box(door+s*.565,y+1.12,.03,.09,2.24,.21,stone,ivory);
      box(door,y+2.26,.045,1.28,.145,.24,stone,ivory);
      if (levels===1 && id!==1) {
        box(door,y+2.48,.4,1.73,.105,1.12,stone,paint,0,.14);
        for (const s of [-1,1]) box(door+s*.72,y+2.22,.39,.05,.75,.05,stone,iron,0,.97);
      }
      box(door+.72,y+1.35,.06,.14,.235,.09,stone,iron);
      box(door+.72,y+1.4,.11,.095,.065,.02,stone,ivory);
      box(u+span/2,y+1.5,-d+.1,span,3,.2,skin,tint);
      for (let dx=1.3;dx<span-.65;dx+=2.4) {
        box(u+dx,y+1.62,-d-.02,1.18,1.42,.08,stone,ivory);
        box(u+dx,y+1.62,-d-.07,1.04,1.27,.04,stone,slate);
        box(u+dx,y+1.62,-d-.1,.05,1.27,.03,stone,iron);
        box(u+dx,y+1,-d-.12,1.29,.09,.22,stone,ivory);
      }
    }
    for (const side of [-1,1]) {
      const x=side<0?0:w;
      for (let j=0;j<2;j++) box(x-side*.1,y+1.5,-d*(.25+.5*j),.2,3,d/2,skin,tint);
      for (let dz=1.6;dz<d-.7;dz+=2.55) {
        if (side<0 && dz<4 && levels>1) continue;
        box(x+side*.03,y+1.6,-dz,.1,1.47,1.23,stone,ivory);
        box(x+side*.09,y+1.6,-dz,.04,1.33,1.07,stone,slate);
        box(x+side*.128,y+1.6,-dz,.04,1.33,.052,stone,ivory);
        box(x+side*.13,y+1.8,-dz,.04,.06,1.1,stone,ivory);
        box(x+side*.1,y+.9,-dz,.26,.095,1.38,stone,ivory);
      }
      box(x,y+2.88,-d/2,.29,.17,d+.2,stone,ivory);
    }
    box(w/2,y+2.88,.03,w+.36,.18,.26,stone,ivory);
    box(w/2,y+2.88,-d,w+.36,.18,.26,stone,ivory);
  }
  for (const x of [.075,w-.075]) {
    box(x,h/2,.11,.08,h,.09,stone,iron);
    for (let j=.44;j<h;j+=2.1) box(x,j,.11,.126,.06,.13,stone,slate);
  }
  if (id===1) {
    box(w/2,.005,.76,w,.12,1.52,oak);
    for (const x of [.17,w-.17]) box(x,1.48,1.33,.16,2.96,.16,oak,paint);
    box(w/2,2.67,.8,w+.38,.14,1.93,stone,paint,0,.18);
  }
  // A mix of pitched roofs, masonry parapets and mechanical penthouses.
  if (levels===1 && lot%3!==2) {
    const slope=.31+(lot%3)*.07;
    const rise=w/2*Math.tan(slope);
    for (const sign of [-1,1]) {
      box(w/2+sign*w/4,3.04+rise/2,-d/2,(w/2+.37)/Math.cos(slope),.15,d+.74,oak,
        lot%2 ? 0x964d39 : 0x526269,-sign*slope);
    }
    for (const z of [-d+.09,-.1]) {
      const g=new T.BufferGeometry();
      const pts=[0,2.97,z,w,2.97,z,w/2,3.04+rise,z];
      g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      g.setAttribute('uv',new T.Float32BufferAttribute([.51,.49,.98,.49,.75,.32],2));
      g.setAttribute('color',new T.Float32BufferAttribute(Array(9).fill(.78),3));
      g.setIndex(z<-.2?[2,1,0]:[0,1,2]);
      g.computeVertexNormals();
      pieces.push(g);
    }
    box(w/2,3.08+rise,-d/2,.18,.13,d+.8,stone,slate);
    box(w*.71,3.38+rise*.6,-d*.74,.48,1.34,.47,brick);
    box(w*.71,4.06+rise*.6,-d*.74,.61,.13,.61,stone,ivory);
  } else {
    for (const side of [-1,1]) {
      box(w/2,h+.18,-d/2+side*d/2,w+.25,.38,.2,skin);
      box(w/2,h+.41,-d/2+side*d/2,w+.41,.1,.31);
      box(w/2+side*w/2,h+.18,-d/2,.2,.38,d,skin);
      box(w/2+side*w/2,h+.41,-d/2,.31,.1,d+.16);
    }
    box(w*.59,h+.71,-d*.64,2.17,1.42,1.65,lime);
    box(w*.59,h+1.45,-d*.64,2.5,.15,1.87,stone,iron);
    for (let i=0;i<5;i++) box(w*.59,h+.44+i*.14,-d*.64+.84,1.17,.08,.08,stone,iron);
    if (levels>1) {
      box(1.3,h+1.57,-1.6,.06,3.14,.06,stone,iron);
      for (let i=0;i<4;i++) box(1.3,h+2.3+i*.22,-1.6,1.36-i*.2,.036,.032,stone,iron);
      box(w/2,h+.1,.69,w+.32,.13,1.65,stone,paint);
    }
  }
  if (levels>1) {
    const count = lot%2 ? 2 : 1;
    for (let i=0;i<count;i++) {
      const z = -d*.32-i*1.6;
      box(w+.33,2.27,z,.66,.65,1.05,stone,ivory);
      for (let j=0;j<5;j++) box(w+.67,2.04+j*.104,z,.03,.051,.88,stone,slate);
      box(w+.085,1.08,z,.076,2.16,.078,stone,iron);
    }
    if ([4,15,23].includes(lot)) {
      const x=w*.24,z=-d*.62;
      const cylinder = (y,r1,r2,height,color) => {
        const g = new T.CylinderGeometry(r1,r2,height,16);
        const uv = g.attributes.uv;
        for (let i=0;i<uv.count;i++) uv.setXY(i,.51+uv.getX(i)*.48,.51+uv.getY(i)*.48);
        const rgb = new T.Color(color).multiplyScalar(1.8).toArray();
        const colors=new Float32Array(3*uv.count);
        for (let i=0;i<uv.count;i++) colors.set(rgb,3*i);
        g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        pieces.push(g.translate(x,h+y,z));
      };
      for (const side of [-1,1]) {
        for (const dz of [-.81,.81]) box(x+side*.81,h+.85,z+dz,.11,1.7,.11,stone,iron);
        for (const angle of [-.74,.74]) box(x,h+.85,z+side*.81,.07,2.27,.07,stone,iron,angle);
      }
      cylinder(2.75,1.3,1.3,2.25,lot===4?0x547777:0x99563a);
      for (const y of [1.65,2.24,3.26,3.82]) cylinder(y,1.327,1.327,.065,iron);
      cylinder(4.22,.13,1.49,.77,slate);
      cylinder(4.64,.16,.16,.2,iron);
    }
    if ([5,12,22,56].includes(lot)) {
      for (let unit=0;unit<units;unit++) {
        box(unit*span+.09,h/2,.11,.17,h,.22,stone,paint);
        for (let l=0;l<levels;l++) {
          box(unit*span+span/2,2.58+3*l,.34,span,.18,.72,stone,paint);
        }
      }
    }
  }
  finish('Exterior'+lot);
}

// One shared PBR atlas for all city blocks. Diffuse, tangent normals and ORM.
const cache=join(tmpdir(),'sn-pbr');
await mkdir(cache,{recursive:true});
const tiles=['brick_wall_006','damaged_plaster','concrete_wall_005','weathered_brown_planks'];
async function atlas(field) {
  const parts=await Promise.all(tiles.map(async (name,i)=>{
    const path=join(cache,name+'-'+field+'.jpg');
    let input;
    try { input=await readFile(path); }
    catch {
      const files=await fetch('https://api.polyhaven.com/files/'+name).then(r=>r.json());
      const response=await fetch(files[field]['1k'].jpg.url);
      if (!response.ok) throw Error(response.statusText);
      input=Buffer.from(await response.arrayBuffer());
      await writeFile(path,input);
    }
    return { input,left:i%2*1024,top:Math.floor(i/2)*1024 };
  }));
  const image=await sharp({create:{width:2048,height:2048,channels:3,background:'#808080'}})
    .composite(parts).png().toBuffer();
  return sharp(image).resize(field==='Diffuse'?2048:1024).jpeg({quality:86}).toBuffer();
}
globalThis.FileReader = class {
  async readAsDataURL(blob) {
    this.result = 'data:application/octet-stream;base64,' + Buffer.from(await blob.arrayBuffer()).toString('base64');
    this.onloadend();
  }
};
const doc = await new GLTFExporter().parseAsync(root);
const chunks = [Buffer.from(doc.buffers[0].uri.split(',')[1], 'base64')];
let offset = chunks[0].length;
doc.images = [];
doc.textures = [];
doc.asset.copyright = 'Original geometry • Son Nobet. CC0 textures • Poly Haven';
for (const mat of doc.materials) {
  async function texture(field) {
    const bytes = await atlas(field);
    const bufferView = doc.bufferViews.push({ buffer:0, byteOffset:offset, byteLength:bytes.length })-1;
    const pad = Buffer.alloc((-bytes.length)&3);
    chunks.push(bytes,pad);
    offset += bytes.length + pad.length;
    const source = doc.images.push({ bufferView, mimeType:'image/jpeg' })-1;
    return { index:doc.textures.push({ source })-1 };
  }
  const arm = await texture('arm');
  mat.pbrMetallicRoughness = { baseColorTexture:await texture('Diffuse'), metallicRoughnessTexture:arm, metallicFactor:1 };
  mat.normalTexture = await texture('nor_gl');
  mat.occlusionTexture = arm;
}
doc.buffers = [{ byteLength:offset }];
const json = Buffer.from(JSON.stringify(doc));
const data = Buffer.concat([json,Buffer.alloc((-json.length)&3,32)]);
const bytes = data.length + offset + 28;
const words = (...values) => Buffer.from(new Uint32Array(values).buffer);
await writeFile(join(tmpdir(),'quayside.glb'), Buffer.concat([
  words(0x46546c67,2,bytes,data.length,0x4e4f534a),data,words(offset,0x004e4942),...chunks
]));
console.log(bytes, 'bytes', doc.meshes.reduce((n,m)=>n+doc.accessors[m.primitives[0].indices].count/3,0),'triangles');
