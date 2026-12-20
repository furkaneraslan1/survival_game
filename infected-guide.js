import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { infectedActions, infectedProfiles } from './infected-profiles.mjs';
import { loadCharacterKit, addCharacterModel, playCharacterClip, sampleCharacterPose } from './character-models.js';
import './infected-guide.css';

document.title = 'Last Watch · Infected field guide';
document.body.className = 'guide';
document.body.innerHTML = `
  <header><a href="./">← Last Watch</a><span>INFECTED &nbsp; / &nbsp; FIELD GUIDE</span></header>
  <main>
    <nav aria-label="Infected"></nav>
    <section>
      <div id="stage"><p id="loading">Loading models…</p></div>
      <div class="identity"><small></small><h1></h1><p></p></div>
      <button id="focus">Close-up</button>
    </section>
    <footer aria-label="Animation"></footer>
  </main>`;
const stage = document.querySelector('#stage');
const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true });
renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(33,1,.02,22);
const controls = new OrbitControls(camera,renderer.domElement);
controls.enablePan = false;
controls.minDistance = .47;
controls.maxDistance = 8;
controls.maxPolarAngle = Math.PI*.55;
scene.add(new THREE.HemisphereLight(0xdce6ff,0x817769,1.36));
function light(color,x,y,z,power) {
  const lamp = new THREE.DirectionalLight(color,power);
  lamp.position.set(x,y,z);
  scene.add(lamp);
  return lamp;
}
const key = light(0xffe4cd,3,4,4,2.9);
key.castShadow = true;
key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-2,right:2,top:2.5,bottom:-2,near:2,far:10});
key.shadow.camera.updateProjectionMatrix();
key.shadow.normalBias = .012;
key.shadow.radius = 3;
light(0xff6b36,-2,2,-2,5);
light(0x99c8ca,-3,1,2,1.15);
const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.68,1.7,.07,64),
  new THREE.MeshStandardMaterial({ color:0x101a1a, roughness:1 }));
disc.receiveShadow = true;
disc.position.y = -.037;
scene.add(disc);
let profile, actor, action='Idle', close=false;
const kits = await loadCharacterKit();
if (!kits.infected.length) {
  document.querySelector('#loading').textContent = 'Unable to load infected. Reload to retry.';
  throw Error('Infected kit missing');
}
document.querySelector('#loading').remove();
const actors = new Map();
function frame() {
  if (!actor) return;
  const dead = action==='Death';
  const face = close && !dead;
  const head = actor.userData.characterRig.head.getWorldPosition(new THREE.Vector3());
  controls.target.set(face ? head.x : 0,dead ? .6 : face ? head.y-.055 : 1,face?head.z:0);
  const distance = (dead?5.4:face?1.6:4.15)*Math.max(1,.69/camera.aspect);
  camera.position.copy(controls.target).add(new THREE.Vector3(.23,dead ? .4 : .035,1).multiplyScalar(distance));
  controls.update();
}
function resize() {
  renderer.setSize(stage.clientWidth,stage.clientHeight);
  camera.aspect = stage.clientWidth/stage.clientHeight;
  camera.updateProjectionMatrix();
  frame();
}
new ResizeObserver(resize).observe(stage);
function press(container,index) {
  document.querySelectorAll(container+' button').forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
}
function play(name) {
  action=name;
  const rig=actor.userData.characterRig;
  rig.mixer.stopAllAction();
  rig.active=null;
  playCharacterClip(actor,name,!['Walk','Idle'].includes(name));
  sampleCharacterPose(rig,.15);
  rig.active.time=0;
  sampleCharacterPose(rig,0);
  frame();
  press('footer',Object.keys(infectedActions).indexOf(name));
}
function select(i) {
  profile=infectedProfiles[i];
  if (actor) scene.remove(actor);
  if (!actors.has(i)) {
    const group = new THREE.Group();
    addCharacterModel(group,kits.infected[i],true);
    actors.set(i,group);
  }
  actor=actors.get(i);
  scene.add(actor);
  document.querySelector('.identity small').textContent=profile.id+'   /   '+profile.kind.toUpperCase();
  document.querySelector('h1').textContent=profile.name;
  document.querySelector('.identity p').textContent=profile.description;
  press('nav',i);
  play(action);
  history.replaceState(null,'','?roster='+profile.id);
}
function button(container,text,fn) {
  const b=document.createElement('button');
  b.textContent=text;
  b.onclick=fn;
  document.querySelector(container).append(b);
}
for (const p of infectedProfiles) button('nav',p.id.slice(3)+'   '+p.name,()=>select(p.index));
for (const [key,text] of Object.entries(infectedActions)) button('footer',text,()=>play(key));
document.querySelector('#focus').onclick=e=>{
  close=!close;
  e.target.textContent=close?'Full body':'Close-up';
  if (close && action==='Death') play('Idle');
  else frame();
};
window.addEventListener('keydown',e=>{
  if (['ArrowRight','ArrowLeft'].includes(e.key)) select((profile.index+(e.key==='ArrowRight'?1:9))%10);
});
resize();
const initial = new URLSearchParams(location.search).get('roster');
select(infectedProfiles.find(p=>p.id===initial)?.index ?? 0);
let previous=performance.now();
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.08,(now-previous)/1000);
  previous=now;
  const rig=actor.userData.characterRig;
  sampleCharacterPose(rig,dt);
  if (rig.oneShot && !rig.active.isRunning() && action!=='Death') rig.active.reset().play();
  renderer.render(scene,camera);
});
