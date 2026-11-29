import type { CategoryId, Difficulty, Question, QuestionType } from '../types';

/**
 * Built-in question bank, written from "Grade 11 Physics" (Mr. Wrya Jaleel Hatim, Zhyar High School):
 * Chapter 1, Chapter 2 sections 2-1 and 2-2 (projectile and relative motion excluded) and Chapter 3 up to page 116.
 * It follows the book's conventions: g = 9.81 m/s² (downward, negative), east/north/up positive,
 * km/h ÷ 3.6 = m/s. Calculations are kept short: one or two quick steps with friendly numbers.
 *
 * Row: [type, question, correct answer, three wrong options, explanation?]
 * True/false rows leave the wrong options empty.
 */
type Row = [QuestionType, string, string, string[]?, string?];
const r = String.raw;

const BANK: Record<CategoryId, Record<Difficulty, Row[]>> = {
  /* ───────────── Section 1-1 Displacement and Velocity ───────────── */
  motion: {
    easy: [
      ['tf', 'True or false: Distance is a vector quantity.', 'False', [], 'Distance is a scalar (magnitude only). Displacement is the vector.'],
      ['mc', 'Motion is the change in ______ of an object with respect to a reference point over time.', 'position', ['mass', 'temperature', 'shape']],
      ['mc', 'A coordinate system for specifying the precise location of objects in space is called a:', 'frame of reference', ['displacement', 'resultant', 'free-body diagram']],
      ['mc', 'What is the SI unit of velocity?', r`$\text{m/s}$`, [r`$\text{km/h}$`, r`$\text{m/s}^2$`, r`$\text{m}$`]],
      ['tf', r`True or false: The time interval $\Delta t$ is always positive.`, 'True'],
      ['mc', 'Using the book’s direction conventions, which direction is negative?', 'West (left)', ['East (right)', 'North (upward)', 'No direction is negative']],
    ],
    moderate: [
      ['calc', r`Convert $72\ \text{km/h}$ into $\text{m/s}$.`, r`$20\ \text{m/s}$`, [r`$259.2\ \text{m/s}$`, r`$2\ \text{m/s}$`, r`$36\ \text{m/s}$`], r`$72 \div 3.6 = 20\ \text{m/s}$`],
      ['calc', r`Convert $10\ \text{m/s}$ into $\text{km/h}$.`, r`$36\ \text{km/h}$`, [r`$2.8\ \text{km/h}$`, r`$360\ \text{km/h}$`, r`$13.6\ \text{km/h}$`], r`$10 \times 3.6 = 36\ \text{km/h}$`],
      ['calc', r`A ladybug moves from $x_i = 12\ \text{m}$ to $x_f = 21\ \text{m}$. What is its displacement?`, r`$+9\ \text{m}$`, [r`$-9\ \text{m}$`, r`$33\ \text{m}$`, r`$21\ \text{m}$`], r`$\Delta x = x_f - x_i = 21 - 12 = 9\ \text{m}$`],
      ['calc', r`A cyclist rides $4\ \text{m}$, then $3\ \text{m}$, then $5\ \text{m}$ straight back to the starting point. What are the distance and the displacement?`, r`Distance $12\ \text{m}$, displacement $0\ \text{m}$`, [r`Distance $0\ \text{m}$, displacement $12\ \text{m}$`, r`Distance $12\ \text{m}$, displacement $12\ \text{m}$`, r`Distance $5\ \text{m}$, displacement $0\ \text{m}$`], 'Distance adds the whole path. The cyclist ends where they started, so the displacement is zero.'],
      ['mc', 'On a position–time graph, the slope of the line gives the:', 'velocity', ['acceleration', 'distance travelled', 'time interval']],
      ['calc', r`A car drives $370\ \text{km}$ west in $5\ \text{h}$. What is its average velocity?`, r`$74\ \text{km/h}$ west`, [r`$74\ \text{km/h}$ east`, r`$1850\ \text{km/h}$ west`, r`$365\ \text{km/h}$ west`], r`$v_{avg} = \dfrac{\Delta x}{\Delta t} = \dfrac{-370}{5} = -74\ \text{km/h}$, i.e. west`],
    ],
    hard: [
      ['calc', r`An athlete swims to the far end of a $50\ \text{m}$ pool and back to the start in $42\ \text{s}$. What is the average velocity for the round trip?`, r`$0\ \text{m/s}$`, [r`$2.4\ \text{m/s}$`, r`$1.2\ \text{m/s}$`, r`$-2.4\ \text{m/s}$`], 'The total displacement is −50 + 50 = 0 m, so the average velocity is zero (the average speed would be 100/42 ≈ 2.4 m/s).'],
      ['mc', 'A position–time graph is a horizontal straight line. What is the object doing?', 'It is at rest (zero velocity)', ['Moving with constant positive velocity', 'Speeding up', 'Moving with constant negative velocity'], 'The slope is zero, so the velocity is zero.'],
      ['mc', 'How is the instantaneous velocity found from a position–time graph?', 'From the slope of the tangent line at that instant', ['From the area under the graph', 'From the position value at that instant', 'From the slope of a line from the origin'], 'The book: the slope of the tangent line equals the instantaneous velocity.'],
      ['calc', r`Sardar runs with an average velocity of $6\ \text{m/s}$ east for $100\ \text{s}$. What is his displacement?`, r`$600\ \text{m}$ east`, [r`$600\ \text{m}$ west`, r`$16.7\ \text{m}$ east`, r`$106\ \text{m}$ east`], r`$\Delta x = v_{avg} \Delta t = 6 \times 100 = 600\ \text{m}$`],
      ['mc', 'What does a car’s speedometer show?', 'Instantaneous speed, without direction', ['Average velocity', 'Instantaneous velocity with direction', 'Total displacement']],
    ],
  },

  /* ───────────── Section 1-2 Acceleration ───────────── */
  acceleration: {
    easy: [
      ['mc', 'Acceleration is the rate of change of:', 'velocity', ['displacement', 'distance', 'mass']],
      ['mc', 'What is the SI unit of acceleration?', r`$\text{m/s}^2$`, [r`$\text{m/s}$`, r`$\text{N}$`, r`$\text{m}^2\text{/s}$`]],
      ['tf', r`True or false: If an object comes to a stop, its final velocity is $v_f = 0$.`, 'True'],
      ['tf', 'True or false: An object moving with a constant velocity has zero acceleration.', 'True'],
      ['mc', 'When an object slows down, its acceleration is:', 'opposite in direction to its velocity', ['in the same direction as its velocity', 'always zero', 'perpendicular to its velocity']],
    ],
    moderate: [
      ['calc', r`A car speeds up from $5\ \text{m/s}$ to $15\ \text{m/s}$ in $5\ \text{s}$. What is its acceleration?`, r`$2\ \text{m/s}^2$`, [r`$4\ \text{m/s}^2$`, r`$3\ \text{m/s}^2$`, r`$50\ \text{m/s}^2$`], r`$a = \dfrac{v_f - v_i}{\Delta t} = \dfrac{15 - 5}{5} = 2\ \text{m/s}^2$`],
      ['calc', r`A shuttle bus moving at $9.0\ \text{m/s}$ stops with an acceleration of $-1.8\ \text{m/s}^2$. How long does it take to stop?`, r`$5\ \text{s}$`, [r`$16.2\ \text{s}$`, r`$0.2\ \text{s}$`, r`$10\ \text{s}$`], r`$\Delta t = \dfrac{v_f - v_i}{a} = \dfrac{0 - 9}{-1.8} = 5\ \text{s}$`],
      ['mc', 'An object moves west (negative velocity) and is speeding up. What is the sign of its acceleration?', 'Negative', ['Positive', 'Zero', 'It cannot be determined'], 'Speeding up: acceleration has the same direction (sign) as the velocity.'],
      ['mc', 'A ball with a negative initial velocity slows down. What is the sign of its acceleration?', 'Positive', ['Negative', 'Zero', 'It depends on its mass'], 'Slowing down: acceleration is opposite to the velocity.'],
      ['mc', r`Which equation is used when $\Delta x$ is neither given nor required?`, r`$v_f = v_i + a\Delta t$`, [r`$v_f^2 = v_i^2 + 2a\Delta x$`, r`$\Delta x = v_i\Delta t + \tfrac12 a\Delta t^2$`, r`$\Delta x = \tfrac12 (v_i + v_f)\Delta t$`]],
      ['calc', r`A car starts from rest and accelerates at $3\ \text{m/s}^2$ for $4\ \text{s}$. What is its final velocity?`, r`$12\ \text{m/s}$`, [r`$7\ \text{m/s}$`, r`$0.75\ \text{m/s}$`, r`$24\ \text{m/s}$`], r`$v_f = v_i + a\Delta t = 0 + 3 \times 4 = 12\ \text{m/s}$`],
    ],
    hard: [
      ['calc', r`A racing car slows uniformly from $40\ \text{m/s}$ to rest in $5\ \text{s}$. How far does it travel while braking?`, r`$100\ \text{m}$`, [r`$200\ \text{m}$`, r`$8\ \text{m}$`, r`$40\ \text{m}$`], r`$\Delta x = \tfrac12 (v_i + v_f)\Delta t = \tfrac12 (40 + 0)(5) = 100\ \text{m}$`],
      ['calc', r`A plane starts from rest and accelerates at $4\ \text{m/s}^2$ for $10\ \text{s}$. What is its displacement?`, r`$200\ \text{m}$`, [r`$400\ \text{m}$`, r`$40\ \text{m}$`, r`$20\ \text{m}$`], r`$\Delta x = v_i\Delta t + \tfrac12 a\Delta t^2 = 0 + \tfrac12 (4)(10)^2 = 200\ \text{m}$`],
      ['calc', r`A stroller starts from rest with an acceleration of $2\ \text{m/s}^2$. What is its speed after travelling $25\ \text{m}$?`, r`$10\ \text{m/s}$`, [r`$50\ \text{m/s}$`, r`$100\ \text{m/s}$`, r`$5\ \text{m/s}$`], r`$v_f^2 = v_i^2 + 2a\Delta x = 0 + 2(2)(25) = 100 \Rightarrow v_f = 10\ \text{m/s}$`],
      ['mc', 'Car A has a greater instantaneous velocity than car B. Does car A necessarily have a greater acceleration?', 'No — acceleration depends on how fast the velocity changes, not on its value', ['Yes, always', 'Yes, if both move in the same direction', 'No — car A must have a smaller acceleration'], 'Example: car A at a constant 100 km/h has zero acceleration, while car B at 80 km/h may be speeding up.'],
      ['mc', 'A velocity–time graph is a horizontal line above the time axis. What does it show?', 'Constant positive velocity and zero acceleration', ['The object is at rest', 'Constant positive acceleration', 'The object is slowing down']],
    ],
  },

  /* ───────────── Section 1-3 Falling Objects ───────────── */
  freefall: {
    easy: [
      ['mc', 'Free fall is the motion of a body under the action of only:', 'its weight (gravity)', ['friction', 'air resistance', 'the normal force']],
      ['mc', 'What is the free-fall acceleration near the Earth’s surface?', r`$9.81\ \text{m/s}^2$ downward`, [r`$9.81\ \text{m/s}^2$ upward`, r`$98.1\ \text{m/s}^2$ downward`, r`$1.62\ \text{m/s}^2$ downward`]],
      ['tf', 'True or false: In a vacuum, a hammer and a feather dropped together hit the ground at the same time.', 'True', [], 'Without air resistance all objects fall with the same acceleration, whatever their mass.'],
      ['tf', 'True or false: At the highest point of a ball thrown straight up, its acceleration is zero.', 'False', [], r`Its velocity is zero there, but the acceleration is still $-9.81\ \text{m/s}^2$.`],
      ['mc', 'If an object is simply dropped, its initial velocity is:', r`$0\ \text{m/s}$`, [r`$9.81\ \text{m/s}$`, r`$-9.81\ \text{m/s}$`, 'equal to its final velocity']],
    ],
    moderate: [
      ['mc', 'A ball is thrown straight up. What is its velocity at the highest point?', 'Zero', ['Its maximum value', r`$9.81\ \text{m/s}$`, 'Equal to its initial velocity']],
      ['mc', 'A ball is moving upward after being thrown. Which is true (up is positive)?', r`$v$ is positive, $g$ is negative, so the ball slows down`, [r`$v$ and $g$ are both positive, so it speeds up`, r`$v$ is negative and $g$ is positive`, r`$g$ is zero on the way up`]],
      ['calc', r`A stone is dropped from rest. What is its speed after $2\ \text{s}$? ($g = 9.81\ \text{m/s}^2$)`, r`$19.6\ \text{m/s}$`, [r`$9.81\ \text{m/s}$`, r`$4.9\ \text{m/s}$`, r`$39.2\ \text{m/s}$`], r`$v_f = v_i + g\Delta t = 0 + 9.81 \times 2 \approx 19.6\ \text{m/s}$ (downward)`],
      ['mc', r`One child drops a ball; another throws a ball downward at $10\ \text{m/s}$. What is the acceleration of each ball?`, r`Both $-9.81\ \text{m/s}^2$`, ['The thrown ball has the larger acceleration', 'The dropped ball has the larger acceleration', r`The thrown ball: $10\ \text{m/s}^2$; the dropped ball: $9.81\ \text{m/s}^2$`]],
      ['mc', r`A tennis ball is thrown straight up at $+8.0\ \text{m/s}$. Ignoring air, what is its velocity when it returns to the starting point?`, r`$-8.0\ \text{m/s}$`, [r`$0\ \text{m/s}$`, r`$+8.0\ \text{m/s}$`, r`$-16\ \text{m/s}$`], 'Same speed, opposite direction (now moving down).'],
    ],
    hard: [
      ['calc', r`A pebble is dropped into a well and hits the water $2\ \text{s}$ later. How deep is the water surface? ($g = 9.81\ \text{m/s}^2$)`, r`$19.6\ \text{m}$`, [r`$39.2\ \text{m}$`, r`$9.81\ \text{m}$`, r`$4.9\ \text{m}$`], r`$\Delta y = \tfrac12 g\Delta t^2 = \tfrac12 (9.81)(2)^2 \approx 19.6\ \text{m}$`],
      ['calc', r`A ball is thrown straight up at $19.62\ \text{m/s}$. How long does it take to reach the highest point? ($g = 9.81\ \text{m/s}^2$)`, r`$2\ \text{s}$`, [r`$1\ \text{s}$`, r`$4\ \text{s}$`, r`$0.5\ \text{s}$`], r`At the top $v_f = 0$: $\Delta t = \dfrac{0 - 19.62}{-9.81} = 2\ \text{s}$`],
      ['mc', 'Without air resistance, a 5 kg ball and a 1 kg ball are dropped together from the same height. Which lands first?', 'They land at the same time', ['The 5 kg ball', 'The 1 kg ball', 'It depends on the height']],
      ['mc', r`A gymnast leaves the bar once with $+4.0\ \text{m/s}$ and once with $-3.0\ \text{m/s}$ from the same height. What is his acceleration in each case?`, r`$-9.81\ \text{m/s}^2$ in both cases`, [r`Larger for $+4.0\ \text{m/s}$`, r`Larger for $-3.0\ \text{m/s}$`, 'Zero at the start of each dismount']],
      ['mc', 'What shape is the position–time graph of a basketball thrown straight up?', 'A curve that rises, peaks, then falls', ['A straight line going up', 'A horizontal straight line', 'A straight line going down'], 'The velocity is not constant (the acceleration is), so the graph curves.'],
    ],
  },

  /* ───────────── Section 2-1 Introduction to Vectors ───────────── */
  vectors: {
    easy: [
      ['mc', 'Which of these is a vector quantity?', 'Force', ['Mass', 'Time', 'Temperature']],
      ['mc', 'Which of these is a scalar quantity?', 'Work', ['Displacement', 'Acceleration', 'Momentum']],
      ['tf', 'True or false: A scalar quantity has both magnitude and direction.', 'False', [], 'A scalar has magnitude only; a vector has magnitude and direction.'],
      ['mc', 'In a diagram, the length of a vector arrow is proportional to the vector’s:', 'magnitude', ['direction', 'unit', 'time']],
      ['mc', 'A vector that represents the sum of two or more vectors is called the:', 'resultant', ['component', 'scalar', 'normal']],
    ],
    moderate: [
      ['mc', 'Which of these additions is NOT allowed?', r`$5\ \text{m/s} + 4\ \text{m}$`, [r`$3\ \text{m east} + 5\ \text{m east}$`, r`$+7\ \text{cm} + (-5\ \text{cm})$`, r`$10\ \text{N} + 4\ \text{N}$ along the same line`], 'Only vectors of the same type and units can be added.'],
      ['calc', r`Find $+7\ \text{cm} + (-5\ \text{cm})$.`, r`$+2\ \text{cm}$`, [r`$+12\ \text{cm}$`, r`$-2\ \text{cm}$`, r`$-12\ \text{cm}$`]],
      ['mc', 'In the tip-to-tail method, the resultant is drawn from:', 'the tail of the first vector to the tip of the last vector', ['the tip of the first vector to the tail of the second vector', 'the tail of the second vector to the tip of the first vector', 'the origin to the middle of the last vector']],
      ['mc', 'For a plane’s flight, which of these is a vector?', 'The displacement of the flight', ['The duration of the flight', 'The number of passengers', 'The amount of fuel needed']],
      ['mc', 'Which pair are BOTH vector quantities?', 'Velocity and force', ['Speed and distance', 'Mass and velocity', 'Time and displacement']],
    ],
    hard: [
      ['mc', 'A water particle in a fountain travels through an 85 m system and returns to the same point. What is its displacement for one cycle?', r`$0\ \text{m}$`, [r`$85\ \text{m}$`, r`$170\ \text{m}$`, r`$42.5\ \text{m}$`], 'It ends where it started, so the displacement is zero (the distance is 85 m).'],
      ['mc', r`Why can’t $10\ \text{m} + 10\ \text{cm}$ be added directly?`, 'The units are different; they must be in the same unit first', ['Displacement vectors can never be added', 'Centimetres are a scalar unit', 'The answer would be negative']],
      ['calc', r`Add the displacements: $3\ \text{m}$ east, $5\ \text{m}$ east and $2\ \text{m}$ west.`, r`$6\ \text{m}$ east`, [r`$10\ \text{m}$ east`, r`$6\ \text{m}$ west`, r`$4\ \text{m}$ east`], r`$3 + 5 + (-2) = 6\ \text{m}$ east`],
      ['mc', 'How is a vector such as velocity written to show it is a vector?', r`In bold ($\mathbf{v}$) or with an arrow on top ($\vec{v}$)`, ['In italics only', 'With a capital letter', 'Inside brackets']],
    ],
  },

  /* ───────────── Section 2-2 Vector Operations ───────────── */
  vectorops: {
    easy: [
      ['mc', 'Two vectors point in the same direction. The magnitude of the resultant is found by:', 'adding their magnitudes', ['subtracting their magnitudes', 'multiplying their magnitudes', 'using the Pythagorean theorem']],
      ['mc', 'Two vectors point in opposite directions. The resultant points in the direction of:', 'the larger vector', ['the smaller vector', 'neither (it is perpendicular)', 'east, always']],
      ['mc', 'The magnitude of the resultant of two perpendicular vectors is found using:', 'the Pythagorean theorem', ['simple addition', 'simple subtraction', 'multiplication']],
      ['tf', 'True or false: The components of a vector are its projections along the axes of a coordinate system.', 'True'],
      ['mc', 'In the direction "35° south of east", the angle is measured from:', 'east', ['south', 'north', 'west'], 'The angle is always with the second word.'],
    ],
    moderate: [
      ['calc', r`A student walks $3\ \text{m}$ east and then $4\ \text{m}$ north. What is the magnitude of the displacement?`, r`$5\ \text{m}$`, [r`$7\ \text{m}$`, r`$1\ \text{m}$`, r`$12\ \text{m}$`], r`$d = \sqrt{3^2 + 4^2} = 5\ \text{m}$`],
      ['calc', r`Two perpendicular displacements of $6\ \text{m}$ and $8\ \text{m}$. What is the resultant magnitude?`, r`$10\ \text{m}$`, [r`$14\ \text{m}$`, r`$2\ \text{m}$`, r`$48\ \text{m}$`], r`$\sqrt{6^2 + 8^2} = 10\ \text{m}$`],
      ['calc', r`A truck travels $8\ \text{km}$ east, $3\ \text{km}$ west, then $12\ \text{km}$ east. What is its total displacement?`, r`$17\ \text{km}$ east`, [r`$23\ \text{km}$ east`, r`$17\ \text{km}$ west`, r`$7\ \text{km}$ east`], r`$8 - 3 + 12 = 17\ \text{km}$ east`],
      ['calc', r`The same truck travels $8\ \text{km}$ east, $3\ \text{km}$ west, then $12\ \text{km}$ east. What distance has it travelled?`, r`$23\ \text{km}$`, [r`$17\ \text{km}$`, r`$7\ \text{km}$`, r`$20\ \text{km}$`], 'Distance adds every part of the path: 8 + 3 + 12 = 23 km.'],
      ['mc', r`A vector $v$ makes angle $\theta$ with the x-axis. Its x-component is:`, r`$v\cos\theta$`, [r`$v\sin\theta$`, r`$v\tan\theta$`, r`$v / \cos\theta$`], 'Use cosine for the axis the angle is attached to.'],
      ['mc', r`A cat climbs $5\ \text{m}$ straight up a tree. What are the components of its displacement?`, r`$\Delta x = 0\ \text{m}$, $\Delta y = 5\ \text{m}$`, [r`$\Delta x = 5\ \text{m}$, $\Delta y = 0\ \text{m}$`, r`$\Delta x = 2.5\ \text{m}$, $\Delta y = 2.5\ \text{m}$`, r`$\Delta x = 5\ \text{m}$, $\Delta y = 5\ \text{m}$`]],
    ],
    hard: [
      ['calc', r`A force of $10\ \text{N}$ acts at $30^\circ$ above the horizontal. What is its vertical component? ($\sin 30^\circ = 0.5$)`, r`$5\ \text{N}$`, [r`$8.7\ \text{N}$`, r`$10\ \text{N}$`, r`$20\ \text{N}$`], r`$F_y = F\sin\theta = 10 \times 0.5 = 5\ \text{N}$`],
      ['calc', r`A fish swims at $3\ \text{m/s}$ straight across a river that flows at $4\ \text{m/s}$. What is the fish’s resultant speed?`, r`$5\ \text{m/s}$`, [r`$7\ \text{m/s}$`, r`$1\ \text{m/s}$`, r`$12\ \text{m/s}$`], r`The velocities are perpendicular: $\sqrt{3^2 + 4^2} = 5\ \text{m/s}$`],
      ['mc', 'Why do we resolve vectors that are not perpendicular into components before adding them?', 'Because the Pythagorean theorem and tan θ only work for perpendicular vectors', ['Because components are scalars', 'Because vectors can only point east or north', 'To make the vectors longer']],
      ['mc', r`A car is displaced $10\ \text{km}$ at $45^\circ$ north of east. How do its east and north components compare?`, r`They are equal (about $7.1\ \text{km}$ each)`, ['The north component is larger', 'The east component is larger', r`Both are $10\ \text{km}$`], r`$\cos 45^\circ = \sin 45^\circ$, so both components are $10 \times 0.707 \approx 7.1\ \text{km}$.`],
      ['mc', 'The direction of the resultant of two perpendicular vectors is found with:', r`$\theta = \tan^{-1}\left(\dfrac{\text{opposite}}{\text{adjacent}}\right)$`, [r`$\theta = \sin^{-1}\left(\dfrac{\text{adjacent}}{\text{opposite}}\right)$`, r`$\theta = \text{opposite} \times \text{adjacent}$`, r`$\theta = \cos^{-1}(\text{opposite})$`]],
    ],
  },

  /* ───────────── Section 3-1 Changes in Motion ───────────── */
  force: {
    easy: [
      ['mc', 'What is the SI unit of force?', 'newton (N)', ['kilogram (kg)', 'joule (J)', r`$\text{m/s}^2$`]],
      ['mc', 'One newton is equal to:', r`$1\ \text{kg}\cdot\text{m/s}^2$`, [r`$1\ \text{kg}\cdot\text{m/s}$`, r`$1\ \text{kg/(m}\cdot\text{s}^2)$`, r`$1\ \text{g}\cdot\text{cm/s}^2$`]],
      ['tf', 'True or false: Force is a scalar quantity.', 'False', [], 'Force has magnitude and direction, so it is a vector.'],
      ['mc', 'Which of these is a field force?', 'Magnetic force', ['Friction', 'Tension', 'Normal force']],
      ['mc', 'Which of these is a contact force?', 'Friction', ['Gravitational force', 'Electric force', 'Magnetic force']],
    ],
    moderate: [
      ['mc', 'A diagram of an object with arrows for all the forces acting on it is called a:', 'force (free-body) diagram', ['position–time graph', 'vector component', 'frame of reference']],
      ['mc', r`In a force diagram, the normal force $F_N$ points:`, 'perpendicular to the surface', ['parallel to the surface', 'always downward', 'in the direction of motion']],
      ['mc', 'Pressing a ball against a wall shows that a force can:', 'change an object’s shape', ['start an object moving', 'change an object’s direction', 'stop a moving object']],
      ['mc', 'The effect of a force depends on its:', 'magnitude and direction', ['magnitude only', 'direction only', 'colour and shape']],
      ['mc', 'Which is an example of a force changing the direction of motion?', 'A bat hitting a baseball', ['Brakes stopping a car', 'Pushing a stationary car forward', 'Squeezing a sponge']],
    ],
    hard: [
      ['mc', 'While a football is being kicked (ignore air resistance), which forces act on it?', 'Gravity and the force from the kicker', ['Only the force from the kicker', 'Only gravity', 'Gravity, friction and tension']],
      ['mc', 'Why is gravity called a field force?', 'It acts between objects without physical contact', ['It only acts on a playing field', 'It needs contact between surfaces', 'It is always weaker than contact forces']],
      ['mc', r`In a force diagram, the kinetic friction $F_k$ points:`, 'opposite to the motion, parallel to the surface', ['in the direction of motion', 'perpendicular to the surface', 'straight down']],
      ['mc', 'Which list contains ONLY contact forces?', 'Tension, friction, normal force', ['Tension, gravity, friction', 'Magnetic force, normal force, thrust', 'Electric force, gravity, magnetic force']],
    ],
  },

  /* ───────────── Section 3-2 Newton's First Law ───────────── */
  firstlaw: {
    easy: [
      ['mc', 'Newton’s first law is often called the law of:', 'inertia', ['acceleration', 'action and reaction', 'gravity']],
      ['mc', 'Inertia is:', 'the tendency of an object to maintain its state of motion', ['the force that stops moving objects', 'the rate of change of velocity', 'the weight of an object']],
      ['mc', 'Inertia is measured by an object’s:', 'mass', ['weight', 'speed', 'volume'], 'More mass means more inertia.'],
      ['tf', 'True or false: An object at rest can still have forces acting on it.', 'True', [], 'The forces are balanced, so the net force is zero.'],
      ['mc', 'Equilibrium is the state in which:', 'there is no change in the body’s motion (net force is zero)', ['the object must be at rest', 'only one force acts', 'the object is speeding up']],
    ],
    moderate: [
      ['calc', r`A force of $15\ \text{N}$ east and a force of $10\ \text{N}$ west act on a box. What is the net force?`, r`$5\ \text{N}$ east`, [r`$25\ \text{N}$ east`, r`$5\ \text{N}$ west`, r`$150\ \text{N}$ east`], r`$15 - 10 = 5\ \text{N}$, in the direction of the larger force`],
      ['calc', r`Two forces of $10\ \text{N}$ east act on a cart. What is the net force?`, r`$20\ \text{N}$ east`, [r`$0\ \text{N}$`, r`$10\ \text{N}$ east`, r`$100\ \text{N}$ east`]],
      ['calc', r`Forces of $6\ \text{N}$ north and $8\ \text{N}$ east act on an object. What is the magnitude of the net force?`, r`$10\ \text{N}$`, [r`$14\ \text{N}$`, r`$2\ \text{N}$`, r`$48\ \text{N}$`], r`Perpendicular forces: $\sqrt{6^2 + 8^2} = 10\ \text{N}$`],
      ['mc', r`A car travels west at a constant velocity of $20\ \text{m/s}$. What is the net force on it?`, r`$0\ \text{N}$`, [r`$20\ \text{N}$ west`, r`$20\ \text{N}$ east`, 'It cannot be zero while moving'], 'Constant velocity means zero acceleration, so the net force is zero.'],
      ['mc', 'A tennis ball and a basketball are hit with the same force. Which accelerates more?', 'The tennis ball, because it has less mass (less inertia)', ['The basketball, because it has more mass', 'Both accelerate equally', 'Neither accelerates']],
      ['mc', 'Can an object be in equilibrium if only ONE force acts on it?', 'No — the net force would not be zero', ['Yes, if the force is small', 'Yes, if the object is moving', 'Yes, if the force points down']],
    ],
    hard: [
      ['mc', r`A car accelerates downhill under a net force of $3674\ \text{N}$. What force must the brakes add for the car to move at constant velocity?`, r`$3674\ \text{N}$ uphill`, [r`$3674\ \text{N}$ downhill`, r`$7348\ \text{N}$ uphill`, r`$0\ \text{N}$`], 'The net force must become zero, so the brakes must cancel it exactly.'],
      ['mc', 'If the net force on a moving object becomes zero, the object will:', 'keep moving with constant velocity', ['stop immediately', 'slow down gradually and stop', 'speed up']],
      ['mc', 'A book rests on a table. Which statement is true?', 'The forces on it are balanced, so the net force is zero', ['No forces act on the book', 'Only gravity acts on the book', 'The normal force is greater than the weight']],
      ['mc', 'When a bus suddenly stops, passengers lurch forward. Why?', 'Inertia: their bodies tend to keep moving forward', ['A forward force pushes them', 'Gravity suddenly increases', 'The bus pulls them forward']],
      ['calc', r`Forces of $30\ \text{N}$ north and $40\ \text{N}$ east act on a sailboat. What is the magnitude of the net force?`, r`$50\ \text{N}$`, [r`$70\ \text{N}$`, r`$10\ \text{N}$`, r`$1200\ \text{N}$`], r`$\sqrt{30^2 + 40^2} = 50\ \text{N}$`],
    ],
  },

  /* ───────────── Section 3-3 Newton's Second and Third Laws ───────────── */
  laws: {
    easy: [
      ['mc', 'Newton’s second law is written as:', r`$\sum F = ma$`, [r`$F = \dfrac{m}{a}$`, r`$F = mv$`, r`$F = \dfrac{a}{m}$`]],
      ['tf', 'True or false: The acceleration of an object is always in the direction of the net force.', 'True'],
      ['mc', 'At a constant net force, the acceleration of an object is ______ its mass.', 'inversely proportional to', ['directly proportional to', 'equal to', 'not related to']],
      ['mc', 'According to Newton’s third law, action and reaction forces are:', 'equal in magnitude and opposite in direction', ['equal in magnitude and in the same direction', 'unequal and opposite', 'always zero']],
      ['tf', 'True or false: Action and reaction forces act on the same object.', 'False', [], 'They act on two different objects, so they do not cancel.'],
    ],
    moderate: [
      ['calc', r`A $6\ \text{kg}$ object accelerates at $2\ \text{m/s}^2$. What is the net force on it?`, r`$12\ \text{N}$`, [r`$3\ \text{N}$`, r`$8\ \text{N}$`, r`$4\ \text{N}$`], r`$F = ma = 6 \times 2 = 12\ \text{N}$`],
      ['calc', r`A net force of $12\ \text{N}$ acts on a $4\ \text{kg}$ object. What is its acceleration?`, r`$3\ \text{m/s}^2$`, [r`$48\ \text{m/s}^2$`, r`$0.33\ \text{m/s}^2$`, r`$8\ \text{m/s}^2$`], r`$a = \dfrac{F}{m} = \dfrac{12}{4} = 3\ \text{m/s}^2$`],
      ['calc', r`A ball kicked with a net force of $13\ \text{N}$ accelerates at $6.5\ \text{m/s}^2$. What is its mass?`, r`$2\ \text{kg}$`, [r`$84.5\ \text{kg}$`, r`$0.5\ \text{kg}$`, r`$19.5\ \text{kg}$`], r`$m = \dfrac{F}{a} = \dfrac{13}{6.5} = 2\ \text{kg}$`],
      ['calc', r`The net force on a $3.5\ \text{kg}$ model airplane is $7\ \text{N}$ forward. What is its acceleration?`, r`$2\ \text{m/s}^2$ forward`, [r`$24.5\ \text{m/s}^2$ forward`, r`$0.5\ \text{m/s}^2$ forward`, r`$10.5\ \text{m/s}^2$ forward`]],
      ['mc', r`A man pushes on a wall with a force of $200\ \text{N}$. What force does the wall exert on the man?`, r`$200\ \text{N}$, in the opposite direction`, [r`$0\ \text{N}$`, r`$400\ \text{N}$, in the opposite direction`, r`Less than $200\ \text{N}$`]],
      ['mc', 'A hammer hits a nail downward. What is the reaction force?', 'The nail pushes up on the hammer', ['The wood pushes down on the nail', 'Gravity pulls the hammer down', 'The hand pushes the hammer down']],
    ],
    hard: [
      ['mc', 'A small car collides head-on with a heavy truck. Which statement is correct?', 'Both feel the same force, but the car has the greater acceleration', ['The truck feels the greater force', 'The car feels the greater force', 'Both have the same acceleration'], 'Third law: equal forces. Second law: smaller mass → larger acceleration.'],
      ['mc', 'A boy pulls a wagon; the wagon pulls back on him with an equal force. Why can the wagon still accelerate?', 'The two forces act on different objects, so they do not cancel', ['The boy’s force is actually larger', 'The wagon has no mass', 'Friction disappears when pulling']],
      ['calc', r`Forces of $300\ \text{N}$ north and $400\ \text{N}$ east act on a $250\ \text{kg}$ boat. What is the magnitude of its acceleration?`, r`$2\ \text{m/s}^2$`, [r`$2.8\ \text{m/s}^2$`, r`$0.4\ \text{m/s}^2$`, r`$1.2\ \text{m/s}^2$`], r`$F_{net} = \sqrt{300^2 + 400^2} = 500\ \text{N}$, $a = \dfrac{500}{250} = 2\ \text{m/s}^2$`],
      ['mc', 'If the net force on an object doubles while its mass stays the same, its acceleration:', 'doubles', ['halves', 'stays the same', 'becomes four times larger']],
      ['mc', 'When a person takes a step, what are the action and reaction forces?', 'The foot pushes the ground backward; the ground pushes the foot forward', ['The foot pushes the ground down; gravity pulls the person down', 'The person pushes forward; air pushes back', 'There is no reaction force when walking']],
    ],
  },

  /* ───────────── Section 3-4 Everyday Forces (to page 116) ───────────── */
  everyday: {
    easy: [
      ['mc', 'Weight is:', 'the force of gravity acting on an object', ['the amount of matter in an object', 'the force from a surface', 'the tendency to keep moving']],
      ['mc', 'Weight is measured in:', 'newtons (N)', ['kilograms (kg)', 'metres (m)', 'joules (J)']],
      ['tf', 'True or false: Mass changes with location, but weight does not.', 'False', [], 'It is the other way round: weight changes with location; mass does not.'],
      ['mc', 'The normal force acts:', 'perpendicular to the surface of contact', ['parallel to the surface', 'always straight upward', 'in the direction of motion']],
      ['mc', 'The force of friction is always directed:', 'opposite to the motion, parallel to the surface', ['in the direction of motion', 'perpendicular to the surface', 'straight upward']],
      ['mc', 'What is the main cause of friction?', 'Tiny bumps and roughness on the surfaces in contact', ['Air pressure on the object', 'The object’s speed', 'Magnetism between surfaces']],
    ],
    moderate: [
      ['calc', r`What is the weight of a $10\ \text{kg}$ object on Earth? ($g = 9.81\ \text{m/s}^2$)`, r`$98.1\ \text{N}$`, [r`$10\ \text{N}$`, r`$0.98\ \text{N}$`, r`$981\ \text{N}$`], r`$F_g = mg = 10 \times 9.81 = 98.1\ \text{N}$`],
      ['mc', 'Compared with Earth, an object’s weight on the Moon is:', 'about one-sixth as much', ['the same', 'six times as much', 'zero']],
      ['mc', 'Where is an object’s weight greater?', 'At the poles', ['At the equator', 'It is the same everywhere on Earth', 'On the Moon']],
      ['mc', r`Which is usually greater: the coefficient of static friction $\mu_s$ or of kinetic friction $\mu_k$?`, r`$\mu_s$`, [r`$\mu_k$`, 'They are always equal', 'It depends only on the mass']],
      ['mc', 'You push a heavy box but it does not move. What does the friction force do?', 'Static friction is equal and opposite to your push', ['Kinetic friction is larger than your push', 'There is no friction because the box is still', 'Friction pushes in the same direction as you']],
      ['calc', r`The normal force on a sliding box is $100\ \text{N}$ and $\mu_k = 0.2$. What is the kinetic friction?`, r`$20\ \text{N}$`, [r`$500\ \text{N}$`, r`$0.002\ \text{N}$`, r`$100.2\ \text{N}$`], r`$F_k = \mu_k F_N = 0.2 \times 100 = 20\ \text{N}$`],
      ['mc', 'The force needed to keep an object moving horizontally at constant speed equals:', r`the kinetic friction $F_k$`, [r`the maximum static friction $F_{s,max}$`, 'the object’s weight', 'zero']],
    ],
    hard: [
      ['calc', r`A crate needs a $75\ \text{N}$ horizontal force to start moving. The normal force is $250\ \text{N}$. What is $\mu_s$?`, r`$0.3$`, [r`$3.3$`, r`$0.75$`, r`$175$`], r`$\mu_s = \dfrac{F_{s,max}}{F_N} = \dfrac{75}{250} = 0.3$`],
      ['mc', 'If the normal force on a box doubles (same surfaces), the maximum static friction:', 'doubles', ['halves', 'stays the same', 'becomes zero'], r`$F_{s,max} = \mu_s F_N$, so friction is directly proportional to the normal force.`],
      ['mc', 'A television rests on a table. How does the normal force compare with its weight?', 'Equal in magnitude, opposite in direction', ['Greater than the weight', 'Smaller than the weight', 'In the same direction as the weight']],
      ['mc', 'Why is it harder to start pushing a heavy box than to keep it moving?', 'The maximum static friction is greater than the kinetic friction', ['The box gets lighter once it moves', 'Kinetic friction is greater than static friction', 'The normal force disappears when moving']],
      ['calc', r`A $2\ \text{kg}$ box rests on a horizontal floor. What is the normal force on it? ($g = 9.81\ \text{m/s}^2$)`, r`$19.6\ \text{N}$`, [r`$2\ \text{N}$`, r`$9.81\ \text{N}$`, r`$0.2\ \text{N}$`], r`On a horizontal floor $F_N = F_g = mg = 2 \times 9.81 \approx 19.6\ \text{N}$`],
    ],
  },
};

