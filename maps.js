// The maps: the training gym and the giant tree, and the cliffs you can buy. This file knows what is different between them.
// They are climbed in the same way, on something round that never ends. Only El Capitan has one side and a top (cap.js):
//   tree.js plans the tree, cliff.js plans the cliffs and the gym, and both use the same kinds of places.

const MAPS = [
  { id: "gym", name: "Training gym", price: 0, radius: 260, wander: 0, words: "One giant gym. Floor above floor.", text: "A place to practise, with colourful holds all the way around. A fall takes you back to the last platform. No coins or chests here." },
  { id: "tree", name: "Giant tree", price: 0, radius: 150, wander: 1, words: "One giant tree. No top.", text: "Holds, vines and ladders all the way around." },
  { id: "cliff", name: "Goat cliff", price: 200, diamonds: true, radius: 560, wander: 0.6, words: "One giant cliff. Mind the goats.", text: "Rock holds and ledges all the way around. Goats knock you off their rocks, unless you stop the arrow on the red." },
  { id: "sea", name: "Shark cliff", price: 300, diamonds: true, radius: 560, wander: 0.6, words: "One giant cliff in the sea. Mind the shark.", text: "Layers and pillars of rock all the way around, with the sea below. Fall, and a great white shark eats you." },
  { id: "snow", name: "Snowy mountain", price: 400, diamonds: true, threes: 10, radius: 560, wander: 0.6, words: "Stay warm! Glowing coins ×3", text: "Ice holds and long sheets of ice, climbed with ice picks. You lose warmth, and get it back at the igloos, which have a campfire inside. You need a jacket or fleece, snow pants, goggles and snow boots. The boots are only for this map. Fall, and a snow leopard drags you away." },
  { id: "cap", name: "El Capitan", price: 500, radius: 2200, wander: 0, words: "900 metres. One way up.", text: "The famous big wall in Yosemite. Follow the real Freerider route, from the slabs to the Monster Offwidth and the Boulder Problem. It has a top, but it is very hard to get there. There are no coins on the way, but you get 200 for reaching the top. Every fall goes all the way to the bottom." },
];
const TREE = MAPS.find((m) => m.id === "tree");   // the map everyone starts with
let map = TREE;
// On a map with "threes", one of so many coins is worth 3. All others are worth 1
const coinWorth = (n) => (map.threes && n % map.threes === Math.floor(map.threes / 2) ? 3 : 1);
const onCliff = () => map.id === "cliff", onSea = () => map.id === "sea", onSnow = () => map.id === "snow", onGym = () => map.id === "gym", onCap = () => map.id === "cap";
const onRock = () => map.id !== "tree";   // the cliffs, the mountain and the gym are planned and climbed in the same way

let R = map.radius;            // how far the tree or the cliff comes out from its middle
let PLATFORM_RAD = R + 92;     // and how far its platforms or ledges do

function useMap(id) {
  map = MAPS.find((m) => m.id === id && canClimb(id)) || TREE;
  R = map.radius;
  PLATFORM_RAD = R + 92;
}
