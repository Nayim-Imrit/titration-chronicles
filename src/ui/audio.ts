let context: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext
    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  if (context.state === 'suspended') void context.resume();
  return context;
}

function tone(
  ctx: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  gainValue: number,
  type: OscillatorType,
): void {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, ctx.currentTime + start);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(gainValue, ctx.currentTime + start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(ctx.currentTime + start);
  oscillator.stop(ctx.currentTime + start + duration + 0.05);
}

export function playWarningChime(): void {
  const ctx = audioContext();
  if (!ctx) return;
  // A soft two-note "no": descending, low gain, never shrill.
  tone(ctx, 659.25, 0, 0.22, 0.035, 'sine');
  tone(ctx, 493.88, 0.16, 0.36, 0.03, 'sine');
}

export function playCompleteChime(): void {
  const ctx = audioContext();
  if (!ctx) return;
  tone(ctx, 523.25, 0, 0.32, 0.03, 'sine');
  tone(ctx, 659.25, 0.14, 0.36, 0.028, 'sine');
  tone(ctx, 783.99, 0.28, 0.5, 0.024, 'sine');
}
