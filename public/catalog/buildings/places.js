export function place(m) {
  if (m.status === 'active' && /^(CT\d+|ST[567]|HUT[123]|UNI5|M2|Y1|G7)$/.test(m.code)) {
    return { ...m, access: 'tested', visit: m.code === 'UNI5' ? 'site=UNI5' : m.visit };
  }
  return m;
}
