// PaperCut Core: damped spring, used for squash and hanging signs.
export function createSpring(value = 0, stiffness = 120, damping = 12) {
  return {
    value, velocity: 0, target: value,
    kick(v) { this.velocity += v; },
    step(dt) {
      const d = Math.min(dt, 1 / 30);
      this.velocity += ((this.target - this.value) * stiffness - this.velocity * damping) * d;
      this.value += this.velocity * d;
      return this.value;
    },
  };
}
