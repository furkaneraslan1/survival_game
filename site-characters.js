import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { selectedUrl } from './selected-models.js';
import { streamModel } from './streaming.js';
import { addCharacterModel } from './character-models.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const variants = new Map();

// The selected meshes are static T poses. Use the existing animation bones, but
// define the inverse bind matrices in the source pose, before the arms bend.
function bindPose(source, template, civilian = false) {
  const scene = clone(template.scene);
  scene.updateMatrixWorld(true);
  let skeleton;
  const clothing = [];
  scene.traverse(n => {
    if (n.isSkinnedMesh) skeleton = n.skeleton;
    if (n.isMesh) clothing.push(n);
  });
  for (const mesh of clothing) mesh.removeFromParent();
  const bones = skeleton.bones;
  const slots = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const bind = bones.map(bone => bone.matrixWorld.clone().invert());
  const point = name => bones[slots[name]].getWorldPosition(new THREE.Vector3());
  const height = civilian ? 1.84 : 1.77;
  const shoulder = height * .79;
  const pivot = new THREE.Vector3();
  for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
    for (const [joint, end, x] of [['Arm', 'ForeArm', .175], ['ForeArm', 'Hand', .435], ['Hand', 'ForeArm', .68]]) {
      const name = side + joint;
      const start = point(name);
      const axis = point(side + end).sub(start).normalize();
      if (joint === 'Hand') axis.negate();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(sign, 0, 0), axis);
      pivot.set(x * sign, shoulder, -.015).applyQuaternion(q);
      bind[slots[name]].multiply(new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(start.sub(pivot)));
    }
  }
  const skin = new THREE.Skeleton(bones, bind);
  source.updateMatrixWorld(true);
  const parts = [];
  source.traverse(n => { if (n.isMesh) parts.push(n); });
  if (civilian) parts.splice(1);
  const bounds = new THREE.Box3();
  for (const part of parts) bounds.expandByObject(part, true);
  const scale = height / (bounds.max.y - bounds.min.y);
  const center = bounds.getCenter(new THREE.Vector3());
  center.y = bounds.min.y;
  const p = new THREE.Vector3();
  for (const part of parts) {
    const geometry = part.geometry.clone();
    const vertices = geometry.attributes.position;
    const positions = new THREE.Float32BufferAttribute(new Float32Array(vertices.count * 3), 3);
    const indices = new THREE.Uint16BufferAttribute(new Uint16Array(vertices.count * 4), 4);
    const weights = new THREE.Float32BufferAttribute(new Float32Array(vertices.count * 4), 4);
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i).applyMatrix4(part.matrixWorld).sub(center).multiplyScalar(scale);
      const x = Math.abs(p.x), y = p.y / height;
      const side = p.x > 0 ? 'Left' : 'Right';
      let a, b, blend;
      if (x > .13 && y > .68 && y < .89) {
        if (x < .3) [a, b, blend] = ['Spine2', side + 'Arm', THREE.MathUtils.smoothstep(x, .13, .24)];
        else if (x < .56) [a, b, blend] = [side + 'Arm', side + 'ForeArm', THREE.MathUtils.smoothstep(x, .37, .49)];
        else [a, b, blend] = [side + 'ForeArm', side + 'Hand', THREE.MathUtils.smoothstep(x, .61, .72)];
      } else if (y < .55) {
        if (y < .17) [a, b, blend] = [side + 'Foot', side + 'Leg', THREE.MathUtils.smoothstep(y, .04, .1)];
        else if (y < .4) [a, b, blend] = [side + 'Leg', side + 'UpLeg', THREE.MathUtils.smoothstep(y, .24, .32)];
        else [a, b, blend] = [side + 'UpLeg', 'Hips', THREE.MathUtils.smoothstep(y, .43, .55)];
      } else if (y < .75) [a, b, blend] = ['Hips', 'Spine2', THREE.MathUtils.smoothstep(y, .55, .73)];
      else [a, b, blend] = ['Spine2', 'Head', THREE.MathUtils.smoothstep(y, .79, .87)];
      positions.setXYZ(i, p.x, p.y, p.z);
      indices.setXY(i, slots[a], slots[b]);
      weights.setXY(i, 1 - blend, blend);
    }
    geometry.setAttribute('position', positions);
    geometry.setAttribute('skinIndex', indices);
    geometry.setAttribute('skinWeight', weights);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const mesh = new THREE.SkinnedMesh(geometry, part.material);
    mesh.bind(skin, new THREE.Matrix4());
    scene.add(mesh);
  }
  const animations = template.animations.map(clip => new THREE.AnimationClip(clip.name, clip.duration,
    clip.tracks.filter(t => !t.name.endsWith('.morphTargetInfluences'))));
  return { scene, animations };
}

// A single shared template per variant. Actor mixers and skeletons stay independent.
export function siteInfected(code, kit) {
  if (!kit[2]) return null;
  if (!variants.has(code)) {
    variants.set(code, undefined);
    loader.loadAsync(selectedUrl(code)).then(({ scene }) => {
      variants.set(code, bindPose(scene, kit[2]));
    }).catch(error => {
      console.warn('Using standard infected for', code, error);
      variants.set(code, null);
    });
  }
  return variants.get(code);
}

export function addLookout(scene, kit, solidBounds) {
  let actor;
  if (!kit[0]) return () => {};
  solidBounds(-16.7, .9, 504, .52, 1.8, .52);
  streamModel(selectedUrl('K3'), -16.7, 504, 48, source => {
    const template = bindPose(source, kit[0], true);
    actor = new THREE.Group();
    addCharacterModel(actor, template, false);
    actor.position.set(-16.7, .02, 504);
    actor.name = 'K3';
    scene.add(actor);
    return () => {
      scene.remove(actor);
      actor.traverse(n => {
        n.skeleton?.dispose();
        n.geometry?.dispose();
      });
      actor = null;
    };
  });
  return (dt, player) => {
    if (!actor) return;
    actor.userData.characterRig.mixer.update(dt);
    actor.rotation.y = Math.atan2(actor.position.x - player.x, actor.position.z - player.z);
  };
}
