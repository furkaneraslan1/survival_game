// Run with Node 22+ from the project root. Texture inputs are CC0 from Poly Haven.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const cache = join(tmpdir(), 'sn-pbr');
await mkdir(cache, { recursive:true });
const names = ['weathered_brown_planks','rusty_corrugated_iron','green_metal_rust'];
const root = new T.Group();
root.name = 'WatchmansWorkshop';
const batches = new Map();
const materials = names.map(name => new T.MeshStandardMaterial({ name, vertexColors:true }));
function hinge(name, x, y, z) {
  const part = new T.Group();
  part.name = name;
  root.add(part);
  part.position.set(x, y, z);
  return part;
}
function box(m, x,y,z, w,h,d, shade=1, roll=0, tilt=0, part=root) {
  const g = new T.BoxGeometry(w,h,d);
  const { uv, position, normal } = g.attributes;
  const rgb = [];
  for (let i=0; i<position.count; i++) {
    const u = normal.getX(i) ? position.getZ(i) : position.getX(i);
    const v = normal.getY(i) ? position.getZ(i) : position.getY(i);
    const vertical = !m && h > w && h > d;
    uv.setXY(i, (vertical ? v : u)/2.35 + x*.31, (vertical ? u : v)/2.35 + y*.29 + z*.37);
    const ao = shade * (normal.getY(i)<0 ? .55 : 1);
    rgb.push(ao,ao,ao);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(rgb,3));
  g.rotateZ(roll).rotateX(tilt).translate(x,y,z);
  if (!batches.has(part)) batches.set(part,[[],[],[]]);
  batches.get(part)[m].push(g);
}
const door = hinge('Door', -2.15,0,2.13);
const lid = hinge('Lid', 1.55,.67,-1.69);
// Front opening 1.2 x 2.25 m, rear and side lights, raised timber floor.
box(0,0,-.1,0,6,.2,4.1,.8);
box(0,0,1.55,-2,6,3.1,.12);
for (const x of [-2.96,2.96]) {
  box(0,x,.55,0,.12,1.1,4);
  box(0,x,2.62,0,.12,.96,4);
  for (const z of [-1.36,1.36]) box(0,x,1.62,z,.12,1.04,1.28);
  for (const z of [-.72,0,.72]) box(0,x,1.62,z,.2,1.08,.067,.65);
  box(0,x,1.09,0,.32,.075,1.68,.6);
}
for (const [x,w] of [[-2.575,.85],[-.35,1.2],[2.575,.85]]) box(0,x,1.55,2,w,3.1,.12);
box(0,-1.55,2.675,2,1.2,.85,.12);
box(0,1.2,.55,2,1.9,1.1,.12);
box(0,1.2,2.68,2,1.9,.84,.12);
for (const x of [-2.94,-2.22,-.88,.22,2.18,2.94]) box(0,x,1.54,2.08,.13,3.08,.14,.52);
for (const x of [.85,1.55]) box(0,x,1.68,2,.058,1.2,.14,.42);
for (const y of [1.09,2.26]) box(0,1.2,y,2.04,2.22,.085,.29,.53);
box(0,1.24,1.56,2.18,2.26,.14,.06,.9,.27);
box(0,1.19,1.4,2.2,2.16,.17,.05,.58,-.09);
for (const x of [-2.94,2.94]) for (const z of [-2,-.82,.82,2]) box(0,x,1.54,z,.2,3.08,.13,.58);
for (const z of [-2.08,2.08]) {
  for (const y of [2.96,3.15,3.34,3.53,3.72,3.91,4.1]) {
    box(0,0,y,z,Math.max(.32,6-(y-3.06)*5.15),.19,.13,.76);
  }
  box(0,0,3.54,z*1.04,.14,1.2,.14,.55);
}
for (const sign of [-1,1]) {
  box(1,sign*1.69,3.56,0,3.65,.075,4.9,1,-sign*.36);
  for (const z of [-2.36,-1,0,1,2.36]) box(0,sign*1.67,3.43,z,3.65,.16,.12,.5,-sign*.36);
  box(0,sign*3.34,2.83,0,.12,.19,4.88,.5);
  for (const z of [-1.8,-.6,.6,1.8]) box(2,sign*1.7,3.61,z,3.58,.026,.035,.52,-sign*.36);
}
box(2,0,4.19,0,.19,.1,4.96,.7);
box(2,.59,1.11,0,1.17,2.2,.092,1,0,0,door);
for (const y of [.22,1.93]) box(1,.58,y,.06,1.14,.085,.035,.63,0,0,door);
box(1,.99,1.07,.09,.05,.31,.1,.8,0,0,door);
// Porch, braces, treads, rain canopy.
box(0,-1.52,-.1,2.9,2.85,.18,1.72);
box(0,-1.52,-.24,3.94,2.05,.11,.4,.7);
box(1,-1.52,2.54,3,3.22,.055,2.24,.91,0,.16);
for (const x of [-2.82,-.24]) {
  box(0,x,1.17,3.71,.13,2.42,.13,.61);
  box(0,x,2.43,3,.12,.13,2.13,.57,0,.16);
  box(0,x,2.04,3.38,.105,.91,.105,.54,0,-.78);
}
box(0,-1.53,2.29,3.79,2.89,.145,.14,.48);
for (const x of [-2.82,-.24]) box(2,x,.13,3.71,.145,.25,.145,.54);
for (const x of [-2.75,-.45]) box(0,x,-.24,3.54,.18,.4,.18,.47);
for (const x of [-2.82,2.82]) for (const z of [-1.84,1.84]) box(0,x,-.26,z,.23,.42,.23,.52);
// Workbench and a storage chest with an independent rear hinge.
for (const x of [-2.56,-.42]) for (const z of [-1.74,-1.09]) box(2,x,.45,z,.085,.9,.085,.7);
box(0,-1.49,.94,-1.43,2.37,.105,.92);
for (const y of [1.55,2.02]) box(0,-1.49,y,-1.73,2.37,.064,.39,.69);
for (const [x,y,z] of [[-2.4,1,-1.34],[-2.08,1,-1.45],[-1.5,1.59,-1.68],[-1.21,1.59,-1.68],[-.56,2.06,-1.7]]) {
  box(2,x,y+.173,z,.235,.346,.175,.8);
  for (const sign of [-1,1]) {
    box(1,x+sign*.064,y+.38,z,.028,.07,.04,.6);
    box(2,x,y+.173,z+.089,.022,.286,.008,.48,sign*.61);
  }
  box(1,x,y+.411,z,.156,.024,.04,.7);
  box(1,x+.081,y+.356,z+.049,.051,.031,.052,.48);
}
for (const x of [-2.45,-.54]) {
  for (const y of [1.55,2.02]) box(2,x,y-.127,-1.744,.045,.32,.043,.65,0,.87);
}
box(1,-.98,1.08,-1.28,.6,.15,.32,.68);
box(2,-.98,1.17,-1.28,.63,.047,.34,.74);
box(2,-.98,1.117,-1.107,.075,.097,.02,.52);
box(1,1.55,.624,-.787,.12,.18,.043,.53,0,0);
box(2,1.55,.63,-.754,.077,.11,.046,.9);
box(2,1.55,.065,-1.26,1.54,.13,.86,.3);
for (const x of [.81,2.29]) box(0,x,.34,-1.26,.06,.66,.86,.87);
for (const z of [-1.66,-.86]) box(0,1.55,.34,z,1.42,.66,.067,.85);
box(2,0,.055,.43,1.58,.11,.91,1,0,0,lid);
for (const x of [-.55,.55]) {
  box(1,x,.12,.43,.08,.02,.91,.64,0,0,lid);
  box(1,1.55+x,.34,-.82,.08,.66,.03,.67);
}
for (const [part,sets] of batches) sets.forEach((set,i) => {
  if (set.length) part.add(new T.Mesh(mergeGeometries(set),materials[i]));
});

// Embed the original JPEGs without re-encoding them.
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
  const name = mat.name;
  let files;
  async function texture(field) {
    const path = join(cache, name + '-' + field + '.jpg');
    let bytes;
    try { bytes = await readFile(path); }
    catch {
      files ??= await fetch('https://api.polyhaven.com/files/' + name).then(r=>r.json());
      const res = await fetch(files[field]['1k'].jpg.url);
      if (!res.ok) throw Error(res.statusText);
      bytes = Buffer.from(await res.arrayBuffer());
      await writeFile(path,bytes);
    }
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
await writeFile('public/catalog/buildings/RW01.glb', Buffer.concat([
  words(0x46546c67,2,bytes,data.length,0x4e4f534a),data,words(offset,0x004e4942),...chunks
]));
console.log(bytes, 'bytes', doc.meshes.reduce((n,m)=>n+doc.accessors[m.primitives[0].indices].count/3,0),'triangles');
