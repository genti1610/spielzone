// Module worker around the engine: keeps the page smooth while the computer thinks.
import { createEngine } from './search.js';

const engine = createEngine({ hashBits: 20 });
self.onmessage = ({ data }) => {
  const { id, fen, moves, play } = data;
  engine.setPosition(fen, moves);
  const best = engine.play(play);
  self.postMessage({ id, uci: best?.uci ?? null, value: best?.value ?? 0, depth: best?.depth ?? 0 });
};
