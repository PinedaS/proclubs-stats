// Instalaciones de Clubes según Pro Clubs HQ (https://proclubshq.com, consultado el 2026-12-21).
// No es un dato de EA: su fuente marca casi todo como provisional y heredado de FC 26.
// line: línea de la IA que mejora, o null si mejora a los humanos. levels: [costo, puntos por atributo].
export const FACILITIES = [
  {
    name: 'Equipment Manager',
    line: null,
    levels: [
      [200000, { jumping: 2, stamina: 2 }],
      [600000, { jumping: 3, stamina: 3 }],
      [1200000, { jumping: 4, stamina: 4 }],
    ],
  },
  {
    name: 'Head Groundskeeper',
    line: null,
    levels: [
      [200000, { balance: 2, ballControl: 2 }],
      [600000, { balance: 5, ballControl: 5 }],
      [1200000, { balance: 5, ballControl: 5 }],
    ],
  },
  {
    name: 'Performance Analyst',
    line: null,
    levels: [
      [200000, { vision: 2, shortPass: 2 }],
      [600000, { vision: 5, shortPass: 5 }],
      [1200000, { vision: 5, shortPass: 5 }],
    ],
  },
  {
    name: 'Scout',
    line: null,
    levels: [
      [100000, { attPosition: 2, defAware: 2 }],
      [400000, { attPosition: 5, defAware: 5 }],
      [1100000, { attPosition: 7, defAware: 7 }],
    ],
  },
  {
    name: 'Sports Psychologist',
    line: null,
    levels: [
      [100000, { aggression: 2, composure: 2 }],
      [400000, { aggression: 5, composure: 5 }],
      [1100000, { aggression: 5, composure: 5 }],
    ],
  },
  {
    name: 'Sports Scientist',
    line: null,
    levels: [
      [200000, { acceleration: 2, reactions: 2 }],
      [600000, { acceleration: 5, reactions: 5 }],
      [1200000, { acceleration: 5, reactions: 5 }],
    ],
  },
  {
    name: 'Att. Tactical Coach',
    line: null,
    levels: [
      [100000, { attPosition: 2, vision: 2 }],
      [400000, { attPosition: 5, vision: 5 }],
      [1100000, { attPosition: 5, vision: 5 }],
    ],
  },
  {
    name: 'Def. Tactical Coach',
    line: null,
    levels: [
      [100000, { interceptions: 2, defAware: 2 }],
      [400000, { interceptions: 5, defAware: 5 }],
      [1100000, { interceptions: 5, defAware: 5 }],
    ],
  },
  {
    name: 'Fitness Coach',
    line: null,
    levels: [
      [200000, { jumping: 2, stamina: 2 }],
      [600000, { jumping: 5, stamina: 5 }],
      [1200000, { jumping: 5, stamina: 5 }],
    ],
  },
  {
    name: 'GK Coach',
    line: null,
    levels: [
      [100000, { gkDiving: 2, gkPositioning: 2 }],
      [400000, { gkDiving: 5, gkPositioning: 5 }],
      [1100000, { gkDiving: 5, gkPositioning: 5 }],
    ],
  },
  {
    name: 'Passing Coach',
    line: null,
    levels: [
      [200000, { longPass: 2, shortPass: 2 }],
      [600000, { longPass: 5, shortPass: 5 }],
      [1200000, { longPass: 5, shortPass: 5 }],
    ],
  },
  {
    name: 'Shooting Coach',
    line: null,
    levels: [
      [300000, { finishing: 2, longShots: 2 }],
      [800000, { finishing: 5, longShots: 5 }],
      [1400000, { finishing: 5, longShots: 5 }],
    ],
  },
  {
    name: 'Tackling Coach',
    line: null,
    levels: [
      [300000, { standTackle: 2, slideTackle: 2 }],
      [800000, { standTackle: 5, slideTackle: 5 }],
      [1400000, { standTackle: 5, slideTackle: 5 }],
    ],
  },
  {
    name: 'Technical Coach',
    line: null,
    levels: [
      [300000, { ballControl: 2, dribbling: 2 }],
      [800000, { ballControl: 5, dribbling: 5 }],
      [1400000, { ballControl: 5, dribbling: 5 }],
    ],
  },
  {
    name: 'Agility Poles',
    line: null,
    levels: [
      [300000, { agility: 2, dribbling: 2 }],
      [800000, { agility: 5, dribbling: 5 }],
      [1400000, { agility: 5, dribbling: 5 }],
    ],
  },
  {
    name: 'Ball Cannons',
    line: null,
    levels: [
      [100000, { gkHandling: 2, gkReflexes: 2 }],
      [400000, { gkHandling: 5, gkReflexes: 5 }],
      [1100000, { gkHandling: 5, gkReflexes: 5 }],
    ],
  },
  {
    name: 'Finishing Net',
    line: null,
    levels: [
      [300000, { finishing: 2, curve: 2 }],
      [800000, { finishing: 5, curve: 5 }],
      [1400000, { finishing: 5, curve: 5 }],
    ],
  },
  {
    name: 'Football Tennis Net',
    line: null,
    levels: [
      [100000, { headingAcc: 2, volleys: 2 }],
      [400000, { headingAcc: 5, volleys: 5 }],
      [1100000, { headingAcc: 5, volleys: 5 }],
    ],
  },
  {
    name: 'GPS Vests',
    line: null,
    levels: [
      [200000, { stamina: 2, attPosition: 2 }],
      [600000, { stamina: 5, attPosition: 5 }],
      [1200000, { stamina: 7, attPosition: 7 }],
    ],
  },
  {
    name: 'Mini Goals',
    line: null,
    levels: [
      [300000, { finishing: 2, shortPass: 2 }],
      [800000, { finishing: 5, shortPass: 5 }],
      [1400000, { finishing: 5, shortPass: 5 }],
    ],
  },
  {
    name: 'Rebounders',
    line: null,
    levels: [
      [100000, { reactions: 2, volleys: 2 }],
      [400000, { reactions: 5, volleys: 5 }],
      [1100000, { reactions: 5, volleys: 5 }],
    ],
  },
  {
    name: 'Set Piece Mannequins',
    line: null,
    levels: [
      [200000, { fkAcc: 2, penalties: 2 }],
      [600000, { fkAcc: 5, penalties: 5 }],
      [1200000, { fkAcc: 5, penalties: 5 }],
    ],
  },
  {
    name: 'Speed Parachute',
    line: null,
    levels: [
      [300000, { acceleration: 1, sprintSpeed: 1 }],
      [800000, { acceleration: 2, sprintSpeed: 2 }],
      [1400000, { acceleration: 3, sprintSpeed: 3 }],
    ],
  },
  {
    name: 'Compression Boots',
    line: null,
    levels: [
      [200000, { strength: 2, shotPower: 2 }],
      [600000, { strength: 5, shotPower: 5 }],
      [1200000, { strength: 5, shotPower: 5 }],
    ],
  },
  {
    name: 'Running Track',
    line: null,
    levels: [
      [300000, { sprintSpeed: 1, stamina: 1 }],
      [800000, { sprintSpeed: 2, stamina: 3 }],
      [1400000, { sprintSpeed: 3, stamina: 5 }],
    ],
  },
  {
    name: 'Training Pitch',
    line: null,
    levels: [
      [200000, { crossing: 2, longPass: 2 }],
      [600000, { crossing: 5, longPass: 5 }],
      [1200000, { crossing: 5, longPass: 5 }],
    ],
  },
  {
    name: 'Weight Room',
    line: null,
    levels: [
      [200000, { jumping: 2, strength: 2 }],
      [600000, { jumping: 5, strength: 5 }],
      [1200000, { jumping: 5, strength: 5 }],
    ],
  },
  {
    name: 'Yoga Instructor',
    line: null,
    levels: [
      [200000, { composure: 2, balance: 2 }],
      [600000, { composure: 5, balance: 5 }],
      [1200000, { composure: 5, balance: 5 }],
    ],
  },
  {
    name: 'VR Room',
    line: null,
    levels: [
      [200000, { finishing: 2, shortPass: 3 }],
      [600000, { finishing: 4, shortPass: 5 }],
      [1200000, { finishing: 4, shortPass: 5 }],
    ],
  },
  {
    name: 'Passing Drill',
    line: null,
    levels: [
      [200000, { interceptions: 3, longPass: 2 }],
      [600000, { interceptions: 5, longPass: 5 }],
      [1200000, { interceptions: 5, longPass: 5 }],
    ],
  },
  {
    name: 'Low Driven Drill',
    line: null,
    levels: [
      [200000, { balance: 2, vision: 3 }],
      [600000, { balance: 5, vision: 5 }],
      [1200000, { balance: 5, vision: 5 }],
    ],
  },
  {
    name: 'Strength Drill',
    line: null,
    levels: [
      [300000, { strength: 2, standTackle: 2 }],
      [800000, { strength: 4, standTackle: 4 }],
      [1400000, { strength: 4, standTackle: 4 }],
    ],
  },
  {
    name: 'Agility Drill',
    line: null,
    levels: [
      [300000, { agility: 2, ballControl: 2 }],
      [800000, { agility: 3, ballControl: 4 }],
      [1400000, { agility: 3, ballControl: 4 }],
    ],
  },
  {
    name: 'Quick Finishing Drill',
    line: null,
    levels: [
      [300000, { sprintSpeed: 2, finishing: 2 }],
      [800000, { sprintSpeed: 3, finishing: 3 }],
      [1400000, { sprintSpeed: 3, finishing: 3 }],
    ],
  },
  {
    name: 'Goalkeeping Coach',
    line: 'GK',
    levels: [
      [300000, { gkPositioning: 3, gkDiving: 3 }],
      [800000, { gkPositioning: 4, gkDiving: 4 }],
      [1400000, { gkPositioning: 6, gkDiving: 6 }],
    ],
  },
  {
    name: 'Ball Cannons',
    line: 'GK',
    levels: [
      [200000, { gkReflexes: 2, gkHandling: 2 }],
      [600000, { gkReflexes: 3, gkHandling: 3 }],
      [1200000, { gkReflexes: 5, gkHandling: 5 }],
    ],
  },
  {
    name: 'Training Dummies',
    line: 'GK',
    levels: [
      [100000, { gkPositioning: 2, gkKicking: 2 }],
      [400000, { gkPositioning: 3, gkKicking: 3 }],
      [1100000, { gkPositioning: 4, gkKicking: 4 }],
    ],
  },
  {
    name: 'Reaction Balls',
    line: 'GK',
    levels: [
      [300000, { gkReflexes: 3, gkPositioning: 3 }],
      [800000, { gkReflexes: 4, gkPositioning: 4 }],
      [1400000, { gkReflexes: 6, gkPositioning: 6 }],
    ],
  },
  {
    name: 'Ball Tracking Drill',
    line: 'GK',
    levels: [
      [200000, { gkDiving: 2, gkReflexes: 2 }],
      [600000, { gkDiving: 3, gkReflexes: 3 }],
      [1200000, { gkDiving: 5, gkReflexes: 5 }],
    ],
  },
  {
    name: 'Trampoline',
    line: 'DEF',
    levels: [
      [200000, { headingAcc: 2, jumping: 2 }],
      [600000, { headingAcc: 3, jumping: 3 }],
      [1100000, { headingAcc: 5, jumping: 5 }],
    ],
  },
  {
    name: 'AI Speed Parachute',
    line: 'DEF',
    levels: [
      [300000, { acceleration: 3, sprintSpeed: 3 }],
      [800000, { acceleration: 4, sprintSpeed: 4 }],
      [1300000, { acceleration: 6, sprintSpeed: 6 }],
    ],
  },
  {
    name: 'Strength Drill',
    line: 'DEF',
    levels: [
      [300000, { standTackle: 3, strength: 3 }],
      [800000, { standTackle: 4, strength: 4 }],
      [1300000, { standTackle: 6, strength: 6 }],
    ],
  },
  {
    name: 'AI Tactical Analyst',
    line: 'DEF',
    levels: [
      [200000, { defAware: 2, aggression: 2 }],
      [600000, { defAware: 3, aggression: 3 }],
      [1100000, { defAware: 5, aggression: 5 }],
    ],
  },
  {
    name: 'AI GPS Tracking System',
    line: 'DEF',
    levels: [
      [300000, { attPosition: 3, acceleration: 3 }],
      [800000, { attPosition: 4, acceleration: 4 }],
      [1300000, { attPosition: 6, acceleration: 6 }],
    ],
  },
  {
    name: 'AI Tackling Coach',
    line: 'DEF',
    levels: [
      [200000, { slideTackle: 2, standTackle: 2 }],
      [600000, { slideTackle: 3, standTackle: 3 }],
      [1100000, { slideTackle: 5, standTackle: 5 }],
    ],
  },
  {
    name: 'AI Trigger Drill',
    line: 'DEF',
    levels: [
      [100000, { crossing: 2, shortPass: 2 }],
      [400000, { crossing: 3, shortPass: 3 }],
      [1000000, { crossing: 4, shortPass: 4 }],
    ],
  },
  {
    name: 'AI Head Groundskeeper',
    line: 'DEF',
    levels: [
      [200000, { ballControl: 2, balance: 2 }],
      [600000, { ballControl: 3, balance: 3 }],
      [1100000, { ballControl: 5, balance: 5 }],
    ],
  },
  {
    name: 'Pressure Clearance Drill',
    line: 'DEF',
    levels: [
      [200000, { composure: 2, longPass: 2 }],
      [600000, { composure: 3, longPass: 3 }],
      [1100000, { composure: 5, longPass: 5 }],
    ],
  },
  {
    name: 'AI Footwork Specialist',
    line: 'DEF',
    levels: [
      [200000, { agility: 2, ballControl: 2 }],
      [600000, { agility: 3, ballControl: 3 }],
      [1100000, { agility: 5, ballControl: 5 }],
    ],
  },
  {
    name: 'AI Defensive Tactical Coach',
    line: 'DEF',
    levels: [
      [300000, { interceptions: 3, defAware: 3 }],
      [800000, { interceptions: 4, defAware: 4 }],
      [1300000, { interceptions: 6, defAware: 6 }],
    ],
  },
  {
    name: 'Reaction Lights',
    line: 'MID',
    levels: [
      [300000, { acceleration: 3, reactions: 3 }],
      [800000, { acceleration: 4, reactions: 4 }],
      [1300000, { acceleration: 6, reactions: 6 }],
    ],
  },
  {
    name: 'Smart Pitch',
    line: 'MID',
    levels: [
      [300000, { shortPass: 3, vision: 3 }],
      [800000, { shortPass: 4, vision: 4 }],
      [1300000, { shortPass: 6, vision: 6 }],
    ],
  },
  {
    name: 'Cones & Markers',
    line: 'MID',
    levels: [
      [100000, { crossing: 2, curve: 2 }],
      [400000, { crossing: 3, curve: 3 }],
      [1000000, { crossing: 4, curve: 4 }],
    ],
  },
  {
    name: 'High-Performance Gym',
    line: 'MID',
    levels: [
      [300000, { interceptions: 3, acceleration: 3 }],
      [800000, { interceptions: 4, acceleration: 4 }],
      [1300000, { interceptions: 6, acceleration: 6 }],
    ],
  },
  {
    name: 'Attacking Tactics Coach',
    line: 'MID',
    levels: [
      [200000, { vision: 2, attPosition: 2 }],
      [600000, { vision: 3, attPosition: 3 }],
      [1100000, { vision: 5, attPosition: 5 }],
    ],
  },
  {
    name: 'Biomechanics Expert',
    line: 'MID',
    levels: [
      [300000, { longShots: 3, shotPower: 3 }],
      [800000, { longShots: 4, shotPower: 4 }],
      [1300000, { longShots: 6, shotPower: 6 }],
    ],
  },
  {
    name: 'AI Technical Coach',
    line: 'MID',
    levels: [
      [200000, { dribbling: 2, ballControl: 2 }],
      [600000, { dribbling: 3, ballControl: 3 }],
      [1100000, { dribbling: 5, ballControl: 5 }],
    ],
  },
  {
    name: 'Cognitive Trainer',
    line: 'MID',
    levels: [
      [300000, { crossing: 3, composure: 3 }],
      [800000, { crossing: 4, composure: 4 }],
      [1300000, { crossing: 6, composure: 6 }],
    ],
  },
  {
    name: 'Assistant Conditioning Coach',
    line: 'MID',
    levels: [
      [100000, { agility: 2, volleys: 2 }],
      [400000, { agility: 3, volleys: 3 }],
      [1000000, { agility: 4, volleys: 4 }],
    ],
  },
  {
    name: 'Weighted Headbands',
    line: 'MID',
    levels: [
      [200000, { strength: 2, headingAcc: 2 }],
      [600000, { strength: 3, headingAcc: 3 }],
      [1100000, { strength: 5, headingAcc: 5 }],
    ],
  },
  {
    name: 'Assistant Passing Coach',
    line: 'MID',
    levels: [
      [300000, { longPass: 3, shortPass: 3 }],
      [800000, { longPass: 4, shortPass: 4 }],
      [1300000, { longPass: 6, shortPass: 6 }],
    ],
  },
  {
    name: 'Shadow Marking Drill',
    line: 'MID',
    levels: [
      [200000, { defAware: 2, sprintSpeed: 2 }],
      [600000, { defAware: 3, sprintSpeed: 3 }],
      [1100000, { defAware: 5, sprintSpeed: 5 }],
    ],
  },
  {
    name: 'Heat Maps',
    line: 'MID',
    levels: [
      [300000, { attPosition: 3, interceptions: 3 }],
      [800000, { attPosition: 4, interceptions: 4 }],
      [1300000, { attPosition: 6, interceptions: 6 }],
    ],
  },
  {
    name: 'Cone Drills',
    line: 'MID',
    levels: [
      [200000, { balance: 2, sprintSpeed: 2 }],
      [600000, { balance: 3, sprintSpeed: 3 }],
      [1100000, { balance: 5, sprintSpeed: 5 }],
    ],
  },
  {
    name: 'Assistant High-Performance Coach',
    line: 'FWD',
    levels: [
      [200000, { composure: 2, vision: 2 }],
      [600000, { composure: 3, vision: 3 }],
      [1100000, { composure: 5, vision: 5 }],
    ],
  },
  {
    name: 'Passing Arcs & Gates',
    line: 'FWD',
    levels: [
      [300000, { longPass: 3, crossing: 3 }],
      [800000, { longPass: 4, crossing: 4 }],
      [1300000, { longPass: 6, crossing: 6 }],
    ],
  },
  {
    name: 'Sports Scientist',
    line: 'FWD',
    levels: [
      [300000, { acceleration: 3, reactions: 3 }],
      [800000, { acceleration: 4, reactions: 4 }],
      [1300000, { acceleration: 6, reactions: 6 }],
    ],
  },
  {
    name: 'Balance Discs',
    line: 'FWD',
    levels: [
      [200000, { balance: 2, strength: 2 }],
      [600000, { balance: 3, strength: 3 }],
      [1100000, { balance: 5, strength: 5 }],
    ],
  },
  {
    name: 'Assistant Video Analyst',
    line: 'FWD',
    levels: [
      [300000, { dribbling: 3, shortPass: 3 }],
      [800000, { dribbling: 4, shortPass: 4 }],
      [1300000, { dribbling: 6, shortPass: 6 }],
    ],
  },
  {
    name: 'Weighted Vest',
    line: 'FWD',
    levels: [
      [100000, { jumping: 2, volleys: 2 }],
      [400000, { jumping: 3, volleys: 3 }],
      [1000000, { jumping: 4, volleys: 4 }],
    ],
  },
  {
    name: 'Sprint Track',
    line: 'FWD',
    levels: [
      [300000, { sprintSpeed: 3, ballControl: 3 }],
      [800000, { sprintSpeed: 4, ballControl: 4 }],
      [1300000, { sprintSpeed: 6, ballControl: 6 }],
    ],
  },
  {
    name: 'Assistant Yoga Instructor',
    line: 'FWD',
    levels: [
      [300000, { balance: 3, agility: 3 }],
      [800000, { balance: 4, agility: 4 }],
      [1300000, { balance: 6, agility: 6 }],
    ],
  },
  {
    name: 'AI Finishing Net',
    line: 'FWD',
    levels: [
      [300000, { finishing: 3, curve: 3 }],
      [800000, { finishing: 4, curve: 4 }],
      [1300000, { finishing: 6, curve: 6 }],
    ],
  },
  {
    name: 'Assistant Physiotherapist',
    line: 'FWD',
    levels: [
      [100000, { aggression: 2, interceptions: 2 }],
      [400000, { aggression: 3, interceptions: 3 }],
      [1000000, { aggression: 4, interceptions: 4 }],
    ],
  },
  {
    name: 'AI Scout',
    line: 'FWD',
    levels: [
      [100000, { attPosition: 2, defAware: 2 }],
      [400000, { attPosition: 3, defAware: 3 }],
      [1000000, { attPosition: 4, defAware: 4 }],
    ],
  },
];

/** Presupuesto por nivel de reputación (1 a 10), de la misma fuente. */
export const REPUTATION_BUDGETS = [1000000, 1100000, 1200000, 1300000, 1500000, 1700000, 1900000, 2100000, 2300000, 2500000];
