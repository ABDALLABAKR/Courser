// Mode registry. To add a demonstration: add a compute function in
// src/physics/physics.js (COMPUTE map), a preset in src/state.js (MODE_PRESETS)
// and a descriptor here. Everything else (scene, hand, panel, timeline) is generic.
//
// groups — which scene objects the mode uses (also the timeline / step groups):
//   source current field bvec probe velocity force angle hand vxB particleMotion

export const MODES = {
  wire: {
    name: 'Straight wire',
    title: 'Magnetic field around a straight current-carrying wire',
    rule: 'grip',
    groups: ['source', 'current', 'field', 'bvec', 'probe', 'angle', 'hand'],
    angle: ['I', 'r'],
    camera: { pos: [6.5, 3.6, 7.5], target: [0.5, 0, 0] },
    steps: [
      { caption: 'A long straight wire carries a current I.', show: ['source', 'current'] },
      { caption: 'The magnetic field forms circles around the wire.', show: ['field'] },
      { caption: 'Grip the wire with your right hand: thumb along I.', show: ['hand'] },
      { caption: 'Your curled fingers show the direction of B around the wire.', show: [] },
      { caption: 'At point P, B is tangent to the circle: B = μ₀I / 2πr.', show: ['probe', 'bvec', 'angle'] },
    ],
  },
  conductor: {
    name: 'Force on conductor',
    title: 'Magnetic force on a current-carrying conductor',
    rule: 'three',
    groups: ['source', 'current', 'field', 'bvec', 'force', 'angle', 'hand'],
    angle: ['I', 'B'],
    camera: { pos: [6.2, 4.4, 8.2], target: [0, 0.2, 0] },
    steps: [
      { caption: 'A conductor of length L carries a current I.', show: ['source', 'current'] },
      { caption: 'It sits in a uniform magnetic field B.', show: ['field', 'bvec'] },
      { caption: 'θ is the angle between the current and the field.', show: ['angle'] },
      { caption: 'Thumb along I, index finger along B.', show: ['hand'] },
      { caption: 'The middle finger gives the force: F = I(L × B), F = ILB sin θ.', show: ['force'] },
    ],
  },
  particle: {
    name: 'Moving charge',
    title: 'Magnetic force on a moving charged particle',
    rule: 'three',
    groups: ['source', 'field', 'bvec', 'velocity', 'force', 'angle', 'hand', 'vxB', 'particleMotion'],
    angle: ['v', 'B'],
    camera: { pos: [5.8, 4.6, 8.6], target: [0, 0.4, 0] },
    steps: [
      { caption: 'A charged particle moves with velocity v.', show: ['source', 'velocity'] },
      { caption: 'It enters a uniform magnetic field B.', show: ['field', 'bvec'] },
      { caption: 'θ is the angle between v and B.', show: ['angle'] },
      { caption: 'Thumb along v, index finger along B: the middle finger shows v × B.', show: ['hand', 'vxB'] },
      { caption: 'F = q(v × B): for a negative charge the force is reversed.', show: ['force'] },
      { caption: 'The force is always perpendicular to v, so the particle circles.', show: ['particleMotion'] },
    ],
  },
  solenoid: {
    name: 'Solenoid',
    title: 'Magnetic field inside a solenoid',
    rule: 'grip',
    groups: ['source', 'current', 'field', 'bvec', 'hand'],
    angle: null,
    camera: { pos: [2.6, 4.4, 11.5], target: [-0.4, 0, 0] },
    steps: [
      { caption: 'A solenoid: N turns of wire carrying a current I.', show: ['source', 'current'] },
      { caption: 'Curl your right-hand fingers in the direction of the current.', show: ['hand'] },
      { caption: 'Your thumb points along the field inside: B = μ₀nI.', show: ['bvec'] },
      { caption: 'Field lines run along the inside and loop back outside.', show: ['field'] },
    ],
  },
  loop: {
    name: 'Current loop',
    title: 'Magnetic field of a circular current loop',
    rule: 'grip',
    groups: ['source', 'current', 'field', 'bvec', 'probe', 'hand'],
    angle: null,
    camera: { pos: [5.5, 3.2, 7.5], target: [0, 0.3, 0] },
    steps: [
      { caption: 'A circular loop of radius R carries a current I.', show: ['source', 'current'] },
      { caption: 'Curl your right-hand fingers along the current.', show: ['hand'] },
      { caption: 'Your thumb gives B at the centre: B = μ₀I / 2R.', show: ['bvec', 'probe'] },
      { caption: 'The field lines circle the wire and pass through the loop.', show: ['field'] },
    ],
  },
};

export const MODE_ORDER = ['wire', 'conductor', 'particle', 'solenoid', 'loop'];

/** Groups visible after `index` steps (cumulative). */
export function stepGroups(mode, index) {
  const out = new Set();
  MODES[mode].steps.slice(0, index + 1).forEach((s) => s.show.forEach((g) => out.add(g)));
  return out;
}
