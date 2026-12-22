// The game has no sounds for now. The other files still say when a sound could play, such as sound.grab()
// or sound.splat(), so that real recordings can be added here later. Until then, every sound does nothing.

const sound = new Proxy({}, { get: () => () => {} });
