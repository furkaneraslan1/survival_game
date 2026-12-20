// Shared indices connect the generated equipment, motion tracks and encounters.
export const infectedProfiles = [
  ['The Miner', 1, 'walker', 0xc78d36, 'Headlamp, dust mask and a low, searching gait.'],
  ['The Orderly', 2, 'medic', 0x83aaa1, 'Bloodied head dressing and a twitching right shoulder.'],
  ['The Welder', 1, 'brute', 0x516275, 'A hinged steel face shield and heavy, square shoulders.'],
  ['The Ferryman', 2, 'walker', 0xc17f29, 'Oilskin hat, salt-stained coat and a rolling stride.'],
  ['The Warden', 1, 'brute', 0x394c59, 'A riot helmet, cage visor and a crushing forward bite.'],
  ['The Beekeeper', 2, 'howler', 0xb9ac75, 'Wide brim, torn veil and a head thrown back to scream.'],
  ['The Firewatch', 1, 'walker', 0xab3e2c, 'Rescue helmet, breathing apparatus and a dragging shoulder.'],
  ['The Trapper', 2, 'ambusher', 0x78764e, 'Antlered headdress and a low, crooked stalking posture.'],
  ['The Courier', 1, 'ambusher', 0xb34d28, 'A cracked cycling helmet and messenger pack.'],
  ['The Plague Doctor', 2, 'howler', 0x443e46, 'Long beaked mask, brass eyepieces and a probing head tilt.'],
].map(([name, base, kind, color, description], index) => ({
  id: 'INF' + String(index + 1).padStart(2,'0'), name, base, kind, color, description, index,
}));

export const infectedActions = {
  Idle: 'Idle', Walk: 'Walk', Idle_Attack: 'Bite', Hit: 'Recoil', Death: 'Death',
};
