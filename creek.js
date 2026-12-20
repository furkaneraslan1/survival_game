import * as THREE from 'three';

const start = 137, end = 363;
export const waterLevel = -.12;
export const creekX = z => 20 + 3.4 * Math.sin(z * .078) + 1.4 * Math.sin(z * .16);
export const creekWidth = z => 4.6 + .8 * Math.cos(z * .13) + .6 * Math.sin(z * .21);

export function creekDepth(x, z) {
  if (z < start || z > end || x < 7 || x > 33) return 0;
  const edge = Math.abs(x - creekX(z)) / creekWidth(z);
  const taper = THREE.MathUtils.smoothstep(Math.min(z - start, end - z), 0, 10);
  return taper * .68 * (1 - THREE.MathUtils.smoothstep(edge, .22, 1.34));
}

export function drawCreek(ctx, project = x => x) {
  ctx.beginPath();
  for (const side of [1, -1]) {
    for (let i = 0; i <= end - start; i += 2) {
      const z = side > 0 ? start + i : end - i;
      const radius = creekWidth(z) * Math.min(1, Math.sqrt(Math.min(i, end - start - i) / 6));
      ctx.lineTo(project(creekX(z) + side * radius), project(z));
    }
  }
  ctx.fillStyle = '#559da8';
  ctx.fill();
}

// The banks intersect one flat sheet. Two scrolling normal samples give the
// current a changing sky reflection without a second scene render.
export function addCreek(scene, normalMap) {
  const clock = { value: 0 };
  const rings = Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -10));
  const surface = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      rings: { value: rings }, flowTime: clock, waves: { value: normalMap } },
    vertexShader: `
      varying vec3 point;
      #include <fog_pars_vertex>
      void main() {
        point = (modelMatrix * vec4(position, 1.)).xyz;
        vec4 mvPosition = viewMatrix * vec4(point, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float flowTime;
      uniform vec3 rings[4];
      uniform sampler2D waves;
      varying vec3 point;
      #include <fog_pars_fragment>
      void main() {
        vec2 uv = point.xz;
        vec2 drift = vec2(.02, -.22) * flowTime;
        vec2 ripple = texture2D(waves, uv * vec2(.26,.55) + drift).xy
          + texture2D(waves, uv * vec2(.63,.92) + drift.yx * .32).yx - 1.;
        for (int i = 0; i < 4; i++) {
          float age = flowTime - rings[i].z;
          if (age > 1.) continue;
          vec2 delta = uv - rings[i].xy;
          float r = length(delta);
          float front = r - age * 1.35;
          ripple += delta / max(.01,r) * cos(front * 32.) * exp(-front * front * 26.) * .5 * (1. - age);
        }
        vec3 n = normalize(vec3(ripple.x, 2.1, ripple.y));
        vec3 eye = normalize(cameraPosition - point);
        float fresnel = pow(1. - clamp(dot(n, eye), 0., 1.), 3.);
        float sparkle = pow(max(0., dot(reflect(-eye,n),normalize(vec3(.3,.48,-.82)))), 96.);
        vec3 color = mix(vec3(.032,.17,.15), vec3(.54,.67,.71), fresnel);
        gl_FragColor = vec4(color + sparkle * .54, .56 + fresnel * .38);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(28, end - start + 6), surface);
  water.rotation.x = -Math.PI / 2;
  water.position.set(20, waterLevel, (end + start) / 2);
  scene.add(water);
  let next = 0;
  return (time, position) => {
    water.visible = position.y > -2 && Math.abs(position.x - 20) < 360 && position.z > start - 350 && position.z < end + 350;
    clock.value = time;
    const last = rings[(next + rings.length - 1) % rings.length];
    if (position.y >= waterLevel || time - last.z < .25 || !creekDepth(position.x, position.z)) return;
    if (Math.hypot(position.x - last.x, position.z - last.y) < .42 && time - last.z < 1.5) return;
    rings[next].set(position.x, position.z, time);
    next = (next + 1) % rings.length;
  };
}
