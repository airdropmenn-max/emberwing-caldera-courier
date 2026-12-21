// EMBERWING mission book: nine courier legs, three liveries, eighteen feats.
// Every number the HUD and README quote comes from these tables, so the depth
// chips on screen are always the depth the game actually ships.

export const GAME_TITLE = 'EMBERWING';
export const GAME_TAGLINE = 'Volcanic caldera updraft courier at dawn';

export const SKINS = [
  { id: 'ember', name: 'Ember Orange', hull: '#ff7a26', hullDark: '#c24e0e', wing: '#ffb03a', accent: '#0e7c86', stripe: '#fff3df', tail: '#0e7c86' },
  { id: 'teal', name: 'Caldera Teal', hull: '#12a3a8', hullDark: '#0a6b74', wing: '#7fe3d8', accent: '#ff7a26', stripe: '#fff7e6', tail: '#ff7a26' },
  { id: 'ash', name: 'Ash White', hull: '#f2ead9', hullDark: '#b8ab90', wing: '#ffffff', accent: '#d63c2a', stripe: '#27324a', tail: '#d63c2a' },
];

// Leg kinds: ring (thread the gold gate), cargo (drop a crate on the bullseye),
// thermal (climb inside an updraft column), landing (grease the pontoon strip).
export const LEGS = [
  { kind: 'ring', name: 'Dawn Gate', brief: 'Thread the gold ring over the lake', x: 0, y: 178, z: 90, radius: 46, par: 45 },
  { kind: 'cargo', name: 'Sulfur Village Drop', brief: 'Drop the crate on the village bullseye', x: 965, y: 26, z: -90, radius: 85, par: 75 },
  { kind: 'ring', name: 'Lava Bend', brief: 'Bank through the ring at the lava bend', x: 610, y: 238, z: -600, radius: 44, par: 70 },
  { kind: 'thermal', name: 'Ride the Updraft', brief: 'Climb 120 m inside a glowing thermal column', x: 470, y: 260, z: -430, radius: 150, climb: 120, par: 80 },
  { kind: 'cargo', name: 'Pine Shore Post', brief: 'Deliver medicine to Pine Shore — mind the stall', x: -965, y: 30, z: 210, radius: 85, par: 85 },
  { kind: 'ring', name: 'Crater Crown', brief: 'Crown the smoking cone through its ring', x: -385, y: 318, z: -525, radius: 42, par: 75 },
  { kind: 'cargo', name: 'Ember Dock Mail', brief: 'Last crate to Ember Dock on the south shore', x: 255, y: 24, z: 1005, radius: 85, par: 85 },
  { kind: 'ring', name: 'Sunrise Slalom', brief: 'Low and fast: the sunrise ring over open water', x: -170, y: 150, z: 430, radius: 40, par: 70 },
  { kind: 'landing', name: 'Pontoon Greaser', brief: 'Land on the pontoon strip — slow, flat, centred', x: 185, y: 4, z: 90, radius: 130, par: 90 },
];

export const VILLAGES = [
  { name: 'Sulfur Village', x: 985, z: -90, houses: 14, hue: '#e8b04b' },
  { name: 'Pine Shore', x: -985, z: 210, houses: 12, hue: '#7fc98a' },
  { name: 'Ember Dock', x: 255, z: 1025, houses: 16, hue: '#ff9a5c' },
  { name: 'Ashfall Hamlet', x: -640, z: -830, houses: 10, hue: '#c9b8e8' },
  { name: 'North Jetty', x: 120, z: -1010, houses: 11, hue: '#8fd0e8' },
  { name: 'Lavawatch', x: 880, z: -560, houses: 9, hue: '#ff7a6b' },
];

// Thermals rise off the lava river and the crater: free lift, no fuel burned.
export const THERMALS = [
  { x: 470, z: -430, radius: 150, lift: 9.5 },
  { x: -385, z: -525, radius: 130, lift: 11 },
  { x: 720, z: -760, radius: 120, lift: 8 },
  { x: -120, z: 760, radius: 115, lift: 6.5 },
  { x: 60, z: -760, radius: 110, lift: 7 },
];

export const FEATS = [
  { id: 'first-ring', name: 'First Gold', how: 'Thread your first ring' },
  { id: 'dead-centre', name: 'Dead Centre', how: 'Pass within 12 m of a ring centre' },
  { id: 'bullseye', name: 'Bullseye Post', how: 'Land a crate within 25 m of the mark' },
  { id: 'thermal-rider', name: 'Thermal Rider', how: 'Gain 100 m in one thermal' },
  { id: 'stall-recovery', name: 'Stall Whisperer', how: 'Recover from a full stall' },
  { id: 'lake-skim', name: 'Lake Skimmer', how: 'Fly under 12 m over the lake at speed' },
  { id: 'lava-skim', name: 'Lava Skimmer', how: 'Skim within 40 m of the lava river' },
  { id: 'greaser', name: 'Greaser', how: 'Earn an S-grade pontoon landing' },
  { id: 'pontoon', name: 'Pontoon Pilot', how: 'Touch down on the pontoon strip' },
  { id: 'water-landing', name: 'Floatplane Heart', how: 'Land on the lake itself' },
  { id: 'speed-demon', name: 'Speed Demon', how: 'Reach 215 kt' },
  { id: 'high-alt', name: 'Caldera Crown', how: 'Climb above 780 m' },
  { id: 'knife-edge', name: 'Knife Edge', how: 'Bank past 48 degrees' },
  { id: 'all-cargo', name: 'Postmaster', how: 'Deliver all three crates' },
  { id: 'all-rings', name: 'Ringmaster', how: 'Thread all four rings' },
  { id: 'new-skin', name: 'Fresh Paint', how: 'Change livery with C' },
  { id: 'untouched', name: 'Untouched Hull', how: 'Finish all 9 legs with hull at 100%' },
  { id: 'dawn-courier', name: 'Dawn Courier', how: 'Complete all 9 legs' },
];

export const PONTOON = { x: 185, zMin: -160, zMax: 340, halfWidth: 30, deckY: 3 };
export const LAKE_RADIUS = 905;
export const STALL_KT = 62;
export const CRUISE_KT = 148;

export function depthChips() {
  return `${LEGS.length} LEGS · ${SKINS.length} SKINS · ${FEATS.length} FEATS · ${VILLAGES.length} VILLAGES · ${THERMALS.length} THERMALS`;
}
