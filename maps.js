// The maps: the giant tree, and the cliff you can buy. This file knows what is different between them.
// Both are climbed in the same way, on something round that never ends:
//   tree.js plans the tree, cliff.js plans the cliff, and both use the same kinds of places.

const MAPS = [
  { id: "tree", name: "Giant tree", price: 0, radius: 150, wander: 1, words: "One giant tree. No top.", text: "Holds, vines and ladders all the way around." },
  { id: "cliff", name: "Goat cliff", price: 200, radius: 560, wander: 0.6, words: "One giant cliff. Mind the goats.", text: "Rock holds and ledges all the way around. Goats knock you off their rocks, unless you stop the arrow on the red." },
];
let map = MAPS[0];
const onCliff = () => map.id === "cliff";

let R = map.radius;            // how far the tree or the cliff comes out from its middle
let PLATFORM_RAD = R + 92;     // and how far its platforms or ledges do

function useMap(id) {
  map = MAPS.find((m) => m.id === id && save.maps.includes(id)) || MAPS[0];
  R = map.radius;
  PLATFORM_RAD = R + 92;
}
