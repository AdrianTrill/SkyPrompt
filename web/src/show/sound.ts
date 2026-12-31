// The sound of the show, made in the browser without any recording: the hum of the propellers, water at the shore, and a soft chord
// when the drones have arrived.

const CHORD = [110, 220, 277.18, 329.63, 415.3, 493.88]; // A major with a ninth
const SPARKLE = [880, 987.77, 1108.73, 1318.51, 1661.22, 1975.53];

export class Sound {
  private readonly context = new AudioContext();
  private readonly master = this.gain(0);
  private readonly hall = this.context.createConvolver();
  private readonly hum = this.gain(0);
  private readonly color = this.context.createBiquadFilter();
  private readonly propellers: { voice: OscillatorNode; pitch: number }[] = [];

  constructor() {
    const { context, master, hall, hum, color } = this;
    const limiter = context.createDynamicsCompressor();
    master.connect(limiter).connect(context.destination);
    hall.buffer = this.noise(3, (t) => Math.exp(-2.4 * t));
    hall.connect(master);

    // Many propellers that are never quite in tune sound like a swarm.
    color.type = 'bandpass';
    color.Q.value = 0.55;
    hum.connect(color).connect(master);
    for (let k = 0; k < 12; k++) {
      const voice = context.createOscillator();
      const pitch = [92, 138, 184, 276][k % 4]! * (1 + 0.05 * (Math.random() - 0.5));
      voice.type = 'sawtooth';
      voice.frequency.value = pitch;
      voice.connect(this.gain(0.05, hum));
      voice.start();
      this.propellers.push({ voice, pitch });
    }

    const water = context.createBufferSource();
    water.buffer = this.noise(7, () => 1);
    water.loop = true;
    const soft = context.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 420;
    const waves = this.gain(0.05, master);
    water.connect(soft).connect(waves);
    water.start();
    const swell = context.createOscillator();
    swell.frequency.value = 0.13;
    swell.connect(this.gain(0.022, waves.gain));
    swell.start();
    master.gain.setTargetAtTime(0.9, context.currentTime, 0.6);
  }

  private gain(value: number, to?: AudioNode | AudioParam): GainNode {
    const node = this.context.createGain();
    node.gain.value = value;
    if (to instanceof AudioNode) node.connect(to);
    else if (to) node.connect(to);
    return node;
  }
  private noise(seconds: number, loudness: (t: number) => number): AudioBuffer {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(2, seconds * sampleRate, sampleRate);
    for (const side of [0, 1]) {
      const data = buffer.getChannelData(side);
      for (let i = 0; i < data.length; i++) data[i] = (2 * Math.random() - 1) * loudness(i / sampleRate);
    }
    return buffer;
  }

  /** In every frame: how fast the drones fly compared with the fastest they can, and how close the listener is, both from 0 to 1. */
  update(speed: number, close: number): void {
    const { currentTime } = this.context;
    this.hum.gain.setTargetAtTime((0.1 + 0.55 * speed) * (0.5 + 1.1 * close), currentTime, 0.18);
    this.color.frequency.setTargetAtTime(260 + 420 * speed + 500 * close, currentTime, 0.2);
    for (const { voice, pitch } of this.propellers) voice.frequency.setTargetAtTime(pitch * (1 + 0.16 * speed), currentTime, 0.25);
  }

  /** The drones have arrived. */
  arrive(): void {
    const start = this.context.currentTime + 0.02;
    const note = (pitch: number, at: number, loud: number, attack: number, fade: number) => {
      const voice = this.context.createOscillator();
      voice.type = 'triangle';
      voice.frequency.value = pitch;
      const level = this.gain(0);
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(loud, at + attack);
      level.gain.setTargetAtTime(0, at + attack, fade);
      voice.connect(level);
      level.connect(this.master);
      level.connect(this.hall);
      voice.start(at);
      voice.stop(at + attack + 7 * fade);
    };
    CHORD.forEach((pitch, k) => note(pitch, start + 0.05 * k, 0.045, 0.5, 0.9));
    for (let k = 0; k < 5; k++) note(SPARKLE[Math.floor(Math.random() * SPARKLE.length)]!, start + 0.3 + 0.16 * k + 0.1 * Math.random(), 0.014, 0.01, 0.35);
  }

  close(): void {
    this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.15);
    setTimeout(() => void this.context.close(), 900);
  }
}
