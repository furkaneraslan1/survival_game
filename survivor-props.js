import * as THREE from 'three';

export function createSupply(mesh, name) {
  const prop = new THREE.Group();
  const bounds = new THREE.Box3().setFromObject(mesh, true);
  mesh.position.sub(bounds.getCenter(new THREE.Vector3()));
  const size = bounds.getSize(new THREE.Vector3());
  const length = name === 'Drink' ? .21 : name === 'Eat' ? .105 : .075;
  prop.scale.setScalar(length / Math.max(size.x, size.y, size.z));
  prop.add(mesh);
  prop.visible = false;
  return prop;
}

// Keep the bottle upright until the wrist reaches the mouth.
export function poseSupply(actor, prop, name, t) {
  prop.visible = t > .09 && t < .9;
  if (!prop.visible) return;
  const { hand } = actor.userData.characterRig;
  actor.worldToLocal(hand.getWorldPosition(prop.position));
  prop.position.x -= .05;
  prop.position.z += .065;
  prop.rotation.x = 0;
  if (name === 'Drink') {
    const tilt = THREE.MathUtils.smoothstep(t, .21, .47) * (1 - THREE.MathUtils.smoothstep(t, .6, .8));
    prop.rotation.x = 1.87 * tilt;
    prop.position.z -= .06 * tilt;
  }
}
