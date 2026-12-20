import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const en = new URLSearchParams(location.search).get('lang') === 'en';
const model = './catalog/buildings/RW01.glb';
document.body.replaceChildren();
document.title = en ? 'RW01 • Forest workshop' : 'RW01 • Orman atölyesi';
document.documentElement.lang = en ? 'en' : 'tr';
const styles = document.createElement('style');
styles.textContent = `
body { margin:0; background:#252c29; font:14px system-ui; color:#f2f1e8 }
canvas { display:block; width:100%; height:100% }
header,footer { position:fixed; left:0; width:100%; display:flex; gap:7px; align-items:center; padding:18px; box-sizing:border-box; flex-wrap:wrap }
header { top:0; background:linear-gradient(#101917dd,transparent); font-weight:650 }
footer { bottom:0; justify-content:center; background:linear-gradient(transparent,#101917cc) }
footer button,header a,footer a { font:inherit; font-size:13px; color:white; background:#17201cf2; border:1px solid #ffffff35; padding:10px 14px; border-radius:8px; text-decoration:none; cursor:pointer }
button[aria-pressed=true],button:hover,a:hover { background:#d0eb92; color:#17201c }
header a { margin-left:auto }
footer button { margin:0; font-family:system-ui }
@media(max-width:600px){button,a{padding:8px}header,footer{padding:10px} }
`;
document.head.append(styles);
const renderer = new T.WebGLRenderer({ antialias:true });
renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
const scene = new T.Scene();
scene.background = new T.Color(0xa7b6b1);
scene.fog = new T.FogExp2(0xa7b6b1,.016);
const room = new RoomEnvironment();
const pmrem = new T.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(room,.06).texture;
scene.environmentIntensity = .34;
room.dispose();
pmrem.dispose();
const camera = new T.PerspectiveCamera(46,1,.035,100);
const controls = new OrbitControls(camera,renderer.domElement);
const header = document.createElement('header');
const footer = document.createElement('footer');
document.body.append(renderer.domElement,header,footer);
header.textContent = document.title;
function link(parent, url, text) {
  const a = document.createElement('a');
  a.href = url;
  a.textContent = text;
  parent.append(a);
  return a;
}
link(header,'./binalar.html?view=real&lang=' + (en?'en':'tr'),en?'Library':'Kütüphane');
const sun = new T.DirectionalLight(0xffdfaa,3.65);
sun.position.set(-5,8,6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{ left:-7,right:7,top:7,bottom:-7,near:.1,far:28 });
sun.shadow.normalBias = .014;
sun.shadow.bias = -.00022;
scene.add(sun,new T.HemisphereLight(0xc6dcff,0x9e8466,.49));
const lamp = new T.PointLight(0xffbc72,14,5);
lamp.position.set(-.45,2.35,-.6);
scene.add(lamp);
const ground = new T.Mesh(new T.PlaneGeometry(185,185),new T.MeshStandardMaterial({color:0x57594c}));
ground.rotation.x = -Math.PI/2;
ground.position.y = -.285;
ground.receiveShadow = true;
scene.add(ground);
const {scene:building} = await new GLTFLoader().loadAsync(model);
building.traverse(o => {
  if (o.isMesh) {
    o.receiveShadow = o.castShadow = true;
    o.material.map.anisotropy = 4;
  }
});
scene.add(building);
const draw = () => renderer.render(scene,camera);
controls.addEventListener('change',draw);
let inside = false;
function resize() {
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = inside ? 75 : Math.max(43,T.MathUtils.radToDeg(2*Math.atan(.43/camera.aspect)));
  camera.updateProjectionMatrix();
  draw();
}
function view(interior) {
  inside = interior;
  camera.position.set(...(inside ? [-1.57,1.6,1.74] : [6,3.4,11]));
  controls.target.set(...(inside ? [0,1.22,-1.46] : [0,1.56,.65]));
  controls.maxPolarAngle = Math.PI*.51;
  controls.update();
  resize();
}
function button(id,tr,english,action) {
  const b = document.createElement('button');
  b.id = id;
  b.textContent = en ? english : tr;
  b.onclick = action;
  footer.append(b);
  return b;
}
button('outside','Dışarı','Exterior',()=>view(false));
button('inside','İçeri','Interior',()=>view(true));
function toggle(id,tr,english,axis,angle) {
  const part = building.getObjectByName(id);
  let frame, open = false;
  const b = button(id,tr,english,()=>{
    if (id === 'Lid' && !inside) view(true);
    open = !open;
    b.setAttribute('aria-pressed',open);
    cancelAnimationFrame(frame);
    const start = performance.now();
    const from = part.rotation[axis];
    function move(now) {
      const t = T.MathUtils.smoothstep(now-start,0,620);
      part.rotation[axis] = T.MathUtils.lerp(from,open ? angle : 0,t);
      draw();
      if (t < 1) frame = requestAnimationFrame(move);
    }
    frame = requestAnimationFrame(move);
  });
}
toggle('Door','Kapı','Door','y',-1.63);
toggle('Lid','Sandık','Chest','x',-1.62);
link(footer,model,en?'Download GLB':'GLB indir').download = 'RW01.glb';
window.addEventListener('resize',resize);
view(false);
