/*
 * Son doux de fin de minuteur, généré par WebAudio (aucun fichier : compatible avec la CSP).
 * Le contexte est créé (et débloqué) au lancement d'un minuteur, geste de l'utilisateur : les
 * navigateurs refusent de jouer un son sans lui.
 */

interface AudioWindow {
  readonly AudioContext?: typeof AudioContext;
  readonly webkitAudioContext?: typeof AudioContext;
}

let context: AudioContext | undefined;

function audioContext(): AudioContext | undefined {
  if (context) return context;
  try {
    const w = window as unknown as AudioWindow;
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (Ctor) context = new Ctor();
  } catch {
    context = undefined;
  }
  return context;
}

/** À appeler au toucher qui lance un minuteur : prépare le son pour la fin. */
export function unlockChime(): void {
  const ctx = audioContext();
  if (ctx?.state === 'suspended') void ctx.resume().catch(() => undefined);
}

/** Trois notes douces qui montent (sinusoïdes à enveloppe lente). Silencieux si impossible. */
export function playChime(): void {
  const ctx = audioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    const start = ctx.currentTime + 0.02;
    [659.25, 783.99, 987.77].forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = start + i * 0.28;
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.16, at + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.95);
    });
  } catch {
    // Pas de son : la vibration, l'annonce et le bandeau suffisent.
  }
}

/** Vibration courte si l'appareil sait faire. */
export function vibrateReady(): void {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- absent de certains navigateurs
  navigator.vibrate?.([200, 100, 200]);
}
