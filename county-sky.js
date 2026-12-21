import * as T from 'three';

// Tileable fractal density. Baking the octaves once lets the sky sample
// several drifting layers and their self-shadow with a few texture reads.
function cloudMap() {
  const size = 512;
  const field = new Float32Array(size * size);
  let seed = 2678;
  for (let cells = 4, weight = 0.47; cells <= size; cells *= 2, weight *= 0.59) {
    const noise = Float32Array.from(
      { length: cells * cells },
      () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5
    );
    const axis = Array.from({ length: size }, (_, i) => {
      const p = (i * cells) / size;
      const low = Math.floor(p);
      const d = p - low;
      return [low, (low + 1) % cells, d * d * (3 - 2 * d)];
    });
    for (let y = 0; y < size; y++) {
      const [a, b, v] = axis[y];
      for (let x = 0; x < size; x++) {
        const [l, r, u] = axis[x];
        const top = noise[a * cells + l] * (1 - u) + noise[a * cells + r] * u;
        const bottom = noise[b * cells + l] * (1 - u) + noise[b * cells + r] * u;
        field[y * size + x] += (top * (1 - v) + bottom * v) * weight;
      }
    }
  }
  const bytes = Uint8ClampedArray.from(field, (v) => 127 + v * 350);
  const map = new T.DataTexture(new Uint8Array(bytes.buffer), size, size, T.RedFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

// Draw after opaque objects at the far plane. Indoors the depth test can
// reject the sky without shading it, even with the animation clock running.
const vertexShader = `
  varying vec3 ray;
  void main() {
    ray = position;
    gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
  }
`;

const fragmentShader = `
  #include <common>
  #include <dithering_pars_fragment>
  varying vec3 ray;
  uniform vec3 solar, haze;
  uniform float lightness, gold, spin;
  uniform sampler2D clouds;

  float stars(vec3 dir) {
    // Sample on the unit sphere to avoid a seam through the night sky.
    vec3 st = dir * 153.;
    vec3 grid = floor(st);
    vec3 p = fract(grid * vec3(.1031, .11369, .13787));
    p += dot(p, p.yzx + 19.19);
    vec3 jitter = fract((p.xxy + p.yzz) * p.zyx);
    float d = length(fract(st) - (.23 + .54 * jitter));
    return smoothstep(.78, 1., jitter.z) * (1. - smoothstep(.02, .21, d));
  }

  void main() {
    vec3 dir = normalize(ray);
    float y = max(dir.y, 0.);
    float dotSun = dot(dir, solar);
    float toward = max(dotSun, 0.);
    float night = 1. - smoothstep(-.19, .035, solar.y);
    vec3 zenith = mix(vec3(.006, .012, .031), vec3(.052, .225, .47), lightness);
    vec3 low = mix(vec3(.036, .064, .119), vec3(.49, .72, .87), lightness);
    low = mix(low, vec3(1., .48, .217), gold * (.22 + .78 * toward));
    vec3 sky = mix(low, zenith, 1. - exp(-3.55 * y));
    float above = smoothstep(-.14, .035, solar.y);
    vec3 tint = mix(vec3(1., .96, .88), vec3(1., .48, .135), gold);
    sky += tint * above * (.25 * pow(toward, 7.) + .74 * pow(toward, 94.));
    float sunRadius = length(dir - solar);
    sky += above * (tint * 2.4 * exp(-31. * sunRadius) +
      vec3(20., 15., 8.) * (1. - smoothstep(.014, .0165, sunRadius)));

    if (night > 0.) {
      vec3 rotated = vec3(dir.x * cos(spin) - dir.z * sin(spin), dir.y,
                          dir.x * sin(spin) + dir.z * cos(spin));
      sky += night * stars(rotated) * smoothstep(.08, .42, y) * vec3(.65, .78, 1.);
      float moonRadius = length(dir + solar);
      sky += night * vec3(.54, .74, 1.) * (.28 * exp(-16. * moonRadius)
        + 1.1 * (1. - smoothstep(.016, .018, moonRadius)));
    }

    // Project the high, wind-stretched wisps above the lower cumulus layer.
    vec2 plane = dir.xz / (y + .14);
    vec2 wind = vec2(.64 * sin(spin), .51 * cos(spin));
    vec2 uv = plane * .238 + wind;
    float cirrus = texture2D(clouds, plane * vec2(.17, .54) + wind * .55).r;
    float detail = texture2D(clouds, uv * 3.21 - wind * .45).r - .5;
    float density = texture2D(clouds, uv).r + detail * .29;
    float mass = smoothstep(.481, .706, density);
    float occlusion = texture2D(clouds, uv + solar.xz * .042).r;
    float rim = smoothstep(-.09, .16, density - occlusion) * (1. - mass * .74);
    vec3 base = mix(vec3(.016, .029, .063), vec3(.419, .523, .623), lightness);
    base = mix(base, vec3(.29, .156, .177), gold * .45);
    vec3 lit = mix(vec3(.049, .072, .132), vec3(1.82, 1.74, 1.58), lightness);
    lit += gold * vec3(.87, .204, .035);
    lit *= mix(vec3(1.), vec3(1., .65, .42), gold);
    sky = mix(sky, lit, .25 * smoothstep(.54, .79, cirrus) * smoothstep(.06, .36, y));
    vec3 cloud = mix(base, lit, min(1., rim * 1.57 + .09));
    cloud += tint * above * pow(toward, 15.) * (1. - mass) * .85;
    sky = mix(sky, cloud, .9 * mass * smoothstep(.014, .21, y)
      * (.26 + .74 * smoothstep(.02, .11, sunRadius)));

    gl_FragColor = vec4(sky, 1.);
    #include <tonemapping_fragment>
    // Match Three's fog at the horizon, independent of ACES exposure.
    float weight = smoothstep(-.018, .22, dir.y);
    weight = max(weight, above * smoothstep(.972, 1., toward) * smoothstep(-.03, .014, dir.y));
    gl_FragColor.rgb = mix(haze, gl_FragColor.rgb, weight);
    #include <colorspace_fragment>
    #include <dithering_fragment>
  }
`;

export function createSky(scene, renderer, { story = false } = {}) {
  const oldFog = scene.fog;
  const fog = new T.FogExp2(0xe4ccb0, story ? 0.00385 : 0.00285);
  scene.fog = fog;

  const solar = new T.Vector3();
  const uniforms = {
    clouds: { value: cloudMap() },
    haze: { value: fog.color },
    solar: { value: solar },
    spin: { value: 0 },
    lightness: { value: 1 },
    gold: { value: 0 },
  };
  const sky = new T.Mesh(
    new T.BoxGeometry(2, 2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      side: T.BackSide,
      depthWrite: false,
      dithering: true,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = 10000;
  const fill = new T.HemisphereLight();
  const key = new T.DirectionalLight();
  key.castShadow = true;
  const radius = story ? 28 : 60;
  const size = Math.min(renderer.capabilities.maxTextureSize, 2048);
  const texel = (2 * radius) / size;
  key.shadow.mapSize.set(size, size);
  Object.assign(key.shadow.camera, {
    left: -radius,
    right: radius,
    bottom: -radius,
    top: radius,
    near: 0.5,
    far: radius * 6,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00019;
  key.shadow.normalBias = texel * 1.14;
  scene.add(sky, fill, key, key.target);

  const direction = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3();
  const shadowAxes = [right, up];
  const white = new T.Color(0xfff5df),
    amber = new T.Color(0xffc182);
  const overcast = new T.Color(0xc0daed),
    sunset = new T.Color(0xefbd96);
  const noon = new T.Color(0xd7e9ff),
    dusk = new T.Color(0xffeed9);
  const step = T.MathUtils.smoothstep;

  function update(camera, hour) {
    const phase = ((hour - 6) / 12) * Math.PI;
    const azimuth = phase + 0.34;
    const elevation = Math.sin(phase) * 0.96 + (story ? 0.24 : 0.154);
    solar.set(
      Math.sin(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      -Math.cos(azimuth) * Math.cos(elevation)
    );
    const day = step(solar.y, -0.135, 0.215);
    const gold = step(solar.y, -0.15, 0.108) * (1 - step(solar.y, 0.24, 0.62));
    uniforms.lightness.value = day;
    uniforms.gold.value = gold;
    uniforms.spin.value = phase;
    fog.color
      .setHex(0x273b54)
      .lerp(overcast, day)
      .lerp(sunset, gold * 0.76);
    fog.density = (story ? 0.00385 : 0.00285) * (1 + gold * 0.18);
    fill.color
      .setHex(0x96b4e1)
      .lerp(noon, day)
      .lerp(dusk, gold * 0.72);
    fill.groundColor.setHex(0x786577).lerp(overcast, day * 0.64);
    fill.intensity = (story ? 0.76 : 0.67) + day * (story ? 0.56 : 0.69);

    // Share a single shadow map between sun and moon. The light passes
    // through zero intensity as its direction flips at twilight.
    if (solar.y >= 0) {
      direction.copy(solar);
      key.color.copy(white).lerp(amber, gold);
      key.intensity = step(solar.y, 0, 0.22) * (2.95 + 0.38 * gold);
    } else {
      direction.copy(solar).negate();
      key.color.setHex(0x9ebdff);
      key.intensity = step(-solar.y, 0, 0.21) * 0.69;
    }
    // Snap to the texel lattice in the light's image plane to prevent shimmer.
    const center = key.target.position;
    camera.getWorldPosition(center);
    right.set(direction.z, 0, -direction.x).normalize();
    up.crossVectors(direction, right);
    for (const axis of shadowAxes) {
      const d = center.dot(axis);
      center.addScaledVector(axis, Math.round(d / texel) * texel - d);
    }
    key.position.copy(center).addScaledVector(direction, radius * 3);
  }

  function dispose() {
    scene.remove(sky, fill, key, key.target);
    if (scene.fog === fog) scene.fog = oldFog;
    key.dispose();
    sky.geometry.dispose();
    sky.material.dispose();
    uniforms.clouds.value.dispose();
  }

  return { update, dispose };
}
