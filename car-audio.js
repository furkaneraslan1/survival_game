// One reusable audio context, with a short-lived engine and tyre mix per drive.
export function createCarAudio() {
  let context, drive;

  function enter() {
    if (!window.AudioContext) return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') context.resume().catch(() => {});
      drive ??= createDriveMix(context);
    } catch (error) {
      console.warn('Vehicle audio unavailable', error);
    }
  }

  function leave() {
    drive?.stop();
    drive = null;
  }

  return {
    enter, leave,
    update: car => drive?.update(car.speed, car.braking, car.condition),
    impact: (speed, infected = false) => drive?.impact(speed, infected),
  };
}

export function createDriveMix(ctx) {
  const bus = ctx.createGain();
  bus.gain.value = .56;
  bus.connect(ctx.destination);
  const loops = [];
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  function noiseSource(type, hz, resonance) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = resonance;
    source.connect(filter);
    return { source, filter };
  }

  function loop(source, output = source) {
    const volume = ctx.createGain();
    volume.gain.value = 0;
    output.connect(volume).connect(bus);
    loops.push(source);
    source.start();
    return volume.gain;
  }

  // Uneven firing pulses with upper harmonics audible on small speakers.
  const motor = ctx.createOscillator();
  motor.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(13),
    Float32Array.of(0, .7, .95, .25, .55, .18, .3, .09, .12, .07, .1, .04, .03)));
  motor.frequency.value = 31;
  const rumble = loop(motor);
  const flutter = ctx.createOscillator();
  flutter.frequency.value = 8;
  const wobble = ctx.createGain();
  wobble.gain.value = 1.15;
  flutter.connect(wobble).connect(motor.frequency);
  flutter.start();
  loops.push(flutter);

  const exhaust = noiseSource('lowpass', 240, .9);
  exhaust.source.loop = true;
  const roar = loop(exhaust.source, exhaust.filter);
  const tyres = noiseSource('bandpass', 1100, 3);
  tyres.source.loop = true;
  const skid = loop(tyres.source, tyres.filter);
  const squeal = ctx.createOscillator();
  const whistle = loop(squeal);

  function update(speed, braking, condition, now = ctx.currentTime) {
    const pace = Math.min(1, Math.abs(speed) / 26);
    const running = condition > 0;
    const friction = braking ? Math.min(1, Math.abs(speed) / 12) : 0;
    motor.frequency.setTargetAtTime(31 + 83 * pace, now, .085);
    flutter.frequency.setTargetAtTime(8 + 20 * pace, now, .1);
    rumble.setTargetAtTime(running ? .16 + .17 * pace : 0, now, .045);
    exhaust.filter.frequency.setTargetAtTime(230 + 780 * pace, now, .08);
    roar.setTargetAtTime(running ? .15 + .25 * pace : 0, now, .06);
    skid.setTargetAtTime(.42 * friction, now, .025);
    squeal.frequency.setTargetAtTime(730 + 610 * friction, now, .04);
    whistle.setTargetAtTime(.037 * friction, now, .02);
  }

  const lastHit = [-Infinity, -Infinity];
  function impact(speed, infected, now = ctx.currentTime) {
    const channel = Number(infected);
    if (now - lastHit[channel] < .075) return;
    lastHit[channel] = now;
    const power = Math.min(1, .25 + Math.abs(speed) / 28);
    function burst(source, output, delay, peak, length) {
      const start = now + delay;
      const level = ctx.createGain();
      level.gain.setValueAtTime(0, start);
      level.gain.linearRampToValueAtTime(peak * power, start + .004);
      level.gain.exponentialRampToValueAtTime(.0001, start + length);
      output.connect(level).connect(bus);
      source.start(start);
      source.stop(start + length);
    }
    function knock(hz, end, delay, peak, length) {
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(hz, now + delay);
      osc.frequency.exponentialRampToValueAtTime(end, now + delay + length * .5);
      burst(osc, osc, delay, peak, length);
    }
    const crash = noiseSource('lowpass', infected ? 920 : 5100, .7);
    burst(crash.source, crash.filter, 0, infected ? .85 : .95, infected ? .19 : .38);
    if (infected) {
      knock(155, 42, 0, .94, .23);
      knock(87, 37, .085, .45, .15);
    } else {
      knock(210, 57, 0, .72, .34);
      knock(770, 590, .008, .22, .31);
      knock(1260, 1080, .026, .13, .36);
    }
  }

  function stop() {
    const now = ctx.currentTime;
    bus.gain.setTargetAtTime(0, now, .009);
    for (const source of loops) source.stop(now + .07);
    motor.onended = () => bus.disconnect();
  }
  return { update, impact, stop };
}
