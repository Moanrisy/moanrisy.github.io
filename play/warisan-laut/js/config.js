// Every important number lives here. Change one, save, and reload to feel the difference.
// Distances are in game pixels: the screen is 180 of them wide. Prices are in rupiah.
export const CONFIG = {
  screenWidth: 180, // the height depends on the phone, see stage.js

  // The sea. y gets SMALLER as you sail away from home, because the top of a screen is y = 0.
  world: { width: 620, height: 1700 },
  harbour: { x: 310, y: 1590, radius: 45 }, // inside this circle you can dock, and never run dry
  shoreY: 1606, // the boat cannot go lower than this

  // "from" and "to" are distances from home, measured straight up the map.
  areas: [
    { id: "pantai", name: "Pantai", from: 0, to: 330, spots: 6 },
    { id: "karang", name: "Karang", from: 330, to: 680, spots: 6 },
    { id: "lepas", name: "Laut Lepas", from: 680, to: 1080, spots: 6 },
    { id: "dalam", name: "Laut Dalam", from: 1080, to: 1560, spots: 6 },
  ],

  // Islands never move, so you slowly learn the map. The radius is the part you cannot sail through.
  islands: [
    { x: 150, y: 1430, kind: "small", radius: 17 },
    { x: 480, y: 1390, kind: "medium", radius: 26 },
    { x: 70, y: 1250, kind: "rock", radius: 8 },
    { x: 330, y: 1180, kind: "rock", radius: 8 },
    { x: 215, y: 1090, kind: "medium", radius: 26 },
    { x: 540, y: 1080, kind: "small", radius: 17 },
    { x: 420, y: 960, kind: "rock", radius: 8 },
    { x: 105, y: 900, kind: "large", radius: 37 },
    { x: 470, y: 760, kind: "medium", radius: 26 },
    { x: 260, y: 690, kind: "rock", radius: 8 },
    { x: 560, y: 560, kind: "rock", radius: 8 },
    { x: 180, y: 480, kind: "small", radius: 17 },
    { x: 400, y: 330, kind: "large", radius: 37 },
    { x: 120, y: 190, kind: "rock", radius: 8 },
  ],

  boat: { radius: 7, stopDistance: 3 },

  // You hold a finger BEHIND the boat, and it sails away from it.
  steering: {
    deadZone: 6, // closer to the middle of the boat than this, it just goes straight on
    ahead: 100, // how far in front of the boat it aims
    turnSpeed: 2.4, // how fast the boat turns, in radians per second. Half a circle is 3.14, so that takes 1.3 seconds
    slowestTurn: 0.25, // in a sharp turn the boat slows down to this part of its speed, so it does not need much room
  },

  // One unit of gas moves the boat one pixel. 100 units are shown as 1 liter.
  gas: {
    freeEachMorning: 600, // enough to visit the beach and come back
    pricePerLiter: 2000,
    unitsPerLiter: 100,
    detour: 1.06, // a little extra, because nobody sails a perfectly straight line
    warnSeconds: 2, // the first warning comes this long before the last safe moment
    lastChance: 12, // gas left over when the boat stops by itself at the last safe moment
    turnSeconds: 0.5, // extra gas left over, in seconds of sailing, because turning around takes a longer way
  },

  // The four numbers are: what you start with, then upgrade 1, 2 and 3.
  upgrades: {
    rod: { values: [0.29, 0.34, 0.39, 0.44], prices: [50000, 250000, 900000] }, // height of the green bar
    engine: { values: [48, 62, 78, 96], prices: [60000, 220000, 750000] }, // pixels per second
    tank: { values: [1000, 1700, 2600, 3700], prices: [70000, 300000, 600000] }, // gas it can hold
    box: { values: [8, 12, 18, 26], prices: [40000, 180000, 500000] }, // how many fish fit
  },

  // appeal: how fast fish swim to it. rare: how much more often uncommon fish come.
  // quality: extra chance of a better star.
  baits: {
    basic: { price: 1000, pack: 5, freeEachMorning: 12, appeal: 1, rare: 1, quality: 0 },
    shrimp: { price: 3000, pack: 5, freeEachMorning: 0, appeal: 1.6, rare: 1.6, quality: 0.08 },
    special: { price: 10000, pack: 5, freeEachMorning: 0, appeal: 2.2, rare: 3, quality: 0.25 },
  },
  mostBait: 99,

  spots: { radius: 26, minStock: 4, maxStock: 7, minGap: 62, islandGap: 24, signBoost: 4 },

  fishing: {
    chargeSeconds: 1.2, // hold this long for the farthest throw
    castSeconds: 0.7, // how long the hook flies
    firstDepth: 0.2, // the hook sinks to here by itself
    reelSpeed: 0.42, // how fast TURUN and NAIK move the hook (1 = the whole water)
    emptySeaRare: 0.25, // without a fishing spot, uncommon fish are this much rarer
    biteSeconds: 1.8, // how long you have to react
    treasureChance: 0.15,
    restSeconds: 0.6, // after losing a fish, a late tap must not throw the next bait away
    resultDelay: 0.7, // fast tapping must not close the catch card before you see it
  },

  // The shadows under water. Distances are parts of the longest throw, see rules/swarm.js.
  swarm: {
    atSpot: 6, // how many shadows you see at a fishing spot
    inEmptySea: 2,
    sight: 0.17, // a fish this close to the hook comes to look
    smellPerSecond: 0.12, // the sight grows by this part every second, so something always comes
    biteSpeed: 0.2,
    swimSpeed: 0.05,
    roam: 0.14,
    scatter: 0.22,
  },

  minigame: {
    lift: 1.75, // how hard holding pushes the bar up
    gravity: 1.55, // how hard it falls when you let go
    maxBarSpeed: 1.15,
    bounce: 0.35, // part of the speed that is left after hitting the bottom
    startProgress: 0.35,
    fillPerSecond: 0.18,
    // These pairs are [for the calmest fish, for the wildest fish].
    drainPerSecond: [0.17, 0.36],
    fishSpeed: [0.3, 1.3], // tracks per second
    fishReach: [0.5, 1], // how far it can swim in one move
    graceSeconds: 0.9, // at first the meter cannot drop, and "Mantap" cannot be lost: time to find the fish
    treasureSeconds: 1.3, // how long the bar must cover the chest
    step: 1 / 120, // small equal steps make the game the same on slow and fast phones
  },

  // Chances for 1, 2 and 3 stars, before the bait helps. A "Mantap" catch always adds a star.
  quality: { chances: [0.24, 0.07, 0.015], priceTimes: [1, 1.25, 1.5, 2] },

  // The clock only moves while you sail, wait or reel. After "malam" it stays night.
  // Longer than this, and most trips end before the night fish wake up.
  secondsPerTime: 40,
  daysPerSeason: 7,
  rainChance: { kemarau: 0.15, hujan: 0.6 },

  // Some trips meet a storm. It rolls down from the open sea, and you must steer home before it.
  // While it blows, the wind pushes the boat, so sailing uses no gas: one danger at a time.
  storm: {
    calmDays: 3, // the first days of every fisher are safe
    chance: { cerah: 0.06, hujan: 0.25 }, // per trip
    startsBetween: [20, 70], // seconds on the clock of the trip
    minDistance: 250, // it never starts this close to home
    headStart: 10, // seconds before it reaches a boat that does not move
    speed: 0.85, // compared with your own engine, so a good captain always wins
    nearSeconds: 4, // the last warning
    gift: 2, // golden bait for escaping
  },

  // The other dangers, see rules/dangers.js. Never two at once, and always a warning first.
  dangers: {
    calmDays: 3,
    chance: 0.24, // of a trip without a storm. Fewer really happen: each needs its own area or time
    wait: [4, 20], // seconds in the right place before the ship or the squid comes
    whirl: { radius: 72, eye: 22, pull: 34, sinkSeconds: 5 }, // the pull must stay below the slowest engine
    ship: { warnSeconds: 10, nearSeconds: 3, speed: 90, halfLength: 44, halfWidth: 13 },
    squid: { attackSeconds: 10, nearSeconds: 4 },
    leak: { bumps: 2, sinkSeconds: 30, bailSeconds: 6 },
  },

  // A fisher grows old, and one evening falls asleep forever. Nothing is lost, and the child gets a gift.
  oldAge: { days: [10, 13], greyDays: 3, gift: 50000 },

  startMoney: 10000,
  longestName: 12,
  longestFrame: 0.1, // after switching apps, pretend only this much time has passed
  autosaveSeconds: 2,

  // The online save with a family code. All times are in seconds, except where it says so.
  online: {
    groupSeconds: 4, // wait a moment, so selling and buying become one request
    restSeconds: 20, // at least this long between two requests
    firstRetry: 30, // after a failure, wait this long, then twice as long, and so on
    longestRetry: 300,
    longestWait: 10, // for an answer from the server
    lookAgainSeconds: 60, // coming back to the game after this long also checks for another phone
    mostKnown: 30, // how many unanswered copies we remember
    copies: 3, // replaced saves that stay on this phone
    choiceDelay: 0.7, // fast tapping must not choose a copy
    longestKeepalive: 20000, // characters; browsers refuse more than 64 KB
  },
};