/**
 * Extra challenging questions (all "hard"): reasoning, common misconceptions, graph reading and short
 * two-step problems with clean numbers — demanding, but still quick to answer within the timer.
 */
const HARD_EXTRA: Record<CategoryId, Row[]> = {
  motion: [
    ['calc', r`A runner completes one $400\ \text{m}$ lap of a track in $80\ \text{s}$ and finishes where she started. What are her average speed and average velocity?`, r`Speed $5\ \text{m/s}$, velocity $0\ \text{m/s}$`, [r`Speed $0\ \text{m/s}$, velocity $5\ \text{m/s}$`, r`Speed $5\ \text{m/s}$, velocity $5\ \text{m/s}$`, r`Speed $0\ \text{m/s}$, velocity $0\ \text{m/s}$`], 'Average speed uses the distance (400 m); average velocity uses the displacement, which is zero.'],
    ['calc', r`A car drives $60\ \text{km}$ east in $1\ \text{h}$, then $60\ \text{km}$ west in $1\ \text{h}$. What is its average velocity for the whole trip?`, r`$0\ \text{km/h}$`, [r`$60\ \text{km/h}$ east`, r`$30\ \text{km/h}$ east`, r`$120\ \text{km/h}$`], 'The car ends where it started: zero displacement, so zero average velocity.'],
    ['mc', 'Two straight lines on a position–time graph both rise; line A is steeper than line B. What can you conclude?', 'A has a greater velocity than B', ['A has a greater acceleration than B', 'B is moving faster than A', 'Both objects are at rest']],
    ['mc', 'A position–time graph is a straight line sloping downward. What is the object’s velocity?', 'Constant and negative', ['Decreasing towards zero', 'Constant and positive', 'Increasing (it is accelerating)'], 'A straight line has a constant slope; downward means negative.'],
    ['calc', r`A bus travels $120\ \text{km}$ in $2\ \text{h}$, stops for $1\ \text{h}$, then travels $60\ \text{km}$ in $1\ \text{h}$. What is its average speed for the whole trip, including the stop?`, r`$45\ \text{km/h}$`, [r`$60\ \text{km/h}$`, r`$30\ \text{km/h}$`, r`$40\ \text{km/h}$`], r`Total distance $180\ \text{km}$ over a total time of $4\ \text{h}$: $180 \div 4 = 45\ \text{km/h}$ (the stop counts as time).`],
    ['mc', 'Can the magnitude of an object’s displacement ever be greater than the distance it travelled?', 'No — it is at most equal to the distance', ['Yes, when it moves backwards', 'Yes, always', 'Only for vertical motion'], 'They are equal only for straight-line motion in one direction.'],
  ],
  acceleration: [
    ['mc', 'A car moving east is slowing down. In which direction is its acceleration?', 'West', ['East', 'There is no acceleration', 'Downward'], 'Slowing down: acceleration is opposite to the velocity.'],
    ['calc', r`On a velocity–time graph, a straight line falls from $+20\ \text{m/s}$ to $0$ in $4\ \text{s}$. What is the acceleration?`, r`$-5\ \text{m/s}^2$`, [r`$+5\ \text{m/s}^2$`, r`$-80\ \text{m/s}^2$`, r`$-0.2\ \text{m/s}^2$`], r`$a = \dfrac{0 - 20}{4} = -5\ \text{m/s}^2$`],
    ['calc', r`For the same graph (from $20\ \text{m/s}$ to rest in $4\ \text{s}$), how far does the object travel?`, r`$40\ \text{m}$`, [r`$80\ \text{m}$`, r`$20\ \text{m}$`, r`$5\ \text{m}$`], r`Area under the graph: $\tfrac12 \times 4 \times 20 = 40\ \text{m}$`],
    ['calc', r`A car moves at a constant $25\ \text{m/s}$ for $4\ \text{s}$. What are its acceleration and displacement?`, r`$0\ \text{m/s}^2$ and $100\ \text{m}$`, [r`$6.25\ \text{m/s}^2$ and $100\ \text{m}$`, r`$0\ \text{m/s}^2$ and $29\ \text{m}$`, r`$25\ \text{m/s}^2$ and $100\ \text{m}$`]],
    ['mc', 'An object starts from rest with constant acceleration. If the time doubles, its displacement:', 'becomes four times as large', ['doubles', 'halves', 'stays the same'], r`$\Delta x = \tfrac12 a\Delta t^2$, so doubling $\Delta t$ multiplies $\Delta x$ by 4.`],
    ['mc', 'An object has a negative velocity and a positive acceleration. What is happening to it?', 'It is slowing down', ['It is speeding up', 'It is at rest', 'It moves at constant velocity'], 'Velocity and acceleration in opposite directions → slowing down.'],
  ],
  freefall: [
    ['calc', r`A ball is thrown straight up at $9.81\ \text{m/s}$. What is its velocity $2\ \text{s}$ later?`, r`$-9.81\ \text{m/s}$ (moving down)`, [r`$0\ \text{m/s}$`, r`$+9.81\ \text{m/s}$`, r`$-19.62\ \text{m/s}$`], r`$v_f = v_i + g\Delta t = 9.81 - 9.81 \times 2 = -9.81\ \text{m/s}$`],
    ['mc', 'A ball thrown straight up returns to the thrower’s hand after 4 s. How long did it take to reach the top?', '2 s', ['4 s', '1 s', '8 s'], 'Without air resistance, the trip up and the trip down take equal times.'],
    ['mc', 'During the whole flight of a ball thrown straight up, which quantity stays constant?', 'Its acceleration', ['Its velocity', 'Its speed', 'Its height']],
    ['calc', r`On the Moon, $g \approx 1.6\ \text{m/s}^2$. An object is dropped from rest. What is its speed after $5\ \text{s}$?`, r`$8\ \text{m/s}$`, [r`$49\ \text{m/s}$`, r`$3.1\ \text{m/s}$`, r`$0.32\ \text{m/s}$`], r`$v_f = g\Delta t = 1.6 \times 5 = 8\ \text{m/s}$`],
    ['mc', 'Why does a feather fall more slowly than a hammer on Earth, but not on the Moon?', 'Air resistance slows the feather on Earth; the Moon has no air', ['Gravity pulls less on light objects', 'The Moon has no gravity', 'Heavier objects always have a larger acceleration']],
    ['mc', 'From the top of a cliff, one ball is thrown straight up at 20 m/s and another straight down at 20 m/s. Ignoring air, how do their speeds compare when they hit the ground?', 'They are equal', ['The ball thrown down is faster', 'The ball thrown up is faster', 'It depends on their masses'], r`Both have the same initial speed, $g$ and $\Delta y$: $v_f^2 = v_i^2 + 2g\Delta y$ gives the same answer.`],
  ],
  vectors: [
    ['mc', r`Two displacements of $5\ \text{m}$ and $3\ \text{m}$ are added. Which resultant is IMPOSSIBLE?`, r`$9\ \text{m}$`, [r`$2\ \text{m}$`, r`$5\ \text{m}$`, r`$8\ \text{m}$`], 'The resultant must lie between 5 − 3 = 2 m and 5 + 3 = 8 m.'],
    ['mc', r`Which range contains every possible resultant of a $6\ \text{N}$ and an $8\ \text{N}$ force?`, r`From $2\ \text{N}$ to $14\ \text{N}$`, [r`From $0\ \text{N}$ to $14\ \text{N}$`, r`From $6\ \text{N}$ to $8\ \text{N}$`, r`From $10\ \text{N}$ to $14\ \text{N}$`]],
    ['mc', 'Can two vectors add up to a resultant of zero?', 'Yes, if they have equal magnitudes and opposite directions', ['Never', 'Yes, if they are perpendicular', 'Only if both are zero']],
    ['calc', r`A student walks $4\ \text{m}$ north, $3\ \text{m}$ east, then $4\ \text{m}$ south. What is the displacement?`, r`$3\ \text{m}$ east`, [r`$11\ \text{m}$`, r`$5\ \text{m}$ north-east`, r`$0\ \text{m}$`], 'The north and south parts cancel, leaving 3 m east.'],
    ['mc', 'When vectors are added tip-to-tail, what happens if you change the order in which you add them?', 'The resultant stays the same', ['The resultant’s magnitude changes', 'The resultant’s direction changes', 'The method only works in one order']],
  ],
  vectorops: [
    ['calc', r`A plane flies $120\ \text{km}$ north and then $50\ \text{km}$ east. What is the magnitude of its displacement?`, r`$130\ \text{km}$`, [r`$170\ \text{km}$`, r`$70\ \text{km}$`, r`$110\ \text{km}$`], r`$\sqrt{120^2 + 50^2} = \sqrt{16900} = 130\ \text{km}$`],
    ['calc', r`A hiker walks $7\ \text{km}$ east, $3\ \text{km}$ west, then $3\ \text{km}$ north. What is the magnitude of the displacement?`, r`$5\ \text{km}$`, [r`$13\ \text{km}$`, r`$7\ \text{km}$`, r`$4\ \text{km}$`], r`Net: $4\ \text{km}$ east and $3\ \text{km}$ north, so $\sqrt{4^2 + 3^2} = 5\ \text{km}$`],
    ['calc', r`A force of $20\ \text{N}$ acts at $60^\circ$ above the horizontal. What is its horizontal component? ($\cos 60^\circ = 0.5$)`, r`$10\ \text{N}$`, [r`$17.3\ \text{N}$`, r`$20\ \text{N}$`, r`$40\ \text{N}$`], r`$F_x = F\cos\theta = 20 \times 0.5 = 10\ \text{N}$`],
    ['mc', r`A vector has components $6\ \text{m}$ east and $6\ \text{m}$ north. What is its direction?`, r`$45^\circ$ north of east`, [r`$60^\circ$ north of east`, r`$30^\circ$ north of east`, 'Due north'], r`$\theta = \tan^{-1}(6/6) = \tan^{-1}(1) = 45^\circ$`],
    ['mc', 'A vector’s x-component is zero. Which way does the vector point?', 'Along the y-axis', ['Along the x-axis', 'At 45° to both axes', 'It must be a zero vector']],
    ['calc', r`Find the resultant of $5\ \text{N}$ east, $5\ \text{N}$ north and $5\ \text{N}$ west.`, r`$5\ \text{N}$ north`, [r`$15\ \text{N}$ north`, r`$0\ \text{N}$`, r`$7.1\ \text{N}$ north-east`], 'East and west cancel, leaving 5 N north.'],
  ],
  force: [
    ['mc', 'Which of these is NOT a force?', 'Mass', ['Weight', 'Friction', 'Tension'], 'Mass is an amount of matter (kg), not a push or pull.'],
    ['mc', 'Which pair are BOTH field forces?', 'Gravitational force and electric force', ['Friction and magnetic force', 'Tension and gravitational force', 'Normal force and electric force']],
    ['mc', 'A ball rolling on grass slows down and stops. What stopped it?', 'The friction force from the grass', ['Its inertia', 'Gravity pulling it backward', 'The normal force'], 'Inertia is not a force — it would keep the ball moving.'],
    ['mc', 'How many forces appear in the free-body diagram of a book resting on a table?', 'Two: weight and the normal force', ['One: weight', 'Three: weight, normal force and friction', 'None, because it is not moving']],
    ['mc', 'A box is pushed across a rough floor at constant speed. Which forces act on it?', 'Weight, normal force, the push and friction', ['Only the push and friction', 'Only weight and the push', 'Weight, normal force and the push']],
    ['mc', 'A force acting on an object can NOT directly change the object’s:', 'mass', ['speed', 'direction of motion', 'shape']],
  ],
  firstlaw: [
    ['mc', 'A spacecraft far from any planet moves at 1000 m/s with its engines off. What happens next?', 'It keeps moving at 1000 m/s in a straight line', ['It slowly comes to a stop', 'It speeds up', 'It starts moving in a circle'], 'No net force → no change in velocity (Newton’s first law).'],
    ['mc', 'A lamp hangs at rest from the ceiling by a cord. Which is true?', 'The tension in the cord equals the lamp’s weight', ['The tension is greater than the weight', 'There are no forces on the lamp', 'Only gravity acts on the lamp']],
    ['mc', 'A tablecloth is pulled out quickly and the dishes stay on the table. Why?', 'The dishes’ inertia keeps them at rest', ['The dishes are too heavy for friction', 'Gravity becomes stronger', 'Air pressure holds the dishes down']],
    ['mc', 'A lift moves upward at a constant speed. How does the cable tension compare with the lift’s weight?', 'They are equal', ['Tension is greater', 'Tension is smaller', 'The tension is zero'], 'Constant velocity → equilibrium → net force zero.'],
    ['calc', r`Forces of $20\ \text{N}$ east, $5\ \text{N}$ west and $15\ \text{N}$ west act on a box. What is the net force?`, r`$0\ \text{N}$ (equilibrium)`, [r`$40\ \text{N}$ east`, r`$10\ \text{N}$ east`, r`$30\ \text{N}$ west`], r`$20 - 5 - 15 = 0\ \text{N}$`],
    ['mc', 'Which has more inertia: a 2 kg rock on Earth or the same 2 kg rock on the Moon?', 'They have the same inertia', ['The rock on Earth', 'The rock on the Moon', 'Neither has any inertia'], 'Inertia depends on mass, which does not change with location.'],
  ],
  laws: [
    ['calc', r`A $1000\ \text{kg}$ car has a driving force of $3000\ \text{N}$ and friction of $1000\ \text{N}$. What is its acceleration?`, r`$2\ \text{m/s}^2$`, [r`$3\ \text{m/s}^2$`, r`$4\ \text{m/s}^2$`, r`$1\ \text{m/s}^2$`], r`$a = \dfrac{3000 - 1000}{1000} = 2\ \text{m/s}^2$`],
    ['calc', r`A net force gives a $2\ \text{kg}$ cart an acceleration of $6\ \text{m/s}^2$. What acceleration does the same force give a $3\ \text{kg}$ cart?`, r`$4\ \text{m/s}^2$`, [r`$9\ \text{m/s}^2$`, r`$6\ \text{m/s}^2$`, r`$2\ \text{m/s}^2$`], r`$F = 2 \times 6 = 12\ \text{N}$, so $a = 12 \div 3 = 4\ \text{m/s}^2$`],
    ['mc', r`The Earth pulls an apple down with a force of $2\ \text{N}$. What force does the apple exert on the Earth?`, r`$2\ \text{N}$ upward`, ['No force at all', r`Much less than $2\ \text{N}$`, r`$2\ \text{N}$ downward`], 'Newton’s third law also applies to field forces.'],
    ['mc', 'If the apple pulls the Earth with the same force, why don’t we see the Earth move toward the apple?', 'The Earth’s enormous mass gives it a tiny acceleration', ['The forces cancel out', 'The Earth is fixed in place', 'Gravity only acts on small objects']],
    ['mc', 'How does a rocket accelerate in empty space?', 'It pushes exhaust gas backward, and the gas pushes the rocket forward', ['It pushes against the air behind it', 'Gravity pulls it forward', 'Its inertia pushes it forward']],
    ['calc', r`A $5\ \text{kg}$ cart starts from rest. A net force of $10\ \text{N}$ acts on it for $3\ \text{s}$. What is its final speed?`, r`$6\ \text{m/s}$`, [r`$30\ \text{m/s}$`, r`$15\ \text{m/s}$`, r`$2\ \text{m/s}$`], r`$a = 10 \div 5 = 2\ \text{m/s}^2$, $v_f = 0 + 2 \times 3 = 6\ \text{m/s}$`],
    ['mc', 'An object’s mass is halved while the net force on it stays the same. Its acceleration:', 'doubles', ['halves', 'stays the same', 'becomes four times larger']],
  ],
  everyday: [
    ['mc', r`A $60\ \text{kg}$ astronaut goes to the Moon ($g$ is about $\tfrac16$ of Earth’s). What are her mass and weight there?`, r`Mass $60\ \text{kg}$, weight about $98\ \text{N}$`, [r`Mass $10\ \text{kg}$, weight about $98\ \text{N}$`, r`Mass $60\ \text{kg}$, weight about $589\ \text{N}$`, r`Mass $10\ \text{kg}$, weight about $589\ \text{N}$`], r`Mass does not change. Earth weight $= 60 \times 9.81 \approx 589\ \text{N}$; on the Moon about $589 \div 6 \approx 98\ \text{N}$.`],
    ['calc', r`A $10\ \text{kg}$ box on a horizontal floor needs a $49\ \text{N}$ push to start moving. What is $\mu_s$? ($g = 9.81\ \text{m/s}^2$)`, r`$0.5$`, [r`$4.9$`, r`$0.2$`, r`$2$`], r`$F_N = mg = 98.1\ \text{N}$, so $\mu_s = 49 \div 98.1 \approx 0.5$`],
    ['calc', r`A $20\ \text{kg}$ box slides on a horizontal floor with $\mu_k = 0.3$. What force keeps it moving at constant speed? ($g = 9.81\ \text{m/s}^2$)`, r`$58.9\ \text{N}$`, [r`$6\ \text{N}$`, r`$196\ \text{N}$`, r`$654\ \text{N}$`], r`$F_N = 20 \times 9.81 = 196.2\ \text{N}$; $F_k = 0.3 \times 196.2 \approx 58.9\ \text{N}$`],
    ['mc', r`You push a box with $30\ \text{N}$ and it does not move. The maximum static friction is $50\ \text{N}$. What is the friction force right now?`, r`$30\ \text{N}$`, [r`$50\ \text{N}$`, r`$0\ \text{N}$`, r`$80\ \text{N}$`], 'Static friction only matches the applied force, up to its maximum.'],
    ['mc', 'A box rests on a tilted ramp. How does the normal force compare with the box’s weight?', 'It is smaller than the weight', ['It is equal to the weight', 'It is greater than the weight', 'It is zero'], 'The normal force is perpendicular to the ramp, so it only balances part of the weight.'],
    ['calc', r`A $100\ \text{N}$ push acts on a $20\ \text{kg}$ box; kinetic friction is $60\ \text{N}$. What is the box’s acceleration?`, r`$2\ \text{m/s}^2$`, [r`$5\ \text{m/s}^2$`, r`$3\ \text{m/s}^2$`, r`$8\ \text{m/s}^2$`], r`$a = \dfrac{100 - 60}{20} = 2\ \text{m/s}^2$`],
    ['mc', 'Which change would INCREASE the friction between a box and the floor?', 'Putting extra mass in the box', ['Pushing the box faster', 'Adding a lubricant', 'Nothing can change friction'], 'More mass → larger normal force → larger friction.'],
  ],
};
for (const [cat, rows] of Object.entries(HARD_EXTRA)) BANK[cat as CategoryId].hard.push(...rows);

export const BUILT_IN_QUESTIONS: Question[] = Object.entries(BANK).flatMap(([cat, byDiff]) =>
  (Object.entries(byDiff) as [Difficulty, Row[]][]).flatMap(([difficulty, rows]) =>
    rows.map(([type, text, answer, wrong, explanation], i) => ({
      id: `${cat}-${difficulty[0]}${i + 1}`,
      category: cat as CategoryId,
      difficulty,
      type,
      text,
      answer,
      options: type === 'tf' ? ['True', 'False'] : [answer, ...(wrong ?? [])],
      explanation,
    })),
  ),
);
