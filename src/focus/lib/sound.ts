export const SOUNDS = { beep: 'Beep', chime: 'Chime', electronic: 'Electronic' } as const;
export type Sound = keyof typeof SOUNDS;
const KEY = 'daily-focus-sound-type';
export const getSound = (): Sound => {
  const s = localStorage.getItem(KEY);
  return s && s in SOUNDS ? (s as Sound) : 'beep';
};
export const setSound = (s: Sound) => localStorage.setItem(KEY, s);

// [frequency, start, length, wave, volume]
type Note = [number, number, number, OscillatorType, number];
const NOTES: Record<Sound, Note[]> = {
  beep: [[800, 0, 0.5, 'sine', 0.8], [1000, 0.2, 0.5, 'sine', 0.8]],
  chime: [[523.25, 0, 1.8, 'triangle', 0.6], [659.25, 0.1, 1.7, 'triangle', 0.6], [783.99, 0.2, 1.6, 'triangle', 0.6]],
  electronic: [[660, 0, 0.2, 'square', 0.4], [1320, 0.15, 0.2, 'square', 0.4]],
};
let ctx: AudioContext | undefined;
let loop: ReturnType<typeof setInterval> | undefined;

/** Browsers only allow sound after a click, so Start calls this. */
export function unlockSound() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { /* no audio on this device */ }
}
export function playSound(sound = getSound()) {
  unlockSound();
  if (!ctx) return;
  for (const [freq, at, len, wave, volume] of NOTES[sound]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + at;
    osc.type = wave;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + len);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + len);
  }
}
/** Repeats for up to a minute, until stopAlarm. */
export function startAlarm() {
  stopAlarm();
  playSound();
  let left = 29;
  loop = setInterval(() => (left-- > 0 ? playSound() : stopAlarm()), 2000);
}
export const stopAlarm = () => clearInterval(loop);
