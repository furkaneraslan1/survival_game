import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFile } from 'node:fs/promises';
import { infectedProfiles, infectedActions } from '../infected-profiles.mjs';

const root = new T.Group();
const finish = new T.MeshStandardMaterial({ vertexColors:true, roughness:.77, metalness:.14 });
const rubber=0x231f21, iron=0x565954, brass=0xae7737, linen=0xbab392, blood=0x6e1916;
let seed=979;
const random=()=> (seed=seed*16807%2147483647)/2147483647;
let parts=[];
function shape(g,c,x,y,z,rx=0,ry=0,rz=0) {
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
  const { position:p, normal, uv } = g.attributes;
  const rgb=[];
  for (let i=0;i<p.count;i++) {
    const nx=Math.abs(normal.getX(i)), ny=Math.abs(normal.getY(i));
    const u = nx>.65 ? p.getZ(i) : p.getX(i);
    const v = ny>.65 ? p.getZ(i) : p.getY(i);
    uv.setXY(i,u*3.2+.5,v*3.2+.5);
    const worn = Math.sin(p.getX(i)*197+p.getZ(i)*93+p.getY(i)*251);
    const shade = .72+.33*random()+worn*.17;
    rgb.push(...new T.Color(c).multiplyScalar(shade).toArray());
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  parts.push(g);
}
function block(c,x,y,z,w,h,d,rx,ry,rz) {
  shape(new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
}
function tube(c,a,b,r,t=r) {
  const start = new T.Vector3(...a), end = new T.Vector3(...b);
  const dir = end.clone().sub(start);
  const g = new T.CylinderGeometry(t,r,dir.length(),8);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
  shape(g,c,...start.lerp(end,.5).toArray());
}
function oval(c,x,y,z,w,h,d,dome=false) {
  shape(new T.SphereGeometry(1,20,10,0,Math.PI*2,0,dome?Math.PI/2:Math.PI).scale(w,h,d),c,x,y,z);
}
function ring(c,x,y,z,r,t,rx=0) {
  shape(new T.TorusGeometry(r,t,6,20),c,x,y,z,rx);
}
function assemble(name) {
  const mesh=new T.Mesh(mergeGeometries(parts),finish);
  mesh.name=name;
  root.add(mesh);
  parts=[];
}
function respirator() {
  oval(rubber,0,-.018,.105,.071,.058,.049);
  for (const s of [-1,1]) {
    tube(iron,[s*.039,-.017,.13],[s*.076,-.021,.168],.034);
    tube(rubber,[s*.075,-.021,.167],[s*.08,-.022,.173],.027);
    tube(rubber,[s*.044,-.015,.111],[s*.091,.021,.004],.01);
  }
}
function goggles(z) {
  for (const s of [-1,1]) {
    oval(0x131b1e,s*.036,.043,z,.035,.032,.018);
    ring(brass,s*.036,.043,z+.009,.032,.006);
    oval(0x97b9b7,s*.032,.054,z+.018,.01,.004,.002);
  }
}
for (const {id,index:i,color:c,base} of infectedProfiles) {
  const z=base===1?.104:.088;
  if ([0,2,4,6,8].includes(i)) {
    oval(c,0,.067,0,.117,.109,.141,true);
    oval(rubber,0,.068,0,.119,.009,.144);
    for (const s of [-1,1]) {
      tube(rubber,[s*.097,.08,.037],[s*.064,-.051,.056],.009);
      block(iron,s*.101,.039,.01,.021,.071,.046);
    }
  }
  switch(i) {
    case 0:
      oval(c,0,.073,.063,.126,.012,.121);
      block(c,0,.134,0,.037,.092,.18);
      tube(rubber,[0,.125,.113],[0,.125,.175],.04);
      tube(0xffdf90,[0,.125,.175],[0,.125,.18],.031);
      respirator();
      break;
    case 1:
      for (let n=0;n<5;n++) {
        const g=new T.CylinderGeometry(.106,.107,.023,24).scale(1,1,1.19);
        shape(g,n===1?0x934e3b:linen,0,.052+n*.016,0,0,0,-.27+n*.035);
      }
      block(blood,.055,.052,.107,.047,.06,.009,0,.38,-.16);
      block(linen,-.087,-.036,.005,.026,.19,.014,.31,.2,-.2);
      break;
    case 2:
      block(c,0,.032,.146,.207,.24,.028,-.1);
      for(const s of [-1,1]) block(c,s*.102,.034,.083,.018,.221,.132,-.1,s*.11);
      block(rubber,0,.057,.16,.169,.085,.023,-.1);
      block(0x394d49,0,.057,.175,.138,.054,.008,-.1);
      for(let n=0;n<4;n++) block(rubber,0,-.016-n*.014,.17,.092,.005,.008);
      break;
    case 3:
      oval(c,0,.075,0,.115,.106,.138,true);
      shape(new T.CylinderGeometry(.107,.185,.065,24,1,true).scale(1,1,1.1),c,0,.081,0,-.1);
      block(c,0,-.006,-.107,.213,.18,.047,.13);
      break;
    case 4:
      for(let r=0;r<5;r++) {
        const y=.059-r*.031;
        tube(iron,[-.09,y,.146],[.09,y,.146],.0045);
        for (const s of [-1,1]) tube(iron,[s*.09,y,.146],[s*.111,y,.015],.005);
      }
      for(const s of [-1,1]) tube(iron,[s*.09,.08,.147],[s*.09,-.069,.147],.006);
      break;
    case 5:
      oval(c,0,.092,0,.115,.104,.139,true);
      oval(linen,0,.096,0,.193,.017,.204);
      for(let n=0;n<26;n++) {
        const a=n*.242, x=.16*Math.cos(a), b=.174*Math.sin(a);
        tube(iron,[x,.094,b],[x*.88,-.12+random()*.072,b*.88],.0024);
      }
      ring(iron,0,.016,0,.159,.004,Math.PI/2);
      break;
    case 6:
      oval(c,0,.071,-.024,.153,.016,.192);
      block(0xe1b854,0,.133,.01,.027,.114,.198);
      block(brass,0,.115,.14,.074,.072,.018);
      respirator();
      break;
    case 7:
      oval(0x473731,0,.064,0,.119,.12,.138,true);
      for(const s of [-1,1]) {
        tube(0x765641,[s*.067,.132,0],[s*.183,.254,-.052],.026,.014);
        tube(0x97744e,[s*.183,.254,-.052],[s*.216,.405,-.124],.014,.002);
        tube(linen,[s*.151,.226,-.043],[s*.136,.315,.014],.011,.002);
        tube(linen,[s*.194,.298,-.077],[s*.281,.348,-.059],.012,.002);
        block(0x4d3a32,s*.091,.019,-.016,.058,.135,.118);
      }
      break;
    case 8:
      for(let j=-2;j<=2;j++) block(rubber,j*.034,.173-Math.abs(j)*.011,.022,.015,.01,.128);
      goggles(z+.019);
      break;
    case 9:
      oval(rubber,0,.089,0,.19,.012,.2);
      shape(new T.CylinderGeometry(.088,.111,.128,20),c,0,.147,0);
      ring(brass,0,.115,0,.109,.006,Math.PI/2);
      tube(0x976f4e,[0,.003,.082],[0,-.039,.213],.071,.033);
      tube(0x805739,[0,-.039,.213],[0,-.112,.287],.033,.003);
      goggles(z+.023);
      break;
  }
  assemble(id+'_Head');
  const y=base===1?.177:.14;
  if ([0,4,6,8].includes(i)) {
    const dz=base===1?.168:.149;
    block(i===6?iron:c,0,y-.047,-dz,.264,.282,.14);
    for (const s of [-1,1]) {
      block(rubber,s*.094,y-.047,-dz-.073,.029,.29,.018);
      if (i===6) tube(0xc3b18b,[s*.069,y-.211,-dz-.102],[s*.069,y+.063,-dz-.102],.055);
    }
    if (i!==6) {
      block(linen,0,y-.011,-dz-.075,.174,.035,.018);
      block(rubber,0,y-.111,-dz-.089,.186,.084,.036);
      for (const side of [-1,1]) block(iron,side*.094,y-.072,-dz-.093,.04,.047,.013);
    }
  }
  if ([1,3,5,7,9].includes(i)) {
    oval(c,0,y+.119,-.01,.158,.048,.127);
    for (const s of [-1,1]) block(c,s*.133,y,.086,.05,.26,.073,0,0,s*.34);
  } else {
    block(i===2?iron:rubber,0,y,.138,.298,.198,.057);
    for(let j=-1;j<=1;j++) block(c,j*.093,y,.183,.084,.118,.044);
  }
  assemble(id+'_Spine2');
}

// Bake local rotation offsets as reusable clips. Keep legs and root on the
// source stride to preserve foot contacts. The bite peaks at 320 ms.
const clips=[];
for (const {id,index,kind} of infectedProfiles) {
  const sign=index%2?1:-1;
  const lean=[.21,.09,.16,.06,.13,.02,.15,.31,.26,.035][index];
  for(const action of Object.keys(infectedActions)) {
    const tracks=[];
    const duration={Idle:2.4,Walk:1.33333,Idle_Attack:.94,Hit:.57,Death:1.7}[action];
    const frames=32;
    for(const joint of ['Spine2','Head','RightArm','LeftArm','RightForeArm','LeftForeArm']) {
      const times=[],rotations=[];
      const anchor=id+'_'+joint;
      if(!root.getObjectByName(anchor)) {
        const o=new T.Group();
        o.name=anchor;
        root.add(o);
      }
      for(let f=0;f<=frames;f++) {
        const t=f/frames, phase=t*2*Math.PI;
        const gait=Math.sin(phase+index*.535);
        const wind=Math.sin(phase*2+.32*index);
        let bend=lean,turn=.09*gait,tilt=.07*sign,lift=.07*gait;
        switch(action) {
          case 'Idle':
            bend+=.04*wind;
            turn+=.26*Math.cos(phase);
            tilt+=.1*wind;
            break;
          case 'Walk':
            bend+=.049*wind;
            tilt+=gait*(kind==='brute'?.14:.085);
            lift+=.135*Math.cos(phase)*sign;
            break;
          case 'Idle_Attack': {
            const bite=Math.exp(-(((t-.34)/.145)**2));
            bend+=.44*bite-.13*Math.sin(Math.PI*t);
            turn=.24*sign*Math.sin(phase);
            tilt=.2*sign*bite;
            lift=.37*bite;
            break;
          }
          case 'Hit': {
            const hit=Math.sin(Math.PI*Math.sqrt(t));
            bend-=.35*hit;
            tilt=.42*hit*sign;
            turn=sign*.37*hit;
            lift=-.25*hit;
            break;
          }
          case 'Death':
            bend*=1-t;
            turn=sign*.33*Math.sin(t*Math.PI);
            tilt=sign*.14*Math.sin(t*Math.PI);
            lift=.36*Math.sin(phase)*(1-t);
            break;
        }
        const side=joint.startsWith('Left')?1:-1;
        const rest = action==='Walk' || action==='Idle';
        const back = action==='Walk' ? -.39 : action==='Idle' ? -.34 : 0;
        const gaze = rest ? (action==='Walk' ? -.54 : -.42) : action==='Idle_Attack' ? -.32 : 0;
        const angles=joint==='Spine2'?[bend+back,turn*.52,tilt]:
          joint==='Head'?[gaze-bend*.56,turn,tilt*1.14]:
          joint.endsWith('ForeArm')?[lift*.5,0,side*lift*.4]:[lift,side*lift*.5,side*tilt*.57];
        rotations.push(...new T.Quaternion().setFromEuler(new T.Euler(...angles)).toArray());
        times.push(duration*t);
      }
      tracks.push(new T.QuaternionKeyframeTrack(anchor+'.quaternion',times,rotations));
    }
    clips.push(new T.AnimationClip(id+'_'+action,duration,tracks));
  }
}

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const glb=await new GLTFExporter().parseAsync(root,{ binary:true, animations:clips, trs:true });
await writeFile('assets/infected-kit.glb',new Uint8Array(glb));
console.log(clips.length,'clips,',glb.byteLength,'bytes');
