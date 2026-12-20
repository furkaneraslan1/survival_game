import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createStage() {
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
  return { stage, scene, camera, controls, renderer };
}
