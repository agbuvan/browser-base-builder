/**
 * Industrial earthy palette — Factorio-adjacent read without copying assets.
 * Avoids purple/neon AI-default looks; tuned for phone-scale readability.
 */
export const P = {
  // Terrain
  grassDeep: '#2f5a28',
  grassMid: '#3f6e34',
  grassLite: '#4f8340',
  grassHi: '#5e944c',
  dirtDeep: '#4a3420',
  dirtMid: '#6a4a2c',
  dirtLite: '#7d5a38',
  dirtHi: '#8f6a44',
  waterDeep: '#1a4568',
  waterMid: '#246088',
  waterLite: '#2f76a0',
  waterFoam: '#4a9ab8',

  // Structure / metal
  metalDark: '#2a2e32',
  metal: '#4a5058',
  metalLite: '#6a727c',
  metalHi: '#8a949e',
  rust: '#8a4a28',
  outline: '#141618',
  shadow: '#0c0e10',

  // Belt yellow
  beltDark: '#8a7018',
  belt: '#c9a428',
  beltLite: '#e0c040',
  beltHi: '#f0d860',
  beltRail: '#3a3e44',

  // Ores / items
  ironDeep: '#3a5060',
  iron: '#6a8aa0',
  ironHi: '#9ab8c8',
  copperDeep: '#6a3018',
  copper: '#b86830',
  copperHi: '#e09050',
  coalDeep: '#121214',
  coal: '#2a2a2e',
  coalHi: '#4a4a52',
  stoneDeep: '#5a5648',
  stone: '#8a8678',
  stoneHi: '#b0aa98',
  plateIron: '#b0c8d8',
  plateCopper: '#d89858',

  // Buildings
  woodDeep: '#4a2e14',
  wood: '#7a4e28',
  woodLite: '#9a6838',
  furnaceBrick: '#7a6a58',
  furnaceBrickLite: '#968872',
  furnaceDark: '#3a342c',
  fireDeep: '#c04010',
  fireMid: '#e07020',
  fireHi: '#f0c040',
  drillBody: '#5a6068',
  drillBodyLite: '#7a828c',
  drillBit: '#c8d0d8',
  inserterArm: '#d4a040',
  inserterJoint: '#e8c060',
  assemblerBody: '#3a5868',
  assemblerLite: '#5a7888',
  assemblerAccent: '#c8a040',
  poleWood: '#6a4a28',
  poleWire: '#c8a878',
  boilerBody: '#4a4848',
  boilerLite: '#6a6868',
  engineBody: '#3a4a58',
  engineLite: '#5a6a78',
  labBody: '#385868',
  labGlass: '#70b8c8',
  scienceRed: '#c83030',
  circuitGreen: '#38a048',
  gear: '#9098a0',
  cable: '#d87838',
} as const;

export type PaletteColor = (typeof P)[keyof typeof P];
