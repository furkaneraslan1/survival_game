import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const shops = [
  ['KIYI', 'MARKET', '#25574c'],
  ['ŞİFA', 'ECZANE  /  PHARMACY', '#932f27'],
  ['DEMİR', 'HIRDAVAT  /  TOOLS', '#8b5026'],
  ['FIRIN 32', 'EKMEK  /  BAKERY', '#743c31'],
  ['İSKELE', 'KAFE  /  COFFEE', '#214b58'],
  ['ROTA', 'BİSİKLET  /  CYCLES', '#334568'],
];

// All shop names, hospital markings and street numbers share one texture.
export function streetSigns(parent) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const labels = [...shops, ['ACİL', 'HASTANE  /  HOSPITAL', '#a63029'],
    ['KUZEY', 'LİMAN  /  PORT', '#234359']];
  labels.forEach(([name, line, color], i) => {
    ctx.save();
    ctx.translate(0, i * 128);
    ctx.fillStyle = color;
    ctx.fillRect(0,0,1024,128);
    ctx.strokeStyle = ctx.fillStyle = '#fff2cf';
    ctx.lineWidth = 3;
    ctx.strokeRect(11,9,1002,110);
    ctx.font = '900 76px Arial';
    ctx.fillText(name,52,91,412);
    ctx.font = 'bold 35px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(line,963,78,449);
    ctx.fillRect(493,28,3,72);
    for (let n=0;n<920;n++) {
      ctx.fillStyle = n%2 ? '#16161244' : '#fff7bc22';
      ctx.fillRect((n*797)%1024,(n*n*7+n*3)%128,1+n%8,1+n%2);
    }
    ctx.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const pieces = [];
  function sign(i,x,y,z,w,angle=0) {
    const panel = new THREE.PlaneGeometry(w,w/8);
    const uv = panel.attributes.uv;
    for (let j=0;j<uv.count;j++) uv.setY(j,1-(i+.98-uv.getY(j)*.96)/8);
    pieces.push(panel.rotateY(angle).translate(x,y,z));
  }
  function finish() {
    const mat = new THREE.MeshStandardMaterial({ map:texture, emissiveMap:texture, emissive:0x999999 });
    parent.add(new THREE.Mesh(mergeGeometries(pieces),mat));
    for (const p of pieces) p.dispose();
  }
  return { sign,finish };
}

export function decorateShop(x,z,index,slab,sign,{ metal,paint,concrete,glass }) {
  const accent = new THREE.MeshStandardMaterial({ color:shops[index][2], roughness:.82 });
  // Back-wall stockroom tiles, open counter and pendant battens.
  for (let i=-3;i<=3;i++) {
    slab(x+i*2,1.56,z-5.78,1.95,2.94,.1,concrete);
    slab(x+i*2,1.3,z-5.7,1.97,.17,.08,accent);
  }
  for (const offset of [-4,0,4]) {
    slab(x+offset,3.56,z,2.33,.15,.38,metal);
    slab(x+offset,3.45,z,2.2,.08,.32,paint);
  }
  for (const dx of [-1.94,-.96,.02,1,1.98]) {
    slab(x+dx,.57,z-1.48,.91,.8,.08,accent);
    slab(x+dx,.78,z-1.42,.27,.055,.055,paint);
  }
  slab(x,3.49,z+6.48,16.55,1.2,1.73,accent);
  sign(index,x,3.5,z+7.36,8.7);
  for (const side of [-1,1]) {
    const cx=x+side*4.74;
    for (const dy of [2.93,4.07]) slab(cx,dy,z+7.34,7.13,.075,.1,metal);
    for (let i=0;i<11;i++) {
      const px=cx+(i-5)*.568;
      const stripe=i%2 || index===1 ? accent : paint;
      slab(px,2.72,z+6.95,.57,.068,1.57,stripe).rotation.x=.23;
      slab(px,2.44,z+7.69,.57,.2,.06,stripe);
    }
    for (let k=0;k<3;k++) {
      const sx=cx+(k-1)*2.12;
      // Deep window reveals and small repairs on the shopfront.
      slab(sx,2.18,z+6.21,2.06,.065,.09,metal);
      slab(sx,1.51,z+6.2,.05,1.31,.08,metal);
      if ((k+index+side)%3===0) {
        for (const h of [1.34,1.88]) slab(sx,h,z+6.29,2.18,.18,.08,paint).rotation.z=h>1.5?-.14:.09;
      }
      for (const y of [.74,1.37,2]) {
        slab(x+side*6.72,y,z+(k-1)*2.33,.78,.34,1.6,Math.floor(k+index+y)%2?accent:paint);
      }
    }
    for (const offset of [-5.7,-2.8,.1,3]) {
      slab(x+side*8.08,1.84,z+offset,.18,3.53,.24,metal);
      slab(x+side*8.09,2.05,z+offset+1.22,.12,1.45,1.84,glass);
      slab(x+side*8.17,2.05,z+offset+1.22,.09,.06,1.85,metal);
    }
    for (let k=0;k<5;k++) slab(x+side*5.5,1.11+k*.23,z-6.2,2.15,.13,.15,metal);
    slab(x+side*5.6,4.49,z-2,2.4,1.13,1.75,concrete);
    for (let k=0;k<5;k++) slab(x+side*5.6,4.16+k*.16,z-1.11,1.83,.08,.08,metal);
  }
}

function branch(a,b,radius) {
  const axis = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(radius*.56,radius,axis.length(),7);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize()));
  return g.translate(...a.clone().lerp(b,.5).toArray());
}

