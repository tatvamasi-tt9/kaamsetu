// Audible + haptic cue for incoming job offers (workers often keep the phone in a pocket).
let audioCtx;
export function beep(pattern = [0, 0.25, 0.5]) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    pattern.forEach((offset, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = i === pattern.length - 1 ? 988 : 784;
      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + offset + 0.2);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(audioCtx.currentTime + offset);
      osc.stop(audioCtx.currentTime + offset + 0.22);
    });
  } catch { /* audio is a nicety, never fatal */ }
}
export const vibrate = (p = [200, 100, 200]) => { try { navigator.vibrate?.(p); } catch { /* ignore */ } };
