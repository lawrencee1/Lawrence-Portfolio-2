// What a mistake leaves open, for how long, and which punch belongs there. Plain data, so that the rules, the
// opponent and the signs on the page all talk about the same opening. Sides and hands are always the PLAYER's.
// Below that: the second in the player's corner, who sees all of it and says one useful thing between rounds.
import { fighter } from './roster.js';

export const OPENING = {
  // Worth of a punch into it: [anything that lands, the right hand, the right punch from the right hand].
  dodge: { worth: [1.20, 1.70, 2.30], rank: 4 },                 // it missed: an arm is out and one side is bare
  hurt: { worth: [1.20, 1.30, 1.45], rank: 3, secs: 0 },         // it is on wobbly legs
  tired: { worth: [1.10, 1.20, 1.30], rank: 0, secs: .3 },       // out of steam, hands down, blowing
  block: { worth: [1.00, 1.20, 1.40], rank: 2, secs: .85 },      // a big one stopped by the gloves has to come home first
  body: { worth: [1.00, 1.15, 1.35], rank: 1, secs: 1.15 },      // a dig to the body brings the hands down
  jab: { worth: [1.00, 1.15, 1.35], rank: 1, secs: .85 },        // a jab in the eyes: for a moment it cannot see the other hand
  high: { worth: [1.00, 1.00, 1.20], rank: 0, secs: .3 },        // both gloves up around its ears: the body is free
};

/** One opening, reused for the whole fight. `foe.gap` in the fight state is this object, or null when nothing is open. */
export class Opening {
  constructor() { this.side = 'right'; this.hand = 'R'; this.target = 'head'; this.punch = 'cross'; this.why = ''; this.how = ''; this.secs = 0; this.time = 1; this.left = 0; }
  get on() { return this.secs > 0; }
  shut() { this.secs = this.left = 0; }
  tick(dt) { if (this.secs > 0) { this.secs = Math.max(0, this.secs - dt); this.left = this.secs / this.time; } }

  open(why, secs, hand, punch, target = 'head', how = '') {
    if (this.on && OPENING[this.why].rank > OPENING[why].rank) return false;          // the bigger chance stays on the screen
    this.why = why; this.secs = this.time = secs; this.left = 1; this.hand = hand; this.side = hand === 'R' ? 'right' : 'left'; this.punch = punch; this.target = target; this.how = how;
    return true;
  }
  /**
   * The opponent's `arm` ('L' or 'R', its own) has missed. That arm is still out, so the side it came from is bare: its left is
   * on the player's right. Three things to learn: slip and hit back on the side where the glove went by, duck and come up
   * with an uppercut, lean back and send the cross after it.
   */
  missed(arm, how, secs, lead) {
    const near = arm === 'L' ? 'R' : 'L', rear = lead ? 'L' : 'R';
    if (how === 'down') return this.open('dodge', secs, near, 'uppercut', 'head', how);
    if (how === 'back') return this.open('dodge', secs, rear, 'cross', 'head', how);
    return this.open('dodge', secs, near, near === rear ? 'cross' : 'hook', 'head', how);
  }
  /** 0 any punch, 1 the right hand, 2 the right punch from the right hand. */
  fits(hand, kind, part) {
    if (this.target === 'body') return part === 'head' ? 0 : 2;
    if (this.target === 'head' && part !== 'head' && !(kind === 'uppercut' && part === 'chest')) return 0;
    if (hand !== this.hand) return 0;
    return kind === this.punch || (this.why !== 'dodge' && kind !== 'jab') ? 2 : 1;
  }
  worth(fit) { return OPENING[this.why].worth[fit]; }
}

/* ---------- between rounds ---------- */

const NAME = { jab: 'jab', cross: 'cross', hook: 'hook', uppercut: 'uppercut' };

/** One short piece of advice after each round, picked from what really happened in it and never from chance. Nothing here changes the fight. */
export class Second {
  constructor(foeId) { this.tip = fighter(foeId).tip; this.name = fighter(foeId).name; this.said = ''; this.clear(); }
  clear() { this.n = { hit: 0, bare: 0, caught: 0, blocked: 0, chance: 0, taken: 0, weak: 0, read: 0, winded: 0, strain: 0, landed: 0, thrown: 0, body: 0 }; this.punch = ''; }
  add(key) { this.n[key]++; }

  /** {key, text}. The most costly mistake first, and not the same words twice running when there is something else to say. */
  advice() {
    const n = this.n, list = [];
    if (n.bare >= 2 && n.bare > .3 * n.hit) list.push(['hands', 'Hands up. You were hit with your guard down.']);
    if (n.caught >= 3 && n.caught > .4 * n.hit) list.push(['timing', 'You get hit while you punch. Let its punch go by first, then throw.']);
    if (n.read >= 1) list.push(['change', `${this.name} has read your ${NAME[this.punch] || 'punch'}. Change the hand or the target.`]);
    if (n.chance >= 3 && n.taken < .34 * n.chance) list.push(['answer', 'You make it miss. Now hit back, the moment the glove goes by.']);
    if (n.winded >= 1) list.push(['breathe', 'You ran out of steam. Throw fewer, throw them better, and breathe.']);
    if (n.strain >= 1 || (n.blocked >= 10 && n.chance <= 1)) list.push(['move', 'Your arms are doing all the work. Slip or duck some of those.']);
    if (n.weak >= 3) list.push(['feet', 'You punch while you lean away. Get your weight back under you first.']);
    if (n.thrown < 8) list.push(['work', 'You have to throw to win this. Start with the jab.']);
    list.push(['plan', this.tip]);
    if (n.landed >= 8 && n.body === 0) list.push(['body', 'Go to the body too. It brings the hands down.']);
    const [key, text] = list.find(([k]) => k !== this.said) ?? list[0];
    this.said = key; return { key, text };
  }
}
