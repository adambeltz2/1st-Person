// Low-quality hint: offers the low-quality preset when frames stay slow in play.
// One call per block of frames from the render loop, so nothing runs per frame here.
export const SLOW_FRAME_MS = 34; // slower than about 29 frames a second
export const SLOW_SECONDS = 3; // slow for this long in a row before the hint

export function createSlowHint() {
  let slow = 0;
  return {
    reset() { slow = 0; },
    // `block` is the block's real time in seconds, `avg` the average frame time in
    // seconds, and `playing` says whether a run is on screen. A fast block, a menu,
    // a pause or a long stall starts the streak again. Returns true once the frames
    // were slow for SLOW_SECONDS.
    add(block, avg, playing) {
      if (!playing || block <= 0 || avg <= SLOW_FRAME_MS / 1000) { slow = 0; return false; }
      slow += block;
      if (slow < SLOW_SECONDS) return false;
      slow = 0;
      return true;
    },
    get slowSeconds() { return slow; },
  };
}

// Ask only while the preset is off and the player has not answered the hint yet.
export function shouldSuggestLowQuality(settings) {
  return !settings.lowQuality && !settings.lowQualitySuggested;
}
