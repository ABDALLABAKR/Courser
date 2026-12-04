// Screenshots, video recording and configuration files.
export const RESOLUTIONS = {
  current: null,
  '720': { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [720, 720] },
  '1080': { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] },
  '1440': { '16:9': [2560, 1440], '9:16': [1440, 2560], '1:1': [1440, 1440] },
  '4k': { '16:9': [3840, 2160], '9:16': [2160, 3840], '1:1': [2160, 2160] },
};

/** Pixel size for a resolution preset and the viewport's aspect setting. */
export function exportSize(stage, resKey, aspect) {
  if (resKey === 'current' || !RESOLUTIONS[resKey]) {
    const pr = Math.min(2, window.devicePixelRatio || 1);
    return [Math.round(stage.size.w * pr), Math.round(stage.size.h * pr)];
  }
  if (aspect === 'free') {
    const h = RESOLUTIONS[resKey]['16:9'][1];
    return [Math.round((h * stage.size.w) / stage.size.h / 2) * 2, h];
  }
  return RESOLUTIONS[resKey][aspect];
}

let dlPromise;
/** The viewer's download permission when running as a Claude artifact (null elsewhere). */
function artifactDownloads() {
  if (!dlPromise) dlPromise = window.claude?.use ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
  return dlPromise;
}
artifactDownloads();

/**
 * Save a Blob. Inside a Claude artifact the viewer is asked to confirm the download;
 * elsewhere a download link is used and `fallback` shows a link to the file in case
 * the browser blocked the download. `notify(message)` reports the artifact outcome.
 */
export async function saveBlob(blob, name, fallback, notify) {
  const dl = await artifactDownloads();
  if (dl) {
    try {
      await dl.save({ filename: name, data: blob });
      notify?.(`Saved <b>${name}</b>`);
    } catch (e) {
      const why = { declined: 'the download was declined', rate_limited: 'another download is waiting — try again in a moment', too_large: 'the file is too large here — try a smaller resolution', host_unavailable: 'this app cannot save files — open the artifact in a browser' }[e?.code] || (e?.message || 'saving is not available here');
      notify?.(`${name} was not saved: ${why}.`);
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  } catch { /* blocked */ }
  fallback?.(url, blob, name);
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}

export function pickVideoMime() {
  const opts = ['video/mp4;codecs=avc1.640033', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return opts.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}

export class Recorder {
  constructor(stage) {
    this.stage = stage;
    this.rec = null;
    this.chunks = [];
  }

  get active() { return !!this.rec; }

  /** Start recording the canvas at width × height. */
  start({ width, height, fps, bitrateMbps, onStop }) {
    if (!window.MediaRecorder) throw new Error('This browser cannot record video (MediaRecorder is unavailable).');
    const mime = pickVideoMime();
    const st = this.stage;
    // render at the exact export size for the whole recording
    this.prev = { w: st.size.w, h: st.size.h, ratio: st.renderer.getPixelRatio() };
    st.lockSize = { w: width, h: height };
    st.renderer.setPixelRatio(1);
    st.renderer.setSize(width, height, false);
    fitCanvasCss(st, width, height);
    st.camera.aspect = width / height;
    if (st.camera.isOrthographicCamera) { const hh = st.ortho.top; st.ortho.left = -hh * width / height; st.ortho.right = hh * width / height; }
    st.camera.updateProjectionMatrix();
    const stream = st.canvas.captureStream(fps);
    this.chunks = [];
    this.mime = mime;
    this.rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: bitrateMbps * 1e6 });
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.rec.onstop = () => {
      const type = this.rec.mimeType || mime || 'video/webm';
      const blob = new Blob(this.chunks, { type });
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      this.rec = null;
      st.lockSize = null;
      st.renderer.setPixelRatio(this.prev.ratio);
      st.resize();
      onStop?.(blob, ext);
    };
    this.rec.start(250);
    this.started = performance.now();
  }

  stop() { if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); }

  get elapsed() { return this.rec ? (performance.now() - this.started) / 1000 : 0; }
}

/** Show a large render scaled into the viewport while recording. */
function fitCanvasCss(st, w, h) {
  const W = st.host.clientWidth, H = st.host.clientHeight;
  const s = Math.min(W / w, H / h);
  Object.assign(st.canvas.style, { width: `${w * s}px`, height: `${h * s}px`, left: `${(W - w * s) / 2}px`, top: `${(H - h * s) / 2}px` });
}

export function readTextFile(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.readAsText(file);
  });
}
