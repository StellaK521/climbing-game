// The maps: the giant tree, and the cliffs you can buy. This file knows what is different between them.
// Both are climbed in the same way, on something round that never ends:
//   tree.js plans the tree, cliff.js plans the cliffs, and both use the same kinds of places.

const MAPS = [
  { id: "tree", name: "Giant tree", price: 0, radius: 150, wander: 1, words: "One giant tree. No top.", text: "Holds, vines and ladders all the way around." },
  { id: "cliff", name: "Goat cliff", price: 200, radius: 560, wander: 0.6, words: "One giant cliff. Mind the goats.", text: "Rock holds and ledges all the way around. Goats knock you off their rocks, unless you stop the arrow on the red." },
  { id: "sea", name: "Shark cliff", price: 300, radius: 560, wander: 0.6, words: "One giant cliff in the sea. Mind the shark.", text: "Layers and pillars of rock all the way around, with the sea below. Fall, and a great white shark eats you." },
  { id: "snow", name: "Snowy mountain", price: 400, coins: 3, radius: 560, wander: 0.6, words: "Stay warm! Coins ×3", text: "Ice holds and long sheets of ice, climbed with ice picks. You lose warmth, and get it back at the igloos, which have a campfire inside. You need a jacket or fleece, snow pants, goggles and snow boots. Fall, and a snow leopard drags you away." },
];
// The climbing gym is still being made, so it is not among the maps yet, and only the tutorial goes there.
// Adding ?gym to the address of the game is for trying it.
const GYM_TRIAL = new URLSearchParams(location.search).has("gym");
const GYM_MAP = { id: "gym", name: "Climbing gym", price: 0, radius: 260, wander: 0, words: "One giant gym. Floor above floor.", text: "Plywood walls with colourful holds all the way around, and padded ledges to rest on." };
if (GYM_TRIAL) MAPS.splice(1, 0, GYM_MAP);
let map = MAPS[0];
const coinWorth = () => map.coins || 1;   // how much one coin of this map is worth
const onCliff = () => map.id === "cliff", onSea = () => map.id === "sea", onSnow = () => map.id === "snow", onGym = () => map.id === "gym";
const onRock = () => map.id !== "tree";   // the cliffs, the mountain and the gym are planned and climbed in the same way

let R = map.radius;            // how far the tree or the cliff comes out from its middle
let PLATFORM_RAD = R + 92;     // and how far its platforms or ledges do

function useMap(id) {
  map = id === "gym" ? GYM_MAP : MAPS.find((m) => m.id === id && canClimb(id)) || MAPS[0];
  R = map.radius;
  PLATFORM_RAD = R + 92;
}
