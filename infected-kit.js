import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { infectedActions, infectedProfiles } from './infected-profiles.mjs';

const pools = {};
for (const profile of infectedProfiles) {
  (pools[profile.kind] ??= []).push(profile.index);
}

export function appearance(kind, index) {
  const pool = pools[kind];
  return pool[index % pool.length];
}

// Combine the baked offsets with the retargeted body motion once per template.
// Lower-body and face tracks stay shared when the duration is unchanged.
function remix(source, overlay, id) {
  const duration = ['Walk','Death'].includes(source.name) ? source.duration : overlay.duration;
  const tracks = source.tracks.map(track => {
    const delta = overlay.tracks.find(t => t.name === id + '_' + track.name);
    if (!delta) return duration === source.duration ? track : track.clone().scale(duration/source.duration);
    const base = track.createInterpolant();
    const offset = new THREE.Quaternion();
    const rotation = new THREE.Quaternion();
    const times = [], values = [];
    for (let i=0; i<delta.times.length; i++) {
      const phase = delta.times[i]/overlay.duration;
      rotation.fromArray(base.evaluate(phase*source.duration));
      offset.fromArray(delta.values,i*4);
      values.push(...rotation.multiply(offset).normalize().toArray());
      times.push(phase*duration);
    }
    return new THREE.QuaternionKeyframeTrack(track.name,times,values);
  });
  return new THREE.AnimationClip(source.name,duration,tracks);
}

// One repeatable, seeded wear map shared by every piece of equipment.
function wearMap() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  let seed=487;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  ctx.fillStyle='#e5e1d8';
  ctx.fillRect(0,0,256,256);
  for (let i=0;i<85;i++) {
    const x=random()*256,y=random()*256;
    const radius=3+random()*18;
    const stain=ctx.createRadialGradient(x,y,0,x,y,radius);
    stain.addColorStop(0,i%4 ? '#342a2166':'#632117bb');
    stain.addColorStop(1,'#342a2100');
    ctx.fillStyle=stain;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    for (let n=0;n<22;n++) {
      ctx.fillStyle=i%4 ? '#28211866':'#4d1613ac';
      ctx.fillRect(x+random()*radius,y+random()*radius,random()*2,random()*3);
    }
  }
  for(let i=0;i<2800;i++) {
    ctx.fillStyle=i%2 ? '#120c0955':'#ffffffbb';
    ctx.fillRect(random()*256,random()*256,random()*2,random()*2);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

export function prepareInfected(bases, kit) {
  const map=wearMap();
  kit.scene.traverse(node=>{ if(node.isMesh) node.material.map=map; });
  const clips = new Map(kit.animations.map(c => [c.name,c]));
  return infectedProfiles.map(profile => {
    const { id, base, color, index } = profile;
    const source = bases[base];
    if (!source) return null;
    const scene = clone(source.scene);
    const dye = new THREE.Color(color);
    scene.traverse(node => {
      if (!node.isMesh) return;
      const name = node.material.name;
      if (/Medical cross/.test(name) && index !== 1) node.visible = false;
      if (/Reflective/.test(name) && ![0,6].includes(index)) node.visible = false;
      if (/Hair|Buzz cut/.test(name) && index !== 1) node.visible = false;
      if (/shirt|vest|trousers|jeans|Skin$|Eyes/.test(name)) {
        const mat = node.material = node.material.clone();
        if (name === 'Eyes') {
          mat.emissive.setHex(0xbdb27a);
          mat.emissiveIntensity = .42;
        } else if (name === 'Skin') {
          mat.color.multiply(new THREE.Color([0xb9b7a2,0xd9caaf,0xb0c4b5][index%3]));
        } else if (/trousers|jeans/.test(name)) {
          mat.color.multiply(new THREE.Color(index%2 ? 0x807974 : 0x848b98));
        } else {
          mat.color.copy(dye).multiplyScalar(base===1?2.1:1.16);
        }
      }
    });
    for (const joint of ['Head','Spine2']) {
      const attachment = kit.scene.getObjectByName(id+'_'+joint).clone();
      attachment.userData.infectedGear = joint;
      scene.getObjectByName(joint).add(attachment);
    }
    const animations = Object.keys(infectedActions).map(name =>
      remix(source.animations.find(a => a.name === name),clips.get(id+'_'+name),id));
    return { scene, animations, profile };
  });
}
