// Makes chunks of the world in the background, so that walking never stutters.
import { makeChunk } from './WorldGenerator.js';

self.onmessage = ({ data }) => {
  const reply = makeChunk(data);
  self.postMessage(reply, [reply.map.buffer, ...Object.values(reply.lists).map((l) => l.buffer)]);
};
