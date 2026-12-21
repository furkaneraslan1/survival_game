import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const pi = Math.PI;
const vec = (x,y,z) => new T.Vector3(x,y,z);

function texture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// A small, deterministic reflection panorama avoids rendering six extra views per frame.
function woodlandReflection() {
  const map = texture(1024,512,(ctx,w,h) => {
    const sky = ctx.createLinearGradient(0,0,0,h);
    for (const [p,c] of [[0,'#557d9c'],[.34,'#c3d6e7'],[.49,'#fff7e6'],
      [.51,'#484539'],[.65,'#76634b'],[1,'#201d18']]) sky.addColorStop(p,c);
    ctx.fillStyle = sky;
    ctx.fillRect(0,0,w,h);
    let seed = 232;
    const noise = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i=0;i<400;i++) {
      const x = noise()*w;
      const height = (24+noise()*110)*(.14+.86*Math.sin(x*pi*5/w)**2);
      ctx.fillStyle = ['#293128','#364431','#121b1b','#45513c'][i%4];
      ctx.fillRect(x,267-height,2,height);
      for (let j=0;j<14;j++) {
        const r = height * (.025 + .012*j);
        ctx.fillRect(x-r,267-height+j*.06*height,2*r,2+noise()*5);
      }
    }
  });
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}

// Batch fixed parts by finish. Steering knuckles, rotating wheels and the hood stay independent.
function builder(parent) {
  const batches = new Map();
  function add(mat, geo, x=0, y=0, z=0, rx=0, ry=0, rz=0) {
    if (!batches.has(mat)) batches.set(mat, []);
    geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)));
    geo.translate(x,y,z);
    batches.get(mat).push(geo.index ? geo.toNonIndexed() : geo);
  }
  function box(mat,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0) {
    add(mat, r ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d), x,y,z,rx,ry,rz);
  }
  function bar(mat, a,b,r) {
    const delta = b.clone().sub(a);
    const geo = new T.CylinderGeometry(r,r,delta.length(),10);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),delta.normalize()));
    add(mat,geo,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
  }
  function finish() {
    for (const [mat, parts] of batches) {
      const mesh = new T.Mesh(mergeGeometries(parts),mat);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
    }
    batches.clear();
  }
  return { add, box, bar, finish };
}

function makeWheel(rubber, alloy, graphite) {
  const group = new T.Group();
  const { add,box,finish } = builder(group);
  // Lathe profiles run from the inboard bead to the outer sidewall.
  function lathe(mat, profile) {
    const shape = profile.map(([r,x]) => new T.Vector2(r,x));
    add(mat,new T.LatheGeometry(shape,48),0,0,0,0,0,-pi/2);
  }
  lathe(rubber,[[.205,-.13],[.31,-.15],[.356,-.135],[.376,-.105],[.376,.105],
    [.356,.139],[.314,.15],[.289,.15],[.28,.147],[.256,.15],[.208,.133],[.205,-.13]]);
  lathe(alloy,[[.204,-.126],[.218,-.124],[.218,.145],[.209,.155],[.195,.155],[.192,.131],[.192,-.126],[.204,-.126]]);
  lathe(graphite,[[0,.078],[.185,.078],[.185,.09],[0,.09]]);
  for (let i=0;i<36;i++) {
    const a = i*pi/18, c = Math.cos(a), s = Math.sin(a);
    for (const side of [-1,1]) {
      const geo = new T.BoxGeometry(.117,.024,.042).rotateY(side*.33)
        .translate(side*.064,.378,0).rotateX(a);
      add(rubber,geo);
    }
    if (!(i%2)) box(graphite,.148,.326*c,.326*s,.009,.033,.031,0,a);
    if (!(i%3)) add(graphite,new T.CylinderGeometry(.008,.008,.012,8),.155,.204*c,.204*s,0,0,pi/2);
    if (i%6) continue;
    for (const offset of [-.12,.12]) {
      const spoke = new T.BoxGeometry(.032,.165,.026).rotateX(offset*2)
        .translate(.125,.124,offset*.23).rotateX(a);
      add(alloy,spoke);
    }
    add(alloy,new T.CylinderGeometry(.011,.011,.025,6),.158,.054*c,.054*s,0,0,pi/2);
  }
  add(graphite,new T.CylinderGeometry(.073,.081,.06,20),.131,0,0,0,0,pi/2);
  add(alloy,new T.CylinderGeometry(.033,.036,.02,16),.164,0,0,0,0,pi/2);
  finish();
  return group;
}

