// Emberwick tuning: eight hedges that grow, darken and braid as you go.
export const LEVELS = [
  { name: 'First Hedge',    cols: 15, rows: 11, shards: 2, flasks: 2, portals: 0, braid: 0.04, sight: 4.6, oil: 100 },
  { name: 'Bramble Rows',   cols: 17, rows: 12, shards: 2, flasks: 2, portals: 0, braid: 0.07, sight: 4.4, oil: 100 },
  { name: 'Moon-Gate Walk', cols: 19, rows: 13, shards: 3, flasks: 3, portals: 1, braid: 0.09, sight: 4.2, oil: 105 },
  { name: 'The Long Dusk',  cols: 21, rows: 14, shards: 3, flasks: 3, portals: 1, braid: 0.11, sight: 4.0, oil: 110 },
  { name: 'Thorn Cathedral',cols: 23, rows: 15, shards: 4, flasks: 3, portals: 1, braid: 0.13, sight: 3.8, oil: 115 },
  { name: 'Gloaming Deep',  cols: 25, rows: 16, shards: 4, flasks: 4, portals: 2, braid: 0.15, sight: 3.6, oil: 120 },
  { name: 'Widow’s Lattice',cols: 27, rows: 17, shards: 5, flasks: 4, portals: 2, braid: 0.17, sight: 3.4, oil: 125 },
  { name: 'The Last Wick',  cols: 29, rows: 18, shards: 5, flasks: 5, portals: 2, braid: 0.19, sight: 3.2, oil: 130 },
];

export const PALETTE = {
  floorA: '#17333d', floorB: '#14303a', floorSeen: '#1d4250',
  hedge: '#1e6b4f', hedgeDark: '#14452f', hedgeLeaf: '#3fae72',
  trail: 'rgba(255,205,110,0.30)', fog: 'rgba(5,14,20,',
  gold: '#ffd98a', ember: '#ff8a4c', oilBlue: '#6ec6ff', moon: '#c792ff',
};

export const OIL_PER_STEP = 0.55;   // walking burns lantern oil
export const OIL_PER_DASH = 1.5;    // dashing burns more
export const OIL_FLASK = 38;        // one flask refills this much
export const HINT_PENALTY_SEC = 5;  // a hint sparkle costs time, not oil
export const MOVE_MS = 118;         // one cell of travel
export const DASH_MS = 62;
