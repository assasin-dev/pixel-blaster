// Level table. count = enemies to spawn, rate = avg seconds between spawns,
// mix = relative weights of enemy types, speed = enemy speed multiplier.
const LEVELS = [
  { name: 'THE YARD',      count: 10, rate: 1.3,  mix: { grunt: 1 },                          speed: 1.0 },
  { name: 'THE ROAD',      count: 16, rate: 1.05, mix: { grunt: 3, runner: 1 },               speed: 1.05 },
  { name: 'DARK WOODS',    count: 22, rate: 0.85, mix: { grunt: 3, runner: 2 },               speed: 1.1 },
  { name: 'THE CRYPT',     count: 26, rate: 0.75, mix: { grunt: 3, runner: 2, brute: 1 },     speed: 1.15 },
  { name: 'FINAL STAND',   count: 34, rate: 0.6,  mix: { grunt: 3, runner: 3, brute: 2 },     speed: 1.2 },
];
