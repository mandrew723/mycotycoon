import Phaser from 'phaser';

// Why buttons and panels were sometimes drawn with pieces missing (Andrew, 21 Dec):
// Phaser draws pictures in batches. When a batch filled up part-way through a stretchable frame
// (a "nine-slice": every button and panel), Phaser 3.90 started the next batch one step off, so the rest
// of that frame came out garbled. Which button it hit depended on how much was on screen before it.
// The fix: if a frame won't fit in what's left of the batch, send the batch first, so a frame is never split.
type Slice = {
  renderWebGL: (renderer: any, src: any, camera: any, parentMatrix: any) => void;
};
const proto = Phaser.GameObjects.NineSlice.prototype as unknown as Slice;
const draw = proto.renderWebGL;
proto.renderWebGL = function (this: unknown, renderer, src, camera, parentMatrix) {
  const pipeline = renderer.pipelines.set(src.pipeline, src);
  if (pipeline.vertexAvailable() < src.vertices.length) pipeline.flush();
  draw.call(this, renderer, src, camera, parentMatrix);
};
