import * as THREE from 'three';

function createSky(scene, radius) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      daylight: { value: 1 },
      horizon: { value: scene.fog.color },
      zenith: { value: new THREE.Color(0x537e9d) },
      sunDirection: { value: new THREE.Vector3() },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      uniform float daylight;
      uniform vec3 horizon;
      uniform vec3 zenith;
      uniform vec3 sunDirection;
      float hash21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float skyNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                   mix(hash21(i + vec2(0.0, 1.0)), hash21(i + 1.0), f.x), f.y);
      }
      void main() {
        vec3 view = normalize(direction);
        float altitude = max(0.0, view.y);
        float sun = max(0.0, dot(view, sunDirection));
        vec3 color = mix(horizon, zenith, smoothstep(0.0, 0.69, altitude));
        vec2 p = view.xz / (.28 + altitude) * 2.9 + vec2(3.2, -1.7);
        float n = .58 * skyNoise(p) + .28 * skyNoise(p * 2.2) + .14 * skyNoise(p * 4.3);
        float cloud = smoothstep(.51, .73, n) * smoothstep(.035, .22, altitude);
        color = mix(color, mix(vec3(.4, .43, .45), vec3(.95, .82, .63), clamp(n * 1.58 - .45, 0.0, 1.0)), cloud * .82 * daylight);
        color += daylight * vec3(1.0, .65, .32) * (.18 * pow(sun, 9.0) + .6 * pow(sun, 850.0));
        float moon = max(0.0, dot(view, -sunDirection));
        vec2 cell = view.xz / (altitude + 0.32) * 175.0;
        float stars = step(.994, hash21(floor(cell))) * (1.0 - smoothstep(.04,.24,length(fract(cell)-.5)));
        color += (1.0-daylight) * smoothstep(.0,.2,altitude) * vec3(.64,.79,1.) *
          (.35*stars + .13*pow(moon,95.) + 1.4*smoothstep(.99955,.99968,moon));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  sky.renderOrder = -10;
  scene.add(sky);
  return sky;
}

const color = hex => new THREE.Color(hex);
const night = [0x283c58, 0x060e25, 0x8caaff, 0x829acd].map(color);
const dusk = [0xe98d61, 0x414975, 0xff8844, 0xf6b9a0].map(color);
const smooth = THREE.MathUtils.smoothstep;

export function createLighting(scene, camera, ambient, sun) {
  const sky = createSky(scene, camera.far - 12);
  const uniforms = sky.material.uniforms;
  const day = [scene.fog.color.clone(), color(0x537e9d), sun.color.clone(), ambient.color.clone()];
  const outputs = [scene.fog.color, uniforms.zenith.value, sun.color, ambient.color];
  const direct = sun.intensity, indirect = ambient.intensity;
  const ground = ambient.groundColor.clone();
  const nightGround = color(0x475478);
  const portable = createWatch(scene, camera);

  function draw(position, car = null) {
    portable.draw(position, car);
    const hour = portable.hour;
    const angle = (hour - 6) * Math.PI / 12;
    const height = Math.sin(angle);
    const light = smooth(height, -.19, .13);
    const noon = smooth(height, .01, .47);
    const direction = uniforms.sunDirection.value.set(-Math.cos(angle), height, .45 * height).normalize();
    sky.position.copy(camera.position);
    uniforms.daylight.value = light;
    outputs.forEach((out, i) => out.copy(night[i]).lerp(dusk[i], light).lerp(day[i], noon));
    ambient.groundColor.copy(nightGround).lerp(ground, light);
    ambient.intensity = .32 + light * (.6 + noon * (indirect - .92));
    // Reuse the same shadow map for moonlight. Cross the horizon at zero intensity.
    sun.target.position.copy(position);
    sun.position.copy(position).addScaledVector(direction, height < 0 ? -52 : 52);
    sun.intensity = height < 0 ? .36 * smooth(-height, 0, .23) : direct * smooth(height, 0, .43);
  }
  return { sky, draw, advance: portable.advance, restore: portable.restore, toggle: portable.toggle, save: portable.save };
}

// Blackwood renders its own sky and shadows. Both modes use one clock and beam.
export function createWatch(scene, camera, startHour = 16) {
  const watch = document.getElementById('watch');
  const clock = watch.querySelector('time');
  const beam = new THREE.SpotLight(0xfff1cd, 0, 32, Math.PI / 7, .72, 1.5);
  beam.castShadow = true;
  beam.shadow.mapSize.set(512, 512);
  beam.shadow.normalBias = .025;
  beam.shadow.bias = -.0003;
  beam.shadow.camera.near = .12;
  scene.add(beam, beam.target);
  const forward = new THREE.Vector3();
  const start = import.meta.env.DEV && new URLSearchParams(location.search).has('night') ? 22 : startHour;
  let hour, enabled, minute = -1;

  let driving = false;
  const label = watch.querySelector('span');
  function updateIndicator(car) {
    driving = !!car;
    beam.visible = enabled && !driving;
    beam.intensity = beam.visible ? 85 : 0;
    const on = driving ? car.headlights.visible : enabled;
    const name = driving ? 'Headlights' : 'Flashlight';
    label.lastChild.textContent = ' ' + name;
    label.title = name + (on ? ' on' : ' off');
    watch.classList.toggle('lit', on);
  }

  function toggle(car = null) {
    if (car) car.setHeadlights(!car.headlights.visible);
    else enabled = !enabled;
    updateIndicator(car);
  }

  function restore(state) {
    hour = Number.isFinite(state?.hour) && state.hour >= 0 && state.hour < 24 ? state.hour : start;
    enabled = state?.enabled === true;
    updateIndicator(null);
  }

  function advance(seconds) {
    hour = (hour + seconds / 75) % 24;
  }

  function draw(position, car = null) {
    if (driving !== !!car) updateIndicator(car);
    const next = Math.floor(hour * 60);
    if (minute !== next) {
      minute = next;
      clock.textContent = [Math.floor(hour), minute % 60].map(n => String(n).padStart(2, '0')).join(':');
    }
    if (beam.visible) {
      camera.getWorldDirection(forward);
      beam.position.copy(position);
      beam.position.y += 1.45;
      beam.position.addScaledVector(forward, .35);
      beam.target.position.copy(camera.position).addScaledVector(forward, 13);
    }
  }

  restore();
  return { advance, draw, restore, toggle, save: () => ({ hour, enabled }), get hour() { return hour; } };
}
