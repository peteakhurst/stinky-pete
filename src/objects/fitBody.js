// Hitbox centred on the figure, feet at the bottom. PixelLab figures sit centred in their
// canvas with feet ~22px below the middle, whatever the canvas size.
export default function fitBody(sprite, w, h, feet = 22) {
  const fw = sprite.frame.width, fh = sprite.frame.height;
  sprite.body.setSize(w, h).setOffset((fw - w) / 2, fh / 2 + feet - h);
}
