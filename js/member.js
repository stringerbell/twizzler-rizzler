// Secret member card helpers.

// Turns a codename into a member number that is always the same for that name.
export function memberId(codename) {
  const name = String(codename || '').trim().toLowerCase();
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const n = (h >>> 0).toString(36).toUpperCase().padStart(8, '0').slice(-8);
  return `TR-${n.slice(0, 4)}-${n.slice(4)}`;
}

export function certificateName(codename) {
  const name = String(codename || '').trim();
  return name || 'Agent ???';
}
