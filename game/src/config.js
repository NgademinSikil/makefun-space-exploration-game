// Tuning and layout constants for Astral Charter. One place holds every number the
// other files share, so balancing the game never means hunting through the code.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1800;
export const SECTOR_SEED = 20261204;
export const STEP = 1 / 60;
export const MISSION_SECONDS = 360;
export const FUEL_MAX = 100;
export const THRUST_ACCEL = 300;
export const SHIP_MAX_SPEED = 340;
export const SHIP_DRAG = 0.35;
export const THRUST_FUEL_PER_SECOND = 5;
export const HAZARD_FUEL_PER_SECOND = 2;
export const SCAN_RANGE = 650;
export const SCAN_COOLDOWN = 1.2;
export const DOCK_RANGE = 34;
export const DOCK_MAX_SPEED = 130;
export const ORE_SELL_PRICE = 3;

// Clickable buttons on the navigation panel (screen coordinates, 1280x720).
export const SCAN_BUTTON = { x: 916, y: 664, w: 150, h: 30 };
export const SOUND_BUTTON = { x: 1082, y: 664, w: 150, h: 30 };
