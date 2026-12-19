export function freshVitals() {
  return { hunger: 100, thirst: 100, stamina: 100, exhausted: false };
}

export function advanceVitals(vitals, dt, moving, sprint, cycling) {
  const running = moving && sprint && !cycling && !vitals.exhausted;
  const effort = running ? 2 : cycling ? 1.5 : moving ? 1.2 : 1;
  vitals.hunger = Math.max(0, vitals.hunger - dt * effort * .19);
  vitals.thirst = Math.max(0, vitals.thirst - dt * effort * .28);
  const recovery = moving || cycling ? 5 : 14;
  vitals.stamina = Math.min(100, Math.max(0, vitals.stamina + dt * (running ? -8 : recovery)));
  if (!vitals.stamina) vitals.exhausted = true;
  else if (vitals.stamina >= 35) vitals.exhausted = false;
  const pace = (vitals.hunger <= 25 ? .78 : 1) * (vitals.thirst <= 25 ? .73 : 1);
  return { running: running && !vitals.exhausted, pace };
}

export function canConsume(vitals, item) {
  return ['hunger', 'thirst', 'stamina'].some(key => item?.[key] && vitals[key] < 100);
}

export function consume(vitals, item) {
  for (const key of ['hunger', 'thirst', 'stamina']) {
    vitals[key] = Math.min(100, vitals[key] + (item[key] || 0));
  }
  if (vitals.stamina >= 35) vitals.exhausted = false;
}
