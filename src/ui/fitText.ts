import Phaser from 'phaser';

// One shared way to stop words being cut off (20 Dec). Menus call text.fitLines(max) after setting the
// words: the letters shrink a little (never below `min` px) until the words fit in `max` lines, and if
// they still don't fit the last words are replaced by "…" so the cut is visible rather than silent.
declare module 'phaser' {
  namespace GameObjects {
    interface Text {
      fitLines(maxLines: number, minSize?: number): this;
    }
  }
}

Phaser.GameObjects.Text.prototype.fitLines = function (this: Phaser.GameObjects.Text, maxLines: number, minSize = 12) {
  const full = this.text;
  // Remember the size the text was made with, so text that is changed later can grow back to it
  const start = (this.getData('fitBase') as number | undefined) ?? (parseInt(String(this.style.fontSize), 10) || 16);
  this.setData('fitBase', start);
  this.setMaxLines(0);
  const lines = () => this.getWrappedText(this.text).length;
  for (let size = start; size >= minSize; size--) {
    this.setFontSize(size);
    if (lines() <= maxLines) return this.setMaxLines(maxLines);
  }
  const words = full.split(' ');
  while (words.length > 1) {
    words.pop();
    this.setText(`${words.join(' ').replace(/[ ,.;:·-]+$/, '')}…`);
    if (lines() <= maxLines) break;
  }
  return this.setMaxLines(maxLines);
};
