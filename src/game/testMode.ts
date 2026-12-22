// Test mode: add ?test to the game's web address to start from a ready-made point (see src/data/testStarts.json).
// It keeps its own save, so Games 1 to 4 are never read or written while it's on.
export const TEST_MODE = typeof location !== 'undefined' && new URLSearchParams(location.search).has('test');