// Project one continuous, seeded dirt layer across panels and door seams.
function sideFinish() {
  const map = texture(1536,512,(ctx,w,h)=>{
    let state=53;
    const random=()=> (state=state*16807%2147483647)/2147483647;
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle='#201b18';
    ctx.fillRect(0,215,w,6);
    ctx.fillStyle='#322c25';
    ctx.fillRect(0,225,w,13);
    ctx.fillStyle='#ecd4a3';
    ctx.fillRect(0,220,w,2);
    ctx.font='bold 32px Arial';
    ctx.fillStyle='#211e19';
    ctx.fillText('R A N G E R',580,286);
    ctx.font='bold 15px Arial';
    ctx.fillText('4 × 4    /    TRAIL SERIES',583,305);
    const wash = ctx.createLinearGradient(0,270,0,h);
    wash.addColorStop(0,'rgba(66,48,34,0)');
    wash.addColorStop(.63,'rgba(77,53,32,.35)');
    wash.addColorStop(1,'rgba(54,39,25,.89)');
    ctx.fillStyle=wash;
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<33000;i++){
      const x=random()*w;
      const arch=Math.max(0,1-Math.abs(Math.abs(x-w/2)-484)/255);
      const y=h-Math.pow(random(),3)*(175+170*arch+50*Math.sin(x*.022));
      ctx.fillStyle=['#c3a376','#634831','#463326','#231912'][i%4];
      ctx.globalAlpha=random()*.72;
      const r=.36+random()**6*2.8;
      ctx.beginPath();
      ctx.ellipse(x,y,r*(1+random()),r,random()*.48,0,2*pi);
      ctx.fill();
    }
    for(let i=0;i<200;i++){
      ctx.globalAlpha=random()*.32;
      const x=random()*w, y=140+random()*300;
      ctx.strokeStyle=i%2?'#f6d4aa':'#46281a';
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x+random()**3*105,y+random()*7);
      ctx.stroke();
    }
  });
  return map;
}

