// PaperCut Core: object pool with a hard cap.
export function createPool(make, max) {
  const free = [];
  let made = 0;
  return {
    take() { if (free.length) return free.pop(); if (made >= max) return null; made++; return make(); },
    give(item) { free.push(item); },
  };
}
