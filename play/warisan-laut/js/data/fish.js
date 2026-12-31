// All 24 fish. To add one: copy a line, give it a new id, and add a picture fish/<id>.svg.
//
// area      where it lives (see AREAS in config.js)
// times     when it bites:     "pagi", "siang", "malam"
// seasons   which season:      "kemarau" (dry), "hujan" (wet)
// weather   which weather:     "cerah" (clear), "hujan" (rain)
// sign      the hint it likes: "gelembung" (bubbles), "lompat" (jumping fish), "burung" (birds)
// chance    how common it is compared with the others (100 = very common, 3 = very rare)
// difficulty 0 to 100, how wild it is in the minigame
// style     how it moves in the minigame (see minigame.js)
// price     in rupiah, for a normal fish. size is [smallest, biggest] in cm
const ALL_DAY = ["pagi", "siang", "malam"];
const DAYLIGHT = ["pagi", "siang"];
const DARK = ["malam"];
const YEAR = ["kemarau", "hujan"];
const DRY = ["kemarau"];
const WET = ["hujan"];
const ANY = ["cerah", "hujan"];
const CLEAR = ["cerah"];
const RAIN = ["hujan"];

function fish(id, name, area, times, seasons, weather, sign, chance, difficulty, style, price, size, shadow, fact) {
  return { id, name, area, times, seasons, weather, sign, chance, difficulty, style, price, size, shadow, fact };
}

export const FISH = [
  // Pantai: easy fish for the first days
  fish("teri", "Teri", "pantai", ALL_DAY, YEAR, ANY, "gelembung", 100, 5, "smooth", 3000, [4, 10], "small", "Kecil, tapi enak untuk sambal."),
  fish("belanak", "Belanak", "pantai", DAYLIGHT, YEAR, ANY, "lompat", 80, 12, "mixed", 7000, [15, 40], "small", "Suka melompat di air dangkal."),
  fish("kembung", "Kembung", "pantai", ALL_DAY, YEAR, ANY, "lompat", 70, 18, "smooth", 9000, [15, 30], "small", "Ikan favorit di pasar pagi."),
  fish("selar", "Selar", "pantai", DARK, YEAR, ANY, "gelembung", 60, 22, "mixed", 11000, [15, 28], "small", "Ada garis kuning di badannya."),
  fish("bandeng", "Bandeng", "pantai", ["pagi"], WET, ANY, "gelembung", 40, 30, "floater", 18000, [30, 90], "medium", "Durinya banyak, rasanya juara."),
  fish("pari", "Pari Totol Biru", "pantai", ["siang", "malam"], DRY, ANY, "burung", 22, 38, "sinker", 30000, [30, 80], "ray", "Totol birunya tanda bahaya: ekornya beracun."),

  // Karang: colourful fish around the reef
  fish("ekor-kuning", "Ekor Kuning", "karang", DAYLIGHT, YEAR, ANY, "gelembung", 80, 28, "smooth", 20000, [20, 45], "small", "Berenang beramai-ramai di atas karang."),
  fish("badut", "Ikan Badut", "karang", DAYLIGHT, YEAR, CLEAR, "gelembung", 40, 34, "dart", 28000, [6, 14], "small", "Rumahnya di dalam anemon."),
  fish("baronang", "Baronang", "karang", ALL_DAY, YEAR, ANY, "lompat", 70, 35, "mixed", 26000, [20, 45], "medium", "Awas, duri siripnya tajam."),
  fish("kakatua", "Ikan Kakatua", "karang", ["siang"], DRY, ANY, "burung", 35, 42, "floater", 38000, [30, 70], "medium", "Memakan karang dan mengeluarkan pasir putih."),
  fish("kakap-merah", "Kakap Merah", "karang", ["pagi", "malam"], YEAR, ANY, "burung", 45, 46, "sinker", 45000, [30, 90], "medium", "Paling enak dibakar."),
  fish("kerapu", "Kerapu Macan", "karang", ALL_DAY, WET, RAIN, "gelembung", 28, 52, "sinker", 65000, [40, 110], "big", "Diam di gua, lalu menyergap."),

  // Laut lepas: fast fish of the open sea
  fish("tongkol", "Tongkol", "lepas", ALL_DAY, YEAR, ANY, "lompat", 85, 45, "smooth", 42000, [35, 70], "medium", "Perenang cepat yang tidak pernah berhenti."),
  fish("cakalang", "Cakalang", "lepas", DAYLIGHT, YEAR, ANY, "burung", 70, 50, "mixed", 52000, [40, 90], "medium", "Bahan cakalang fufu dari Manado."),
  fish("tenggiri", "Tenggiri", "lepas", ["pagi", "malam"], WET, ANY, "gelembung", 50, 56, "dart", 75000, [50, 150], "big", "Bahan utama pempek."),
  fish("lemadang", "Lemadang", "lepas", ["siang"], DRY, ANY, "lompat", 40, 60, "floater", 90000, [60, 160], "big", "Warnanya berubah saat keluar dari air."),
  fish("tuna", "Tuna Sirip Kuning", "lepas", DAYLIGHT, YEAR, CLEAR, "burung", 26, 68, "mixed", 150000, [70, 200], "big", "Bisa berenang lebih cepat dari perahumu."),
  fish("layaran", "Ikan Layaran", "lepas", ["siang"], YEAR, CLEAR, "burung", 12, 76, "dart", 240000, [150, 300], "big", "Salah satu ikan tercepat di dunia."),

  // Laut dalam: strange and valuable fish
  fish("cumi", "Cumi-Cumi", "dalam", ALL_DAY, YEAR, ANY, "gelembung", 85, 50, "floater", 60000, [20, 60], "squid", "Bukan ikan, tapi tetap masuk koleksi."),
  fish("bawal", "Bawal Hitam", "dalam", DAYLIGHT, YEAR, ANY, "lompat", 65, 58, "mixed", 85000, [25, 60], "medium", "Badannya pipih seperti piring."),
  fish("gindara", "Gindara", "dalam", DARK, YEAR, ANY, "gelembung", 40, 66, "sinker", 140000, [60, 200], "big", "Matanya menyala hijau di malam hari."),
  fish("lentera", "Ikan Lentera", "dalam", DARK, YEAR, ANY, "gelembung", 22, 74, "dart", 220000, [20, 80], "medium", "Membawa lampu sendiri di laut yang gelap."),
  fish("marlin", "Marlin Biru", "dalam", DAYLIGHT, YEAR, ANY, "burung", 14, 84, "mixed", 400000, [200, 450], "big", "Mimpi setiap pemancing."),
  // Coelacanths are protected in Indonesia, so the game lets it go and pays a reward instead.
  { ...fish("raja-laut", "Ikan Raja Laut", "dalam", DARK, WET, RAIN, "burung", 5, 92, "sinker", 1000000, [100, 180], "big", "Ikan purba yang dilindungi. Difoto, lalu dilepas lagi."), isProtected: true },
];

export const FISH_BY_ID = Object.fromEntries(FISH.map((one) => [one.id, one]));