function finishPaint(body) {
  const pattern = sideFinish();
  body.onBeforeCompile = shader => {
    shader.uniforms.panel = {value:pattern};
    shader.vertexShader = 'varying vec3 panelPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n panelPoint = position;');
    shader.fragmentShader = 'uniform sampler2D panel; varying vec3 panelPoint;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      vec2 coord = vec2(.5 - sign(panelPoint.x)*panelPoint.z/4.2, (panelPoint.y-.24)/1.4);
      vec4 decal = texture2D(panel,coord);
      float coverage = smoothstep(.874,.905,abs(panelPoint.x));
      diffuseColor.rgb = mix(diffuseColor.rgb,decal.rgb,decal.a*coverage);`);
  };
}

function lampGlow(root, material) {
  const map=texture(128,128,(ctx)=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,64);
    for(const [p,a] of [[0,1],[.18,.42],[.38,.15],[.7,.035],[1,0]]) g.addColorStop(p,'rgba(255,235,185,'+a+')');
    ctx.fillStyle=g;
    ctx.fillRect(0,0,128,128);
  });
  const halo = new T.SpriteMaterial({map, blending:T.AdditiveBlending,depthWrite:false,transparent:true});
  for(const sign of [-1,1]){
    const glow=new T.Sprite(halo);
    glow.scale.set(1.21,1.21,1);
    glow.position.set(sign*.715,.866,2.178);
    root.add(glow);
    glow.visible=false;
    material.userData.halos ??= [];
    material.userData.halos.push(glow);
  }
}

export function buildRanger(root, brake, reverse, lamps) {
  const envMap = woodlandReflection();
  const material = (color,roughness=.6,metalness=.1) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const paint = 0xc45624;
  const body = new T.MeshPhysicalMaterial({ color:paint, metalness:.37, roughness:.33,
    clearcoat:.9, clearcoatRoughness:.17, envMap });
  finishPaint(body);
  lampGlow(root,lamps);
  const glass = new T.MeshPhysicalMaterial({ color:0x1b2b34, metalness:.25, roughness:.066, transparent:true, opacity:.72, side:T.DoubleSide,
    clearcoat:1, clearcoatRoughness:.08, envMap });
  const alloy = material(0xb3afa5,.28,.79);
  alloy.envMap = envMap;
  const graphite = material(0x434447,.46,.25);
  const rubber = material(0x272624,.76);
  const seal = material(0x0a0e10,.69);
  const amber = material(0xf18516,.25);
  const { add,box,bar,finish } = builder(root);
  const wheels = [];
  const wheelModel = makeWheel(rubber,alloy,graphite);

  // Outline on the longitudinal plane. The wheel wells are cut through the shell.
  const profile = new T.Shape();
  profile.moveTo(-2,.49);
  for (const axle of [-1.32,1.32]) {
    profile.lineTo(axle-.46,.46);
    profile.absarc(axle,.46,.46,pi,0,true);
  }
  profile.lineTo(2,.49);
  profile.lineTo(2,.99);
  profile.lineTo(1.86,1.065);
  profile.lineTo(.98,1.115);
  profile.lineTo(-1.99,1.115);
  profile.closePath();
  const shell = new T.ExtrudeGeometry(profile,{depth:1.75,bevelThickness:.034,
    bevelSize:.032,bevelSegments:3,curveSegments:12,steps:1});
  add(body,shell.translate(0,0,-.875),0,0,0,0,-pi/2);
  box(seal,0,.57,0,1.46,.51,3.96,.09);
  for (const z of [-1.32,1.32]) bar(graphite,vec(-.91,.39,z),vec(.91,.39,z),.067);

  // Sloped windscreen and tapered greenhouse, with separate glass and seals.
  const cabin = new T.Shape();
  cabin.moveTo(-1.97,1.115);
  cabin.lineTo(-1.86,1.714);
  cabin.lineTo(.56,1.714);
  cabin.lineTo(1.047,1.115);
  cabin.closePath();
  const windows = new T.ExtrudeGeometry(cabin,{depth:1.602,bevelSize:.024,bevelThickness:.04,bevelSegments:3});
  const pos = windows.attributes.position;
  for (let i=0;i<pos.count;i++) pos.setZ(i,(pos.getZ(i)-.801)*(1-.114*(pos.getY(i)-1.114)));
  windows.computeVertexNormals();
  add(glass,windows,0,0,0,0,-pi/2);
  box(graphite,0,1.754,-.658,1.685,.117,2.575,.056);
  box(seal,0,1.715,-.658,1.71,.036,2.6,.016);
  box(body,0,1.11,-.45,1.805,.068,3.09,.03);
  const hood = new T.Mesh(new RoundedBoxGeometry(1.59,.105,.998,3,.05),body);
  hood.position.set(0,1.121,1.523);
  hood.rotation.x = .056;
  hood.castShadow = hood.receiveShadow = true;
  root.add(hood);
  const bulge = new T.Mesh(new RoundedBoxGeometry(.87,.058,.797,2,.029),body);
  bulge.position.set(0,.045,-.038);
  hood.add(bulge);

  const leather = material(0x564a3a,.83);
  box(seal,0,1.132,-.505,1.68,.028,2.875,.013);
  // Seat backs, headrests, instrument binnacle and steering wheel behind tinted glass.
  for(const x of [-.415,.415]) for(const z of [-.93,-.075]){
    box(leather,x,1.222,z,.575,.468,.136,.062,-.115);
    box(rubber,x,1.494,z-.041,.32,.184,.141,.053);
    bar(graphite,vec(x,1.325,z),vec(x,1.493,z-.041),.036);
  }
  box(rubber,0,1.17,.838,1.658,.172,.368,.065);
  box(graphite,.403,1.265,.715,.463,.122,.26,.057);
  add(seal,new T.TorusGeometry(.172,.019,8,26),.409,1.265,.526,-.38);
  bar(graphite,vec(.409,1.265,.526),vec(.409,1.16,.784),.045);
  box(seal,0,1.576,.593,.24,.078,.047,.018);
  bar(graphite,vec(0,1.576,.593),vec(0,1.669,.54),.011);
  for (let j=0;j<10;j++) box(rubber,0,1.163+j*.049,-1.994+j*.009,1.48,.003,.004);
  // Front grille, air intake, headlamp surrounds and recovery hardware.
  box(seal,0,.836,2.037,1.773,.41,.074,.035);
  box(graphite,0,.861,2.079,1.086,.343,.038,.017);
  box(seal,0,.861,2.1,1.026,.29,.02);
  for (let i=-6;i<=6;i++) box(graphite,i*.077,.861,2.118,.032,.273,.034,.008);
  for (let i=-2;i<=2;i++) box(alloy,0,.862+i*.058,2.14,1.039,.009,.012);
  box(graphite,0,.85,2.154,.18,.093,.027,.012);
  box(alloy,0,.85,2.17,.115,.018,.012);
  box(seal,0,.535,2.047,1.96,.231,.228,.064);
  box(graphite,0,.476,2.097,1.21,.209,.16,.042);
  box(alloy,0,.36,2.014,.98,.057,.31,.021,-.32);
  for (let i=-3;i<=3;i++) box(seal,.115*i,.436,2.178,.074,.046,.015,.006);
  box(graphite,0,.472,-2.025,1.98,.197,.247,.055);
  box(seal,0,.579,-2.065,1.902,.055,.195,.02);
  box(seal,0,1.041,-2.035,1.386,.039,.042,.01);
  box(body,0,1.74,-1.944,1.668,.063,.182,.03);
  box(brake,0,1.704,-2.026,.43,.034,.021,.008);
  box(seal,0,.995,-2.07,.19,.101,.04,.012);
  bar(rubber,vec(-.36,1.3,-1.976),vec(.28,1.26,-1.993),.013);
  bar(rubber,vec(.2,1.253,-1.99),vec(.38,1.126,-2.034),.016);

  for (const side of [-1,1]) {
    const x = side*.823;
    // Window frames, rain gutter, doors and rocker guards.
    for (const [base,top,width] of [[-1.956,-1.85,.14],[-1.15,-1.15,.078],[-.254,-.254,.105],[1.04,.56,.089]]) {
      const dz = top-base;
      box(base < -1.5 || base > 0 ? body : seal,x,1.417,(base+top)/2,
        .103,Math.hypot(.62,dz),width,.02,Math.atan2(dz,.62),0,side*.095);
    }
    box(seal,side*.871,1.153,-.451,.047,.043,3.035,.014);
    box(alloy,side*.878,1.174,-.484,.018,.012,2.92);
    box(graphite,side*.842,1.713,-.659,.052,.055,2.59,.019);
    box(graphite,side*.926,.487,0,.087,.169,1.747,.023);
    box(rubber,side*.965,.357,0,.249,.077,1.79,.031);
    for (let i=-5;i<=5;i++) box(graphite,side*1.016,.397,i*.14,.094,.008,.054);
    for (const z of [-.847,-.23,.825]) {
      box(seal,side*.91,.806,z,.012,.586,.009);
    }
    for (const z of [-.713,-.064]) {
      box(seal,side*.917,1.031,z,.03,.064,.188,.014);
      box(graphite,side*.942,1.037,z,.033,.031,.165,.011);
    }
    box(seal,side*.924,.728,0,.048,.069,1.785,.016);
    box(amber,side*.915,1.009,1.657,.016,.04,.109,.006);
    for (const z of [-.257,.791]) for(const y of [.573,.952]){
      box(body,side*.926,y,z,.032,.056,.091,.01);
      bar(graphite,vec(side*.945,y-.035,z),vec(side*.945,y+.035,z),.01);
    }
    for(let i=0;i<5;i++) box(seal,side*.919,1.031,1.139+i*.047,.013,.089,.025,.004,.23);
    for(let i=0;i<5;i++) box(rubber,side*.61,1.177,.1*i+1.136,.252,.011,.049,.005,.052);
    // Mirrors and windscreen wipers.
    bar(seal,vec(side*.855,1.17,.814),vec(side*1.034,1.26,.781),.034);
    box(graphite,side*1.046,1.305,.781,.222,.142,.104,.041,0,side*.18);
    box(alloy,side*1.039,1.307,.727,.184,.106,.009,.004,0,side*.18);
    bar(seal,vec(side*.36-.26,1.209,1.018),vec(side*.36+.224,1.177,1.047),.012);
    bar(seal,vec(side*.36,1.19,1.037),vec(side*.36+.21,1.156,1.09),.012);
    // Projector lamps, paired LED rings and corner markers.
    const hx = side*.715;
    for (const [r,z,mat] of [[.157,2.077,graphite],[.135,2.092,alloy],[.118,2.099,seal],[.082,2.11,lamps]]) {
      add(mat,new T.CylinderGeometry(r,r,.027,36),hx,.866,z,pi/2);
    }
    add(lamps,new T.TorusGeometry(.115,.011,8,36),hx,.866,2.119);
    for(let k=-2;k<=2;k++) box(alloy,hx+k*.032,.866,2.125,.003,.101,.006);
    box(amber,hx,.674,2.081,.212,.041,.025,.01);
    box(lamps,side*.796,.522,2.168,.181,.042,.017,.008);
    add(body,new T.TorusGeometry(.051,.02,8,20),side*.592,.397,2.147);
    // Rear lenses are recessed into a dark bezel.
    box(seal,side*.765,.858,-2.052,.246,.463,.068,.031);
    for (const y of [.757,.944,1.015]) box(brake,side*.765,y,-2.095,.193,.05,.034,.015);
    box(reverse,side*.765,.855,-2.095,.193,.077,.035,.012);
    box(amber,side*.765,.688,-2.093,.176,.04,.03,.012);
    box(brake,side*.789,.487,-2.149,.176,.029,.013,.005);
    for (const z of [-1.32,1.32]) {
      const pivot = new T.Group(), wheel = new T.Group();
      pivot.position.set(.92*side,.39,z);
      root.add(pivot);
      pivot.add(wheel);
      const model = wheelModel.clone();
      if (side < 0) model.rotation.y = pi;
      wheel.add(model);
      wheels.push({pivot,wheel,front:z>0});
      const well = new T.CylinderGeometry(.447,.447,.19,36,1,true,0,pi);
      well.scale(-1,1,1).rotateZ(-pi/2);
      add(rubber,well,side*.875,.453,z,pi);
      const arch = new T.Shape();
      arch.absarc(0,0,.507,0,pi,false);
      arch.absarc(0,0,.427,pi,0,true);
      arch.closePath();
      add(graphite,new T.ExtrudeGeometry(arch,{depth:.145,bevelSize:.012,bevelThickness:.012,
        bevelSegments:2,curveSegments:20}),side*.895,.448,z,0,side*pi/2);
      for (const edge of [-1,1]) box(graphite,side*.965,.406,z+edge*.465,.166,.113,.103,.022);
      for (let i=0;i<7;i++) {
        const a = pi*(i+.5)/7;
        add(alloy,new T.CylinderGeometry(.011,.011,.009,8),side*1.057,.448+.467*Math.sin(a),z+.467*Math.cos(a),0,0,pi/2);
      }
      box(rubber,.916*side,.274,z-.468,.278,.283,.038,.013,.105);
    }
    // Tubular roof basket with individual rain-channel mounts.
    for (const z of [-1.59,-.62,.302]) {
      box(seal,side*.674,1.842,z,.115,.089,.122,.022);
      bar(graphite,vec(side*.674,1.851,z),vec(side*.75,1.968,z),.019);
    }
    for (const y of [1.889,1.97]) bar(graphite,vec(.75*side,y,-1.687),vec(.75*side,y,.39),.022);
  }
  for (let i=0;i<9;i++) box(graphite,0,1.89,-1.676+i*.257,1.51,.031,.071,.011);
  for (const z of [-1.687,.39]) bar(graphite,vec(-.75,1.97,z),vec(.75,1.97,z),.022);
  // Offset rear spare, folded carrier and stamped registration plate.
  box(graphite,.205,.997,-2.126,.34,.49,.178,.031);
  const spare = wheelModel.clone();
  spare.position.set(.205,1.056,-2.225);
  spare.rotation.y = pi/2;
  root.add(spare);
  box(seal,-.358,.796,-2.067,.505,.148,.061,.014);
  const plate = texture(512,128,(ctx,w,h)=>{
    ctx.fillStyle='#e1d9b8';
    ctx.fillRect(0,0,w,h);
    ctx.strokeStyle=ctx.fillStyle='#242623';
    ctx.lineWidth=6;
    ctx.strokeRect(6,6,w-12,h-12);
    ctx.font='bold 82px Arial';
    ctx.textAlign='center';
    ctx.fillText('LW  047',256,94);
  });
  add(new T.MeshStandardMaterial({map:plate}),new T.PlaneGeometry(.469,.119),-.358,.796,-2.1,0,pi);
  box(graphite,-.36,.913,-2.093,.23,.04,.055,.012);
  bar(alloy,vec(-.628,.305,-1.78),vec(-.628,.297,-2.132),.056);
  bar(seal,vec(-.628,.297,-2.133),vec(-.628,.297,-2.136),.046);
  finish();

  function weather(dent) {
    hood.rotation.x = .056 + .26*dent;
    hood.position.y = 1.121 + .08*dent;
    body.color.setHex(paint).multiplyScalar(1-.62*dent);
  }
  function reflect(daylight) {
    const brightness = .045 + .95 * daylight;
    body.envMapIntensity = brightness;
    glass.envMapIntensity = brightness * 2.5;
    alloy.envMapIntensity = brightness * .84;
  }
  return { wheels, weather, reflect };
}
