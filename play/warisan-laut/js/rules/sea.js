// The map: areas, islands and today's fishing spots.
export const SIGNS = ["gelembung", "lompat", "burung"];

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function areaAt(y, config) {
  const fromHome = config.harbour.y - y;
  return config.areas.find((area) => fromHome < area.to) ?? config.areas.at(-1);
}

export function spotAt(spots, place, config) {
  return spots.find((spot) => spot.stock > 0 && distance(spot, place) <= config.spots.radius) ?? null;
}

// New spots every morning, so every day is a small treasure hunt.
export function makeSpots(config, random) {
  const spots = [];
  for (const area of config.areas) {
    for (let i = 0; i < area.spots; i++) {
      const isNearHome = area.id === "pantai" && i < 3; // the free gas must always reach some fish
      const place = findPlace(area, isNearHome, spots, config, random);
      if (!place) continue;
      const { minStock, maxStock } = config.spots;
      spots.push({
        id: `${area.id}-${i}`,
        ...place,
        sign: SIGNS[i % SIGNS.length], // every area has every sign
        stock: minStock + Math.floor(random() * (maxStock - minStock + 1)),
      });
    }
  }
  return spots;
}

function findPlace(area, isNearHome, spots, config, random) {
  const { harbour, world, islands } = config;
  const rules = config.spots;
  // Try random places until one is free. The limit makes sure we can never get stuck here.
  for (let attempt = 0; attempt < 300; attempt++) {
    const place = isNearHome
      ? { x: harbour.x - 110 + random() * 220, y: harbour.y - 80 - random() * 115 }
      : { x: 40 + random() * (world.width - 80), y: harbour.y - area.from - 25 - random() * (area.to - area.from - 50) };
    place.x = Math.round(place.x);
    place.y = Math.round(place.y);
    const isFree =
      distance(place, harbour) > harbour.radius + rules.radius &&
      islands.every((island) => distance(place, island) > island.radius + rules.islandGap) &&
      spots.every((spot) => distance(place, spot) > rules.minGap);
    if (isFree) return place;
  }
  return null;
}
