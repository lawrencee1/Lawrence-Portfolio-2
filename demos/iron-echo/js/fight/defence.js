// What the player is doing to not get hit: which gloves are up, and is the head off its usual spot?
// Fight uses it for the rules, Mirror uses it on its own to show the same signs. Pure logic, no DOM.
import * as THREE from '../../vendor/three/three.bundle.min.js';
import { headOf } from '../track/moves.js';

const { clamp } = THREE.MathUtils, V3 = THREE.Vector3;
const smooth = (x) => (x = clamp(x, 0, 1), x * x * (3 - 2 * x)), ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const a = new V3(), d = new V3();

export const DEFENCE = {
  hand: [.55, .30],                                             // share of the face a glove must cover to count as up, and to stay up
  wall: [.52, .30], hold: .14,                                  // both together: the guard is up, stays up; seconds that a shaky picture may interrupt it
  dodge: { side: .13, down: .13, back: .12, keep: .65, hold: .16 },   // how far the head must be from its usual place (human metres), how much of that keeps a dodge going, and for how long after
};

/** 0..1: how well the gloves cover the face right now. `busy(i)` skips a hand that is punching, `each` gets the share of either hand. */
export function cover(robot, busy = null, each = null) {
  const v = robot.volumes, k = robot.scale, yaw = robot.group.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
  let sum = 0;
  for (let i = 0; i < 2; i++) {
    if (each) each[i] = 0;
    if (busy?.(i)) continue;
    d.subVectors((i ? v.fistR : v.fistL).c, v.head.c).divideScalar(k); a.set(d.x * c - d.z * s, d.y, d.x * s + d.z * c);
    const one = smooth(1.35 - Math.abs(a.y + .02) * 3.2) * smooth(1.6 - Math.abs(a.x) * 3.6) * smooth(1.7 - Math.abs(a.z + .22) * 3.2);
    sum += one; if (each) each[i] = one;
  }
  return clamp(sum * .62, 0, 1);
}

export class Defence {
  constructor() { this.hands = [false, false]; this.share = [0, 0]; this.away = new V3(); this.pace = new V3(); this.was = new V3(); this.clear(); }
  clear() { this.guard = this.wallT = this.evadeT = this.evade = 0; this.wall = false; this.evading = ''; this.usual = null; this.hands.fill(false); this.away.set(0, 0, 0); this.pace.set(0, 0, 0); }

  /** After the pose has been applied to the robot. */
  update(dt, robot, pose, busy = null) {
    const [on, off] = DEFENCE.wall, D = DEFENCE.dodge;
    this.guard = cover(robot, busy, this.share);
    for (let i = 0; i < 2; i++) this.hands[i] = this.share[i] > DEFENCE.hand[this.hands[i] ? 1 : 0];
    this.wallT = this.guard > (this.wall ? off : on) ? DEFENCE.hold : this.wallT - dt; this.wall = this.wallT > 0;
    headOf(pose, a); if (!this.usual) { this.usual = a.clone(); this.was.copy(a); }
    // how fast the head is going, for weight that is falling away or walking on to something
    if (dt > 0) this.pace.lerp(d.subVectors(a, this.was).divideScalar(dt), ease(14, dt)); this.was.copy(a);
    const m = this.away.subVectors(a, this.usual), far = m.length();
    this.usual.addScaledVector(m, ease(far < .07 ? 1.2 : .22, dt));              // standing somewhere else becomes the usual place
    const side = Math.abs(m.x) / D.side, down = -m.y / D.down, back = m.z / D.back, most = Math.max(side, down, back);
    this.evade = clamp(most, 0, 2);
    if (most >= (this.evading ? D.keep : 1)) { this.evadeT = D.hold; this.evading = side >= down && side >= back ? (m.x > 0 ? 'right' : 'left') : down > back ? 'down' : 'back'; }
    else if ((this.evadeT -= dt) <= 0) this.evading = '';
    return this;
  }
}
