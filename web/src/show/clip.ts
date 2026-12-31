// A short video of the show, recorded from the canvas right in the browser.

const KINDS = ['video/mp4;codecs=avc1.4D0028', 'video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
/** The first one that this browser can record. Everybody can play MP4, so it comes first. */
const kind = () => (typeof MediaRecorder === 'undefined' ? undefined : KINDS.find((type) => MediaRecorder.isTypeSupported(type)));
export const canRecord = (): boolean => kind() !== undefined && 'captureStream' in HTMLCanvasElement.prototype;

export class Clip {
  private readonly picture = document.createElement('canvas');
  private readonly pen = this.picture.getContext('2d')!;
  private readonly recorder: MediaRecorder;
  private readonly chunks: Blob[] = [];
  private readonly done: Promise<Blob>;

  constructor(
    private readonly sky: HTMLCanvasElement,
    private readonly title: string,
  ) {
    const upright = sky.width < sky.height;
    [this.picture.width, this.picture.height] = upright ? [720, 1280] : [1280, 720];
    this.recorder = new MediaRecorder(this.picture.captureStream(60), { mimeType: kind()!, videoBitsPerSecond: 7_000_000 });
    this.recorder.ondataavailable = ({ data }) => void (data.size > 0 && this.chunks.push(data));
    this.done = new Promise((resolve) => (this.recorder.onstop = () => resolve(new Blob(this.chunks, { type: this.recorder.mimeType.split(';')[0]! }))));
    this.frame();
    this.recorder.start(500);
  }

  /** Called right after the sky was drawn. */
  frame(): void {
    const { sky, pen } = this;
    const { width, height } = this.picture;
    // The middle of the sky, as large as fits.
    const scale = Math.max(width / sky.width, height / sky.height);
    pen.drawImage(sky, (width - sky.width * scale) / 2, (height - sky.height * scale) / 2, sky.width * scale, sky.height * scale);
    pen.textAlign = 'center';
    pen.shadowColor = '#000';
    pen.shadowBlur = 14;
    pen.fillStyle = 'rgb(236 243 255 / 0.95)';
    pen.font = '600 34px system-ui, sans-serif';
    pen.fillText(this.title, width / 2, height - 64, width - 80);
    pen.fillStyle = 'rgb(196 212 244 / 0.75)';
    pen.font = '400 20px system-ui, sans-serif';
    pen.fillText('SkyPrompt · 2,000 drones', width / 2, height - 30);
    pen.shadowBlur = 0;
  }

  async finish(): Promise<Blob> {
    this.recorder.stop();
    return this.done;
  }
}
