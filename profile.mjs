export let account = null;
export let guestSeed;
const el = id => document.getElementById(id);
let saveNow = async () => true;
let started = false;

async function api(action, data) {
  const body = data && JSON.stringify(data);
  const res = await fetch('/api/world/' + action, body ? {
    method: 'POST', body, headers: {'Content-Type': 'application/json'},
    keepalive: body.length < 55000,
  } : {cache:'no-store'});
  if (!res.headers.get('content-type')?.includes('application/json')) throw Error('Account server unavailable');
  const result = await res.json();
  if (!res.ok) throw Error(result.error);
  return result;
}

export async function prepareProfile({ story = false } = {}) {
  const params = new URLSearchParams(location.search);
  const main = story || ![...params.keys()].some(k => k !== 'lang');
  if (main) guestSeed = crypto.getRandomValues(new Uint32Array(2)).join('-');
  const status = el('profile-status');
  let session;
  try {
    session = await api('session');
  } catch {
    status.textContent = 'Offline guest · No account server';
    return;
  }
  if (main) account = session;
  el('profile-actions').hidden = false;
  el('profile-login').hidden = !!session;
  el('profile-logout').hidden = !session;
  el('profile-back').hidden = !session || main;
  if (account) {
    el('seed-form').classList.add('hidden');
    el('profile-name').textContent = account.name;
    status.textContent = story ? (account.state?.story ? 'Story loaded' : 'New story')
      : account.state ? 'World loaded' : 'New personal world';
  } else status.textContent = main ? 'Guest · Progress is temporary' : 'Preview · Progress is temporary';
  const dialog = el('profile-dialog');
  el('profile-login').onclick = () => dialog.showModal();
  el('profile-close').onclick = () => dialog.close();
  el('profile-form').onsubmit = async e => {
    e.preventDefault();
    const form = e.currentTarget;
    const operation = e.submitter?.value || 'login';
    const message = el('profile-error');
    message.textContent = 'Connecting…';
    try {
      await api(operation, { name: form.elements.username.value, password: form.elements.password.value });
      location.replace('/');
    } catch (err) { message.textContent = err.message; }
  };
  el('profile-logout').onclick = async () => {
    if (started && !await saveNow()) return;
    try {
      await api('logout', {});
      started = false;
      location.replace('/');
    } catch (err) { status.textContent = err.message; }
  };
}

export function differences(before, after) {
  const patch = {};
  for (const [key, value] of Object.entries(after)) {
    if (JSON.stringify(before[key]) !== JSON.stringify(value)) patch[key] = value;
  }
  for (const key of Object.keys(before)) if (!(key in after)) patch[key] = null;
  return patch;
}

export function startSaving(capture, canSave = () => true) {
  if (!account) return;
  const status = el('profile-status');
  let baseline = account.state || {}, pending;
  const write = async () => {
    const snapshot = capture();
    const state = differences(baseline, snapshot);
    if (!Object.keys(state).length) return true;
    try {
      const result = await api('save', { seed: account.seed, revision: account.revision, state });
      account.revision = result.revision;
      baseline = snapshot;
      if (canSave()) status.textContent = 'Saved · ' + new Date().toLocaleTimeString();
      return true;
    } catch (err) {
      status.textContent = 'Not saved · ' + err.message;
      el('save-error').textContent = status.textContent;
      return false;
    }
  };
  saveNow = async () => {
    if (!started) return true;
    while (pending) await pending;
    if (!canSave()) return true;
    el('save-error').textContent = '';
    pending = write().finally(() => { pending = null; });
    return pending;
  };
  started = true;
  el('profile-save').hidden = false;
  el('profile-save').onclick = saveNow;
  setInterval(saveNow, 7000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) saveNow(); });
}
