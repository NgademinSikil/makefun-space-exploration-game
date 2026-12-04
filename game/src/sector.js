// The sector: twelve chartable sites, a starfield and nebulae, all built from the
// fixed seed so the map is the same every flight. Sites are hand-placed so the map
// reads as a set of places worth reaching, near and far.
import { WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { makeRng } from './random.js';

export const CHARTABLE_COUNT = 12;

function site(id, name, kind, x, y, radius, color, color2, resource, amount, note, extra) {
  return {
    id, name, kind, x, y, radius, color, color2,
    resource, amount, note,
    hazard: false, hidden: false, ringed: false, scanned: false, charted: false,
    craters: [],
    ...(extra || {}),
  };
}

export function buildSector(seed) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < 320; i += 1) {
    stars.push({
      x: rng.range(0, WORLD_WIDTH),
      y: rng.range(0, WORLD_HEIGHT),
      size: rng.range(0.6, 2.2),
      twinkle: rng.range(0, Math.PI * 2),
      warm: rng.next() < 0.25,
    });
  }
  const nebulae = [];
  const nebulaColors = ['88,60,180', '40,120,160', '160,60,110', '50,90,200', '120,80,40'];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: rng.range(200, WORLD_WIDTH - 200),
      y: rng.range(200, WORLD_HEIGHT - 200),
      r: rng.range(260, 520),
      color: nebulaColors[i % nebulaColors.length],
      alpha: rng.range(0.05, 0.1),
    });
  }
  const sites = [
    site('port', 'Port Meridian', 'port', 280, 900, 46, '#37e0c8', '#0d5f56', 'REFUEL', 0,
      'Home base. Dock to refuel and sell ore.'),
    site('vellum', 'Vellum Shelf', 'ice', 700, 420, 52, '#9fd8ff', '#2b5d8a', 'ORE', 30,
      'Water-ice shelves — easy ore.'),
    site('ember', 'Ember Maw', 'lava', 1150, 300, 48, '#ff6a3d', '#7a1e00', 'ORE', 45,
      'Molten flows. Heat shielding holds — briefly.', { hazard: true }),
    site('tideglass', 'Tideglass Ocean', 'ocean', 1650, 420, 58, '#3fa7ff', '#0b3a6e', 'DATA', 25,
      'Tidal harmonics worth recording.'),
    site('rust', 'Rust Garden', 'junk', 2100, 700, 44, '#b08968', '#4a3220', 'ORE', 20,
      'Salvage-grade scrap, drifting in formation.'),
    site('orchard', 'Pale Orchard', 'bio', 2250, 1250, 50, '#7ddc7d', '#1d5c2a', 'DATA', 30,
      'Spore forests hum in chorus.'),
    site('stormvault', 'Stormvault', 'storm', 1750, 1400, 62, '#b48cff', '#3d1e70', 'DATA', 40,
      'Lightning archives — dangerous, rich.', { hazard: true }),
    site('glass', 'Glass Desert', 'desert', 1150, 1500, 54, '#e8c87a', '#7a5a1e', 'ORE', 35,
      'Silica dunes glitter like broken stars.', { ringed: true }),
    site('spire', 'Signal Spire', 'spire', 700, 1350, 30, '#ff5d8f', '#6e1030', 'DATA', 20,
      'A beacon older than the charter.'),
    site('cache', 'Fuel Cache K-9', 'cache', 1450, 900, 26, '#ffd23d', '#6e5200', 'FUEL', 60,
      'A forgotten depot, tanks still full.'),
    site('relic', 'Relic Vault', 'relic', 2350, 300, 34, '#f5f0e6', '#5a5344', 'CREDITS', 120,
      'The vault locks eat 20 seconds of your window.'),
    site('choir', 'The Hollow Choir', 'derelict', 350, 250, 40, '#8a97a8', '#2c3440', 'DATA', 60,
      'A silent ark. Its choir still sings on dead channels.', { hidden: true }),
  ];
  // A few craters per round world, fixed by the same seed, so each planet keeps its face.
  for (const s of sites) {
    if (s.kind === 'port' || s.kind === 'spire' || s.kind === 'cache' || s.kind === 'derelict') continue;
    const count = 3 + Math.floor(rng.next() * 4);
    for (let i = 0; i < count; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0, s.radius * 0.55);
      s.craters.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: rng.range(4, s.radius * 0.22) });
    }
  }
  return { stars, nebulae, sites };
}

export function visibleSites(sector) {
  return sector.sites.filter((s) => !s.hidden);
}

export function chartedCount(sector) {
  return sector.sites.filter((s) => s.charted).length;
}

export function siteById(sector, id) {
  return sector.sites.find((s) => s.id === id) || null;
}
