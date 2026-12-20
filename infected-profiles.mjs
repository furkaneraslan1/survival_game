// Shared indices connect the motion tracks and encounters.
export const infectedProfiles = [
  ['The Miner', 1, 'walker', 0xc78d36, 'A low, searching gait with a heavy forward lean.'],
  ['The Orderly', 2, 'medic', 0x83aaa1, 'A twitching right shoulder and uneven steps.'],
  ['The Welder', 1, 'brute', 0x516275, 'Heavy, square shoulders and a stiff neck.'],
  ['The Ferryman', 2, 'walker', 0xc17f29, 'A rolling stride and a loose upper body.'],
  ['The Warden', 1, 'brute', 0x394c59, 'Broad shoulders and a crushing forward bite.'],
  ['The Beekeeper', 2, 'howler', 0xb9ac75, 'Head thrown back before a piercing scream.'],
  ['The Firewatch', 1, 'walker', 0xab3e2c, 'A dragging shoulder and a slow lunge.'],
  ['The Trapper', 2, 'ambusher', 0x78764e, 'A low, crooked stalking posture.'],
  ['The Courier', 1, 'ambusher', 0xb34d28, 'A restless stance and a sudden reach.'],
  ['The Plague Doctor', 2, 'howler', 0x443e46, 'A probing head tilt and an arched back.'],
].map(([name, base, kind, color, description], index) => ({
  id: 'INF' + String(index + 1).padStart(2,'0'), name, base, kind, color, description, index,
}));

export const infectedActions = {
  Idle: 'Idle', Walk: 'Walk', Idle_Attack: 'Bite', Hit: 'Recoil', Death: 'Death',
};
