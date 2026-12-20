import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const doctors = [
  { id: 'DOC01', name: 'Ward physician', description: 'A stained ivory uniform and a black stethoscope. Patrols reception and the wards.', color: 0xf5eee2, trousers: 0x465764, source: 1 },
  { id: 'DOC02', name: 'Surgeon', description: 'Teal scrubs and a surgical cap. Guards the operating suite upstairs.', color: 0x399787, trousers: 0x3b766e, source: 3 },
  { id: 'DOC03', name: 'Emergency doctor', description: 'Burgundy scrubs and a clipped ID. Found near triage, recovery and the emergency entrance.', color: 0x963836, trousers: 0x423838, source: 9 },
].map((profile, index) => ({ ...profile, index, kind: 'medic' }));

// Keep the existing medic skin weights and locomotion. Each uniform and its
// accessories are made once, then shared by independent animated skeletons.
export function prepareDoctors(infected) {
  return doctors.map(profile => {
    const template = infected[profile.source];
    if (!template) return null;
    const scene = clone(template.scene);
    const surgeon = profile.index === 1;
    scene.traverse(node => {
      if (!node.isMesh) return;
      const name = node.material.name;
      if (name === 'Hair' && surgeon) node.visible = false;
      if (name === 'Medical cross') node.visible = !surgeon;
      if (/shirt|trousers/.test(name)) {
        const mat = node.material = node.material.clone();
        mat.color.setHex(name.includes('trousers') ? profile.trousers : profile.color);
        mat.color.multiplyScalar(1.5);
        if (name.includes('shirt')) {
          const g = node.geometry = node.geometry.clone();
          const p = g.attributes.position;
          const colors = [];
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
            const offset = profile.index * .061;
            const stain = Math.hypot(x + .1 - offset, (y - 1.37) * .55) + .024 * Math.sin(x * 243 + y * 53);
            const dirty = z > .025 && (stain < .068 || (stain < .115 && Math.sin(y * 125 + x * 312) > .75));
            colors.push(...(dirty ? [.34, .038, .025] : [1, 1, 1]));
          }
          g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
          mat.vertexColors = true;
        }
      }
    });
    const chest = scene.getObjectByName('Spine2');
    function attach(parent, geo, color, x, y, z) {
      const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: .77 }));
      mesh.position.set(x, y, z);
      mesh.material.name = 'Clinical detail';
      parent.add(mesh);
      return mesh;
    }
    if (surgeon) {
      const cap = attach(scene.getObjectByName('Head'), new T.SphereGeometry(1, 20, 12), 0x409d8a, 0, .112, .007);
      cap.scale.set(.093, .052, .108);
    } else {
      const loop = new T.CatmullRomCurve3([
        new T.Vector3(-.115, .14, .164), new T.Vector3(-.093, .275, .112),
        new T.Vector3(0, .307, -.037), new T.Vector3(.088, .269, .094),
        new T.Vector3(.124, .138, .17), new T.Vector3(.068, .062, .179),
      ]);
      attach(chest, new T.TubeGeometry(loop, 28, .009, 6), 0x182029, 0, 0, 0);
      attach(chest, new T.CylinderGeometry(.026, .026, .014, 16), 0xbcc6c4, .068, .062, .18).rotation.x = Math.PI / 2;
    }
    attach(chest, new T.BoxGeometry(.077, .058, .009), 0xe3e1cb, -.088, .098, .169).rotation.x = -.36;
    attach(chest, new T.BoxGeometry(.078, .016, .01), surgeon ? 0x286782 : 0xa72a27, -.088, .12, .164).rotation.x = -.36;
    return { scene, animations: template.animations, profile };
  });
}
