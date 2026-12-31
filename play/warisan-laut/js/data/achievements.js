import { FISH } from "./fish.js";

// `progress` returns [how much you have, how much you need]. `prize` is in rupiah.
const caughtKinds = (save, area) => FISH.filter((fish) => (!area || fish.area === area) && save.collection[fish.id]).length;
const kindsIn = (area) => FISH.filter((fish) => fish.area === area).length;
const upgradeSum = (save) => Object.values(save.upgrades).reduce((sum, level) => sum + level, 0);
const bestQuality = (save) => Math.max(0, ...Object.values(save.collection).map((entry) => entry.quality));

export const ACHIEVEMENTS = [
  { id: "first-fish", name: "Tarikan Pertama", text: "Tangkap 1 ikan", prize: 5000, progress: (s) => [s.stats.caught, 1] },
  { id: "fish-50", name: "Tangan Dingin", text: "Tangkap 50 ikan", prize: 50000, progress: (s) => [s.stats.caught, 50] },
  { id: "fish-200", name: "Nelayan Sejati", text: "Tangkap 200 ikan", prize: 150000, progress: (s) => [s.stats.caught, 200] },
  { id: "kinds-10", name: "Kolektor", text: "Temukan 10 jenis", prize: 60000, progress: (s) => [caughtKinds(s), 10] },
  { id: "area-pantai", name: "Raja Pantai", text: "Temukan semua ikan Pantai", prize: 50000, progress: (s) => [caughtKinds(s, "pantai"), kindsIn("pantai")] },
  { id: "area-karang", name: "Sahabat Karang", text: "Temukan semua ikan Karang", prize: 100000, progress: (s) => [caughtKinds(s, "karang"), kindsIn("karang")] },
  { id: "area-lepas", name: "Penakluk Ombak", text: "Temukan semua ikan Laut Lepas", prize: 250000, progress: (s) => [caughtKinds(s, "lepas"), kindsIn("lepas")] },
  { id: "area-dalam", name: "Rahasia Laut Dalam", text: "Temukan semua ikan Laut Dalam", prize: 500000, progress: (s) => [caughtKinds(s, "dalam"), kindsIn("dalam")] },
  { id: "all-fish", name: "Warisan Laut", text: "Temukan semua ikan", prize: 1000000, progress: (s) => [caughtKinds(s), FISH.length] },
  { id: "perfect-10", name: "Tanpa Cela", text: "10 tangkapan sempurna", prize: 75000, progress: (s) => [s.stats.perfect, 10] },
  { id: "star-3", name: "Bintang Ungu", text: "Tangkap ikan bintang 3", prize: 50000, progress: (s) => [bestQuality(s), 3] },
  { id: "treasure-5", name: "Pemburu Harta", text: "Buka 5 peti harta", prize: 100000, progress: (s) => [s.stats.treasures, 5] },
  { id: "night-10", name: "Burung Malam", text: "Tangkap 10 ikan malam hari", prize: 60000, progress: (s) => [s.stats.atNight, 10] },
  { id: "rain-10", name: "Tahan Hujan", text: "Tangkap 10 ikan saat hujan", prize: 60000, progress: (s) => [s.stats.inRain, 10] },
  { id: "storm-1", name: "Lolos dari Badai", text: "Pulang dengan selamat dari badai", prize: 75000, progress: (s) => [s.stats.storms, 1] },
  { id: "whirl-1", name: "Lawan Arus", text: "Lolos dari pusaran air", prize: 75000, progress: (s) => [s.stats.whirls, 1] },
  { id: "ship-1", name: "Minggir Dulu!", text: "Selamat dari kapal besar", prize: 75000, progress: (s) => [s.stats.ships, 1] },
  { id: "squid-1", name: "Bukan Umpan", text: "Kabur dari cumi raksasa", prize: 100000, progress: (s) => [s.stats.squids, 1] },
  { id: "leak-1", name: "Tukang Timba", text: "Pulang dengan perahu bocor", prize: 75000, progress: (s) => [s.stats.leaks, 1] },
  { id: "elder-1", name: "Umur Panjang", text: "Seorang nelayan menua dengan tenang", prize: 100000, progress: (s) => [s.stats.elders, 1] },
  { id: "earned-1m", name: "Juragan Ikan", text: "Dapatkan Rp1.000.000", prize: 100000, progress: (s) => [s.stats.earned, 1000000] },
  { id: "upgrades-12", name: "Kapal Impian", text: "Beli semua peningkatan", prize: 250000, progress: (s) => [upgradeSum(s), 12] },
  { id: "day-30", name: "Sebulan Melaut", text: "Sampai hari ke-30", prize: 150000, progress: (s) => [s.day, 30] },
];