// Generate an alpha-tested leaf spray once and reuse it across the boulevard.
function leaves() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d');
  let seed=124;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for (let i=0;i<52;i++) {
    const theta=random()*Math.PI*2, r=96*Math.sqrt(random());
    const x=128+Math.cos(theta)*r,y=128+Math.sin(theta)*r;
    c.strokeStyle='#493c2e';
    c.beginPath(); c.moveTo(128,160); c.lineTo(x,y); c.stroke();
    for (let k=0;k<37;k++) {
      c.fillStyle=['#3e4828','#68713b','#888644','#9c984e','#536336'][Math.floor(random()*5)];
      c.beginPath();
      c.ellipse(x+random()*41-20,y+random()*39-20,3+random()*4,2+random()*2,random()*3,0,Math.PI*2);
      c.fill();
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, side:THREE.DoubleSide, alphaTest:.48, roughness:1 });
}

export function streetTrees(parent,plots) {
  const trunks=[],cards=[];
  const v=(...xyz)=>new THREE.Vector3(...xyz);
  trunks.push(branch(v(0,0,0),v(.1,4.4,0),.172));
  for (let i=0;i<13;i++) {
    const a=i*2.4,r=1.49-i*.073;
    const tip=v(Math.cos(a)*r,3.1+i*.24,Math.sin(a)*r);
    trunks.push(branch(v(.07,2.05+i*.16,0),tip,.072));
    for (let j=0;j<3;j++) {
      const card = new THREE.PlaneGeometry(2.22,2.14,3,3);
      const p = card.attributes.position;
      for (let k=0;k<p.count;k++) p.setZ(k,-.24*(p.getX(k)**2+p.getY(k)**2));
      card.computeVertexNormals();
      cards.push(card.rotateZ(i*.93).rotateX((j-1)*.76).rotateY(a+j*1.45).translate(...tip.toArray()));
    }
  }
  for (const [parts,mat] of [[trunks,new THREE.MeshStandardMaterial({ color:0x493829 })],[cards,leaves()]]) {
    const mesh=new THREE.InstancedMesh(mergeGeometries(parts),mat,plots.length);
    const obj=new THREE.Object3D();
    plots.forEach(([x,z],i)=>{
      obj.position.set(x,.1,z);
      obj.rotation.y=i*2.45;
      obj.scale.setScalar(.84+.07*(i%6));
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
    });
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    for (const part of parts) part.dispose();
  }
}
