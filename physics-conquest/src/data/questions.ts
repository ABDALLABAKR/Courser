import type { CategoryId, Difficulty, Question, QuestionType } from '../types';
import { DISTRACTORS } from './distractors';

type Row = [QuestionType, string, string, string[]?, string?];

const TF = ['True', 'False'];

const BANK: Record<CategoryId, Record<Difficulty, Row[]>> = {
  units: {
    easy: [
      ['mc', 'What is the SI unit of mass?', 'kilogram (kg)', ['gram (g)', 'kilogram (kg)', 'newton (N)', 'pound (lb)']],
      ['tf', 'True or false: The SI unit of time is the minute.', 'False', TF, 'The SI base unit of time is the second (s).'],
      ['short', 'Name the SI unit of temperature.', 'kelvin (K)'],
      ['mc', 'Which of these is a base (fundamental) quantity in the SI system?', 'Length', ['Speed', 'Force', 'Length', 'Area']],
      ['mc', 'What does the prefix "kilo" mean?', '$10^{3}$', ['$10^{-3}$', '$10^{3}$', '$10^{6}$', '$10^{2}$']],
    ],
    moderate: [
      ['calc', 'Convert $72\\ \\text{km/h}$ into $\\text{m/s}$.', '$20\\ \\text{m/s}$', undefined, '$72 \\times \\frac{1000}{3600} = 20\\ \\text{m/s}$'],
      ['mc', 'The newton expressed in SI base units is:', '$\\text{kg}\\,\\text{m}\\,\\text{s}^{-2}$', ['$\\text{kg}\\,\\text{m}\\,\\text{s}^{-1}$', '$\\text{kg}\\,\\text{m}\\,\\text{s}^{-2}$', '$\\text{kg}\\,\\text{m}^2\\,\\text{s}^{-2}$', '$\\text{kg}\\,\\text{s}^{-2}$'], 'From $F = ma$: kg × m/s².'],
      ['calc', 'Write $0.000\\,45\\ \\text{m}$ in scientific notation.', '$4.5 \\times 10^{-4}\\ \\text{m}$'],
      ['mc', 'How many milliseconds are in $2.5\\ \\text{s}$?', '2500 ms', ['25 ms', '250 ms', '2500 ms', '25 000 ms']],
    ],
    hard: [
      ['calc', 'A cube has sides of $2.0\\ \\text{cm}$. Express its volume in $\\text{m}^3$.', '$8.0 \\times 10^{-6}\\ \\text{m}^3$', undefined, '$V = (0.020\\ \\text{m})^3 = 8.0 \\times 10^{-6}\\ \\text{m}^3$'],
      ['mc', 'Which unit is equivalent to the joule?', '$\\text{kg}\\,\\text{m}^2\\,\\text{s}^{-2}$', ['$\\text{kg}\\,\\text{m}\\,\\text{s}^{-2}$', '$\\text{kg}\\,\\text{m}^2\\,\\text{s}^{-2}$', '$\\text{kg}\\,\\text{m}^2\\,\\text{s}^{-3}$', '$\\text{kg}\\,\\text{m}^{-1}\\,\\text{s}^{-2}$'], '1 J = 1 N·m = kg·m²/s².'],
      ['calc', 'Convert a density of $1\\ \\text{g/cm}^3$ into $\\text{kg/m}^3$.', '$1000\\ \\text{kg/m}^3$', undefined, '$1\\ \\text{g/cm}^3 = \\frac{10^{-3}\\ \\text{kg}}{10^{-6}\\ \\text{m}^3} = 1000\\ \\text{kg/m}^3$'],
      ['mc', 'Using base units, which expression has the units of power (watt)?', '$\\text{kg}\\,\\text{m}^2\\,\\text{s}^{-3}$', ['$\\text{kg}\\,\\text{m}^2\\,\\text{s}^{-2}$', '$\\text{kg}\\,\\text{m}^2\\,\\text{s}^{-3}$', '$\\text{kg}\\,\\text{m}\\,\\text{s}^{-3}$', '$\\text{kg}\\,\\text{m}^{-1}\\,\\text{s}^{-2}$'], 'W = J/s = kg·m²/s³.'],
    ],
  },
  vectors: {
    easy: [
      ['mc', 'Which of the following is a vector quantity?', 'Velocity', ['Speed', 'Mass', 'Velocity', 'Time']],
      ['tf', 'True or false: Distance is a scalar quantity.', 'True', TF],
      ['short', 'What two things are needed to fully describe a vector?', 'Magnitude and direction'],
      ['mc', 'Which of these is a scalar quantity?', 'Energy', ['Force', 'Displacement', 'Acceleration', 'Energy']],
    ],
    moderate: [
      ['calc', 'Two forces of $6\\ \\text{N}$ and $8\\ \\text{N}$ act on an object in the same direction. What is the resultant force?', '$14\\ \\text{N}$'],
      ['calc', 'Two forces of $6\\ \\text{N}$ and $8\\ \\text{N}$ act at right angles. Find the magnitude of the resultant.', '$10\\ \\text{N}$', undefined, '$\\sqrt{6^2 + 8^2} = 10\\ \\text{N}$'],
      ['calc', 'A student walks $5\\ \\text{m}$ east and then $5\\ \\text{m}$ west. What is the displacement?', '$0\\ \\text{m}$', undefined, 'Distance is 10 m, but displacement is zero — they end where they began.'],
      ['mc', 'Forces of $3\\ \\text{N}$ and $5\\ \\text{N}$ act on the same object. Which resultant is IMPOSSIBLE?', '$9\\ \\text{N}$', ['$2\\ \\text{N}$', '$5\\ \\text{N}$', '$8\\ \\text{N}$', '$9\\ \\text{N}$'], 'The resultant must lie between 2 N and 8 N.'],
    ],
    hard: [
      ['calc', 'A plane flies north at $300\\ \\text{km/h}$ while the wind blows east at $40\\ \\text{km/h}$. Find the magnitude of the plane\'s resultant velocity (to 3 s.f.).', '$\\approx 303\\ \\text{km/h}$', undefined, '$\\sqrt{300^2+40^2} = \\sqrt{91600} \\approx 303\\ \\text{km/h}$'],
      ['calc', 'A force of $20\\ \\text{N}$ acts at $30^\\circ$ above the horizontal. Find its horizontal and vertical components.', '$F_x \\approx 17.3\\ \\text{N},\\ F_y = 10\\ \\text{N}$', undefined, '$F_x = 20\\cos 30^\\circ \\approx 17.3\\ \\text{N}$, $F_y = 20\\sin 30^\\circ = 10\\ \\text{N}$'],
      ['calc', 'A hiker walks $3\\ \\text{km}$ north then $4\\ \\text{km}$ east. Give the magnitude of the displacement and the total distance walked.', 'Displacement $5\\ \\text{km}$; distance $7\\ \\text{km}$'],
      ['calc', 'A boat heads straight across a river at $4\\ \\text{m/s}$; the current flows at $3\\ \\text{m/s}$. The river is $80\\ \\text{m}$ wide. How long does the crossing take, and how far downstream does the boat land?', '$20\\ \\text{s}$; $60\\ \\text{m}$ downstream', undefined, '$t = 80/4 = 20\\ \\text{s}$; drift $= 3 \\times 20 = 60\\ \\text{m}$'],
    ],
  },
  kinematics: {
    easy: [
      ['short', 'What is the definition of acceleration?', 'Rate of change of velocity'],
      ['mc', 'What is the SI unit of acceleration?', '$\\text{m/s}^2$', ['$\\text{m/s}$', '$\\text{m/s}^2$', '$\\text{m}^2\\text{/s}$', '$\\text{km/h}$']],
      ['tf', 'True or false: An object moving at constant speed in a circle has zero acceleration.', 'False', TF, 'Its direction keeps changing, so its velocity changes — it is accelerating.'],
      ['mc', 'On a distance–time graph, the gradient (slope) represents:', 'Speed', ['Acceleration', 'Speed', 'Distance', 'Force']],
      ['calc', 'A car travels $100\\ \\text{m}$ in $5\\ \\text{s}$. What is its average speed?', '$20\\ \\text{m/s}$'],
    ],
    moderate: [
      ['calc', 'A car accelerates from rest to $20\\ \\text{m/s}$ in $4\\ \\text{s}$. What is its acceleration?', '$5\\ \\text{m/s}^2$'],
      ['mc', 'The area under a velocity–time graph gives:', 'Displacement', ['Acceleration', 'Displacement', 'Speed', 'Force']],
      ['calc', 'Complete the equation of motion: $v = u + \\;?$', '$at$', undefined, '$v = u + at$'],
      ['calc', 'A ball is dropped from rest. Taking $g = 10\\ \\text{m/s}^2$, what is its speed after $3\\ \\text{s}$?', '$30\\ \\text{m/s}$'],
    ],
    hard: [
      ['calc', 'A car moving at $30\\ \\text{m/s}$ brakes uniformly and stops in $6\\ \\text{s}$. How far does it travel while braking?', '$90\\ \\text{m}$', undefined, '$s = \\frac{(u+v)}{2}t = \\frac{30+0}{2}\\times 6 = 90\\ \\text{m}$'],
      ['calc', 'A stone is dropped from a cliff and hits the ground $4\\ \\text{s}$ later. Taking $g = 10\\ \\text{m/s}^2$, how high is the cliff?', '$80\\ \\text{m}$', undefined, '$s = \\tfrac12 g t^2 = \\tfrac12 (10)(16) = 80\\ \\text{m}$'],
      ['calc', 'A ball is thrown straight up at $20\\ \\text{m/s}$. Taking $g = 10\\ \\text{m/s}^2$, find the maximum height reached.', '$20\\ \\text{m}$', undefined, '$v^2 = u^2 - 2gs \\Rightarrow 0 = 400 - 20s \\Rightarrow s = 20\\ \\text{m}$'],
      ['calc', 'A train accelerates uniformly from $10\\ \\text{m/s}$ to $30\\ \\text{m/s}$ over a distance of $200\\ \\text{m}$. Find its acceleration.', '$2\\ \\text{m/s}^2$', undefined, '$v^2 = u^2 + 2as \\Rightarrow 900 = 100 + 400a \\Rightarrow a = 2\\ \\text{m/s}^2$'],
    ],
  },
  newton: {
    easy: [
      ['short', "State Newton's first law of motion.", 'An object stays at rest or moves with constant velocity unless a resultant (unbalanced) force acts on it.'],
      ['mc', 'The tendency of an object to resist changes in its motion is called:', 'Inertia', ['Momentum', 'Inertia', 'Friction', 'Weight']],
      ['tf', "True or false: According to Newton's third law, action and reaction forces act on the same object.", 'False', TF, 'They act on different objects.'],
      ['mc', 'Which equation expresses Newton\'s second law?', '$F = ma$', ['$F = mv$', '$F = ma$', '$F = m/a$', '$F = mg h$']],
    ],
    moderate: [
      ['calc', 'A resultant force of $30\\ \\text{N}$ acts on a $6\\ \\text{kg}$ mass. What is its acceleration?', '$5\\ \\text{m/s}^2$'],
      ['mc', 'A book rests on a table. The reaction to the Earth pulling the book down is:', 'The book pulling the Earth up', ['The table pushing the book up', 'The book pushing the table down', 'The book pulling the Earth up', 'Friction on the book'], 'Newton\'s third-law pairs are the same type of force on two different objects.'],
      ['calc', 'What is the weight of a $50\\ \\text{kg}$ student on Earth? Take $g = 10\\ \\text{N/kg}$.', '$500\\ \\text{N}$'],
      ['mc', 'If the resultant force on a moving object becomes zero, the object will:', 'Continue at constant velocity', ['Stop immediately', 'Slow down gradually', 'Continue at constant velocity', 'Speed up']],
    ],
    hard: [
      ['calc', 'A $1200\\ \\text{kg}$ car has a driving force of $3000\\ \\text{N}$ and a total resistive force of $600\\ \\text{N}$. Find its acceleration.', '$2\\ \\text{m/s}^2$', undefined, '$a = \\frac{3000-600}{1200} = 2\\ \\text{m/s}^2$'],
      ['calc', 'A $60\\ \\text{kg}$ person stands in a lift accelerating upward at $2\\ \\text{m/s}^2$. What force does the floor exert on them? ($g = 10\\ \\text{m/s}^2$)', '$720\\ \\text{N}$', undefined, '$N - mg = ma \\Rightarrow N = 60(10+2) = 720\\ \\text{N}$'],
      ['calc', 'A $2\\ \\text{kg}$ block and a $3\\ \\text{kg}$ block are in contact on a frictionless floor. A $10\\ \\text{N}$ push acts on the $2\\ \\text{kg}$ block. Find the acceleration and the force between the blocks.', '$a = 2\\ \\text{m/s}^2$; contact force $= 6\\ \\text{N}$', undefined, '$a = 10/5 = 2\\ \\text{m/s}^2$; force on 3 kg block $= 3 \\times 2 = 6\\ \\text{N}$'],
      ['calc', 'A $0.5\\ \\text{kg}$ ball accelerates from rest to $8\\ \\text{m/s}$ in $0.2\\ \\text{s}$. What average resultant force acts on it?', '$20\\ \\text{N}$', undefined, '$a = 8/0.2 = 40\\ \\text{m/s}^2$; $F = 0.5 \\times 40 = 20\\ \\text{N}$'],
    ],
  },
  forces: {
    easy: [
      ['short', 'What is the SI unit of force?', 'newton (N)'],
      ['tf', 'True or false: Friction always acts in the same direction as motion.', 'False', TF, 'Friction opposes motion (or the tendency to move).'],
      ['mc', 'The force of gravity acting on an object\'s mass is called its:', 'Weight', ['Inertia', 'Density', 'Weight', 'Pressure']],
      ['mc', 'Which change usually REDUCES friction between surfaces?', 'Adding a lubricant', ['Making surfaces rougher', 'Adding a lubricant', 'Pressing surfaces together harder', 'Adding sand']],
    ],
    moderate: [
      ['calc', 'A box needs a normal force of $50\\ \\text{N}$ and $\\mu = 0.4$. Find the friction force (using $f = \\mu N$).', '$20\\ \\text{N}$'],
      ['mc', 'An object falls at terminal velocity. Which statement is correct?', 'Air resistance equals weight', ['Air resistance is zero', 'Air resistance equals weight', 'Weight is greater than air resistance', 'The object is accelerating'], 'Forces are balanced, so acceleration is zero.'],
      ['calc', 'A spring obeys Hooke\'s law with $k = 200\\ \\text{N/m}$. How much force stretches it by $0.05\\ \\text{m}$?', '$10\\ \\text{N}$', undefined, '$F = kx = 200 \\times 0.05 = 10\\ \\text{N}$'],
      ['mc', 'An astronaut travels from Earth to the Moon. What happens?', 'Mass stays the same, weight decreases', ['Mass and weight both decrease', 'Mass stays the same, weight decreases', 'Mass decreases, weight stays the same', 'Both stay the same']],
    ],
    hard: [
      ['calc', 'A $10\\ \\text{kg}$ crate is pulled across a floor with a horizontal force of $60\\ \\text{N}$. The coefficient of friction is $0.3$. Find the acceleration. ($g = 10\\ \\text{m/s}^2$)', '$3\\ \\text{m/s}^2$', undefined, '$f = 0.3 \\times 100 = 30\\ \\text{N}$; $a = (60-30)/10 = 3\\ \\text{m/s}^2$'],
      ['calc', 'A $5\\ \\text{kg}$ block slides on a horizontal surface and decelerates at $2\\ \\text{m/s}^2$ due to friction alone. Find the coefficient of friction. ($g = 10\\ \\text{m/s}^2$)', '$\\mu = 0.2$', undefined, '$\\mu m g = m a \\Rightarrow \\mu = a/g = 0.2$'],
      ['calc', 'A spring extends by $4\\ \\text{cm}$ when a $2\\ \\text{N}$ weight hangs from it. What extension will a $5\\ \\text{N}$ weight produce (within the elastic limit)?', '$10\\ \\text{cm}$', undefined, '$k = 2/0.04 = 50\\ \\text{N/m}$; $x = 5/50 = 0.1\\ \\text{m}$'],
      ['short', 'Explain why a car needs a greater braking distance on an icy road.', 'Ice lowers the friction between tyres and road, so the maximum braking force and deceleration are smaller; the same kinetic energy must be removed over a longer distance.'],
    ],
  },
  energy: {
    easy: [
      ['short', 'What is the SI unit of energy?', 'joule (J)'],
      ['mc', 'The energy an object has because of its motion is called:', 'Kinetic energy', ['Potential energy', 'Kinetic energy', 'Thermal energy', 'Chemical energy']],
      ['tf', 'True or false: Energy can be created but not destroyed.', 'False', TF, 'Energy can be neither created nor destroyed — only transferred or transformed.'],
      ['mc', 'Work done is calculated using:', '$W = Fd$', ['$W = F/d$', '$W = Fd$', '$W = mv$', '$W = Pt^2$']],
    ],
    moderate: [
      ['calc', 'A force of $25\\ \\text{N}$ pushes a box $4\\ \\text{m}$ in the direction of the force. How much work is done?', '$100\\ \\text{J}$'],
      ['calc', 'Find the kinetic energy of a $2\\ \\text{kg}$ ball moving at $3\\ \\text{m/s}$.', '$9\\ \\text{J}$', undefined, '$E_k = \\tfrac12 m v^2 = \\tfrac12 (2)(9) = 9\\ \\text{J}$'],
      ['calc', 'A $3\\ \\text{kg}$ book is lifted $2\\ \\text{m}$ onto a shelf. Find the gain in gravitational potential energy. ($g = 10\\ \\text{N/kg}$)', '$60\\ \\text{J}$'],
      ['mc', 'If the speed of a car doubles, its kinetic energy:', 'Quadruples', ['Halves', 'Doubles', 'Quadruples', 'Stays the same']],
    ],
    hard: [
      ['calc', 'A ball is dropped from a height of $5\\ \\text{m}$. Ignoring air resistance, find its speed just before it hits the ground. ($g = 10\\ \\text{m/s}^2$)', '$10\\ \\text{m/s}$', undefined, '$mgh = \\tfrac12 m v^2 \\Rightarrow v = \\sqrt{2gh} = \\sqrt{100} = 10\\ \\text{m/s}$'],
      ['calc', 'A motor lifts a $50\\ \\text{kg}$ load $12\\ \\text{m}$ using $8000\\ \\text{J}$ of electrical energy. What is its efficiency? ($g = 10\\ \\text{N/kg}$)', '$75\\%$', undefined, 'Useful $= 50 \\times 10 \\times 12 = 6000\\ \\text{J}$; efficiency $= 6000/8000 = 75\\%$'],
      ['calc', 'A $1000\\ \\text{kg}$ car slows from $20\\ \\text{m/s}$ to $10\\ \\text{m/s}$. How much work is done by the brakes?', '$1.5 \\times 10^{5}\\ \\text{J}$', undefined, '$\\Delta E_k = \\tfrac12 (1000)(400 - 100) = 150\\,000\\ \\text{J}$'],
      ['calc', 'A $2\\ \\text{kg}$ trolley rolls from rest down a slope of vertical height $1.8\\ \\text{m}$. Friction does $20\\ \\text{J}$ of work against it. Find its speed at the bottom. ($g = 10\\ \\text{m/s}^2$)', '$4\\ \\text{m/s}$', undefined, '$E_p = 2 \\times 10 \\times 1.8 = 36\\ \\text{J}$; $E_k = 36 - 20 = 16\\ \\text{J} = \\tfrac12 (2) v^2 \\Rightarrow v = 4\\ \\text{m/s}$'],
    ],
  },
  power: {
    easy: [
      ['short', 'Define power.', 'The rate of doing work (or transferring energy): $P = W/t$'],
      ['mc', 'What is the SI unit of power?', 'watt (W)', ['joule (J)', 'watt (W)', 'newton (N)', 'pascal (Pa)']],
      ['tf', 'True or false: $1\\ \\text{W} = 1\\ \\text{J/s}$.', 'True', TF],
      ['mc', 'Which equation correctly gives power?', '$P = \\dfrac{W}{t}$', ['$P = Wt$', '$P = \\dfrac{W}{t}$', '$P = \\dfrac{t}{W}$', '$P = Fd$']],
    ],
    moderate: [
      ['calc', 'A machine does $1200\\ \\text{J}$ of work in $4\\ \\text{s}$. What is its power?', '$300\\ \\text{W}$'],
      ['calc', 'How much energy does a $60\\ \\text{W}$ lamp transfer in $2$ minutes?', '$7200\\ \\text{J}$', undefined, '$E = Pt = 60 \\times 120 = 7200\\ \\text{J}$'],
      ['calc', 'Express $2.5\\ \\text{kW}$ in watts.', '$2500\\ \\text{W}$'],
      ['mc', 'Two students climb the same stairs. Student A takes 10 s, student B takes 20 s; they have equal mass. Which is true?', 'A develops twice the power of B', ['B develops more power', 'A develops twice the power of B', 'They develop equal power', 'A does twice the work of B']],
    ],
    hard: [
      ['calc', 'A $60\\ \\text{kg}$ student runs up stairs of vertical height $4\\ \\text{m}$ in $6\\ \\text{s}$. Find the power developed. ($g = 10\\ \\text{N/kg}$)', '$400\\ \\text{W}$', undefined, '$P = mgh/t = 60\\times10\\times4/6 = 400\\ \\text{W}$'],
      ['calc', 'A car engine provides a driving force of $2000\\ \\text{N}$ while the car moves at a constant $25\\ \\text{m/s}$. What power is the engine delivering?', '$50\\ \\text{kW}$', undefined, '$P = Fv = 2000 \\times 25 = 50\\,000\\ \\text{W}$'],
      ['calc', 'A $500\\ \\text{W}$ motor with $80\\%$ efficiency lifts loads. How much useful energy does it deliver in $1$ minute?', '$24\\,000\\ \\text{J}$', undefined, 'Useful power $= 400\\ \\text{W}$; $E = 400 \\times 60 = 24\\,000\\ \\text{J}$'],
      ['calc', 'A crane lifts a $200\\ \\text{kg}$ beam at a constant speed of $0.5\\ \\text{m/s}$. Find the useful power output. ($g = 10\\ \\text{N/kg}$)', '$1000\\ \\text{W}$', undefined, '$P = Fv = mg v = 2000 \\times 0.5 = 1000\\ \\text{W}$'],
    ],
  },
  momentum: {
    easy: [
      ['mc', 'Momentum is defined as:', 'mass × velocity', ['mass × acceleration', 'mass × velocity', 'force × time²', 'mass ÷ velocity']],
      ['short', 'Give the SI unit of momentum.', '$\\text{kg}\\,\\text{m/s}$ (or N·s)'],
      ['tf', 'True or false: Momentum is a vector quantity.', 'True', TF],
      ['tf', 'True or false: In a collision with no external forces, total momentum is conserved.', 'True', TF],
    ],
    moderate: [
      ['calc', 'Find the momentum of a $1500\\ \\text{kg}$ car moving at $20\\ \\text{m/s}$.', '$30\\,000\\ \\text{kg m/s}$'],
      ['calc', 'A force of $50\\ \\text{N}$ acts on a ball for $0.2\\ \\text{s}$. What impulse (change in momentum) does it receive?', '$10\\ \\text{N s}$', undefined, 'Impulse $= F\\Delta t = 50 \\times 0.2 = 10\\ \\text{N s}$'],
      ['mc', 'Why do cars have crumple zones?', 'They increase collision time, reducing force', ['They increase the momentum change', 'They increase collision time, reducing force', 'They make the car heavier', 'They reduce the car\'s mass']],
      ['calc', 'A $0.1\\ \\text{kg}$ ball moving at $5\\ \\text{m/s}$ is caught and stopped. What is the magnitude of its change in momentum?', '$0.5\\ \\text{kg m/s}$'],
    ],
    hard: [
      ['calc', 'A $2\\ \\text{kg}$ trolley moving at $3\\ \\text{m/s}$ collides with a stationary $1\\ \\text{kg}$ trolley and they stick together. Find their common velocity.', '$2\\ \\text{m/s}$', undefined, '$2 \\times 3 = (2+1)v \\Rightarrow v = 2\\ \\text{m/s}$'],
      ['calc', 'A $50\\ \\text{kg}$ skater at rest pushes a $70\\ \\text{kg}$ skater, who moves off at $2\\ \\text{m/s}$. Find the velocity of the first skater.', '$2.8\\ \\text{m/s}$ in the opposite direction', undefined, '$0 = 70(2) + 50v \\Rightarrow v = -2.8\\ \\text{m/s}$'],
      ['calc', 'A $0.15\\ \\text{kg}$ ball hits a wall at $10\\ \\text{m/s}$ and rebounds at $8\\ \\text{m/s}$. Contact lasts $0.03\\ \\text{s}$. Find the average force on the ball.', '$90\\ \\text{N}$', undefined, '$\\Delta p = 0.15(8 - (-10)) = 2.7\\ \\text{kg m/s}$; $F = 2.7/0.03 = 90\\ \\text{N}$'],
      ['calc', 'A $4\\ \\text{kg}$ gun fires a $0.02\\ \\text{kg}$ bullet at $400\\ \\text{m/s}$. Find the recoil speed of the gun.', '$2\\ \\text{m/s}$', undefined, '$0.02 \\times 400 = 4v \\Rightarrow v = 2\\ \\text{m/s}$'],
    ],
  },
  pressure: {
    easy: [
      ['mc', 'What is the SI unit of pressure?', 'pascal (Pa)', ['newton (N)', 'pascal (Pa)', 'joule (J)', 'watt (W)']],
      ['short', 'Define pressure.', 'Force per unit area: $P = F/A$'],
      ['tf', 'True or false: Pressure in a liquid increases with depth.', 'True', TF],
      ['mc', 'Why do sharp knives cut more easily than blunt ones?', 'Smaller area gives greater pressure', ['They have more force', 'Smaller area gives greater pressure', 'Larger area gives greater pressure', 'They are heavier']],
    ],
    moderate: [
      ['calc', 'A force of $200\\ \\text{N}$ acts on an area of $0.5\\ \\text{m}^2$. Find the pressure.', '$400\\ \\text{Pa}$'],
      ['calc', 'Complete: liquid pressure $P = \\;?$ (in terms of density, $g$ and depth $h$)', '$P = \\rho g h$'],
      ['mc', 'Why do camels have wide, flat feet?', 'To reduce the pressure on the sand', ['To increase pressure on the sand', 'To reduce the pressure on the sand', 'To reduce their weight', 'To increase friction only']],
      ['calc', 'A box weighing $600\\ \\text{N}$ exerts a pressure of $1200\\ \\text{Pa}$ on the floor. What is its base area?', '$0.5\\ \\text{m}^2$'],
    ],
    hard: [
      ['calc', 'Find the water pressure (excluding atmospheric pressure) at a depth of $15\\ \\text{m}$. Take $\\rho = 1000\\ \\text{kg/m}^3$ and $g = 10\\ \\text{N/kg}$.', '$1.5 \\times 10^{5}\\ \\text{Pa}$', undefined, '$P = \\rho g h = 1000 \\times 10 \\times 15 = 150\\,000\\ \\text{Pa}$'],
      ['calc', 'In a hydraulic press, a $50\\ \\text{N}$ force acts on a piston of area $0.01\\ \\text{m}^2$. What force is produced on a piston of area $0.5\\ \\text{m}^2$?', '$2500\\ \\text{N}$', undefined, 'Pressure is transmitted: $50/0.01 = F/0.5 \\Rightarrow F = 2500\\ \\text{N}$'],
      ['calc', 'A $60\\ \\text{kg}$ woman stands on one heel of area $1\\ \\text{cm}^2$. Find the pressure on the floor. ($g = 10\\ \\text{N/kg}$)', '$6 \\times 10^{6}\\ \\text{Pa}$', undefined, '$P = 600/(1\\times10^{-4}) = 6\\times10^{6}\\ \\text{Pa}$'],
      ['calc', 'A diver goes from $5\\ \\text{m}$ to $25\\ \\text{m}$ deep in sea water ($\\rho = 1030\\ \\text{kg/m}^3$, $g = 10\\ \\text{N/kg}$). By how much does the water pressure on them increase?', '$2.06 \\times 10^{5}\\ \\text{Pa}$', undefined, '$\\Delta P = \\rho g \\Delta h = 1030 \\times 10 \\times 20 = 206\\,000\\ \\text{Pa}$'],
    ],
  },
  density: {
    easy: [
      ['short', 'Define density.', 'Mass per unit volume: $\\rho = m/V$'],
      ['mc', 'What is the SI unit of density?', '$\\text{kg/m}^3$', ['$\\text{kg/m}^2$', '$\\text{kg/m}^3$', '$\\text{g/m}$', '$\\text{N/m}^3$']],
      ['tf', 'True or false: An object less dense than water will float in water.', 'True', TF],
      ['mc', 'If a block is cut in half, its density:', 'Stays the same', ['Halves', 'Doubles', 'Stays the same', 'Becomes zero']],
    ],
    moderate: [
      ['calc', 'A block has a mass of $600\\ \\text{g}$ and a volume of $200\\ \\text{cm}^3$. Find its density.', '$3\\ \\text{g/cm}^3$'],
      ['calc', 'What is the mass of $2\\ \\text{m}^3$ of water? ($\\rho = 1000\\ \\text{kg/m}^3$)', '$2000\\ \\text{kg}$'],
      ['mc', 'Which method is best for finding the volume of an irregularly shaped stone?', 'Displacement of water in a measuring cylinder', ['Measuring with a ruler', 'Displacement of water in a measuring cylinder', 'Weighing it on a balance', 'Using a thermometer']],
      ['calc', 'A stone is lowered into a measuring cylinder and the water level rises from $50\\ \\text{cm}^3$ to $80\\ \\text{cm}^3$. The stone\'s mass is $75\\ \\text{g}$. Find its density.', '$2.5\\ \\text{g/cm}^3$'],
    ],
    hard: [
      ['calc', 'A metal cube of side $3\\ \\text{cm}$ has a mass of $243\\ \\text{g}$. Find its density in $\\text{kg/m}^3$.', '$9000\\ \\text{kg/m}^3$', undefined, '$V = 27\\ \\text{cm}^3$; $\\rho = 243/27 = 9\\ \\text{g/cm}^3 = 9000\\ \\text{kg/m}^3$'],
      ['calc', 'Gold has density $19\\,300\\ \\text{kg/m}^3$. A "gold" crown has mass $0.965\\ \\text{kg}$ and volume $8.0 \\times 10^{-5}\\ \\text{m}^3$. Is it pure gold? Show why.', 'No — its density is about $12\\,000\\ \\text{kg/m}^3$, much less than $19\\,300\\ \\text{kg/m}^3$', undefined, '$\\rho = 0.965 / 8.0\\times10^{-5} \\approx 12\\,060\\ \\text{kg/m}^3$'],
      ['calc', 'Equal volumes ($100\\ \\text{cm}^3$ each) of a liquid of density $0.8\\ \\text{g/cm}^3$ and water ($1.0\\ \\text{g/cm}^3$) are mixed. Find the density of the mixture (assume volumes add).', '$0.9\\ \\text{g/cm}^3$', undefined, '$m = 80 + 100 = 180\\ \\text{g}$; $V = 200\\ \\text{cm}^3$; $\\rho = 0.9\\ \\text{g/cm}^3$'],
      ['calc', 'An empty bottle has a mass of $200\\ \\text{g}$. Filled with water it is $700\\ \\text{g}$; filled with oil it is $600\\ \\text{g}$. Find the density of the oil.', '$0.8\\ \\text{g/cm}^3$', undefined, 'Volume $= 500\\ \\text{cm}^3$ (from water); oil mass $= 400\\ \\text{g}$; $\\rho = 400/500 = 0.8\\ \\text{g/cm}^3$'],
    ],
  },
};

export const BUILT_IN_QUESTIONS: Question[] = Object.entries(BANK).flatMap(([cat, byDiff]) =>
  (Object.entries(byDiff) as [Difficulty, Row[]][]).flatMap(([difficulty, rows]) =>
    rows.map(([type, text, answer, options, explanation], i) => {
      const id = `${cat}-${difficulty[0]}${i + 1}`;
      return {
        id,
        category: cat as CategoryId,
        difficulty,
        type,
        text,
        answer,
        // every question is multiple choice so answers can be marked automatically
        options: options ?? [answer, ...(DISTRACTORS[id] ?? [])],
        explanation,
      };
    }),
  ),
);
