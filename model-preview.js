import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { fitModel, selectedUrl } from './selected-models.js';

const code = new URLSearchParams(location.search).get('model');
// Retired picks remain inspectable without registering them in the playable world.
const previews = import.meta.glob('./assets/selected/{G4,K3,L8,Y6,Y7,Y9}.glb', { query: '?url', import: 'default' });
const url = selectedUrl(code) || await previews['./assets/selected/' + code + '.glb']?.();
document.body.replaceChildren();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x202925);
scene.add(new THREE.HemisphereLight(0xfff7ed, 0xc8d6db, 2));
const sun = new THREE.DirectionalLight(0xffedd8, 2.1);
sun.position.set(3, 5, 4);
scene.add(sun);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
document.body.append(renderer.domElement);
const camera = new THREE.PerspectiveCamera(40, 1, .001, 30);
const controls = new OrbitControls(camera, renderer.domElement);
const draw = () => renderer.render(scene, camera);
controls.addEventListener('change', draw);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  draw();
}
window.addEventListener('resize', resize);
resize();
try {
  if (!url) throw new Error(code);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const file = await loader.loadAsync(url);
  const model = fitModel(file.scene);
  scene.add(model);
  new THREE.Box3().setFromObject(model, true).getCenter(controls.target);
  camera.position.set(.65, .55, 1.45).add(controls.target);
  if (file.animations.length) {
    const mixer = new THREE.AnimationMixer(model);
    const clip = file.animations.find(clip => /walk/i.test(clip.name)) || file.animations[0];
    mixer.clipAction(clip).play();
    let previous = 0;
    renderer.setAnimationLoop(time => {
      mixer.update(Math.min(.05, (time - previous) / 1000));
      previous = time;
      draw();
    });
  }
  controls.update();
  draw();
  renderer.domElement.dataset.ready = 'true';
} catch (error) {
  console.error(error);
  document.body.textContent = 'Model yüklenemedi / Model unavailable';
}
