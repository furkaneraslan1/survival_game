import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { writeFile } from 'node:fs/promises';
import { infectedProfiles, infectedActions } from '../infected-profiles.mjs';

const root = new T.Group();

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
