function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.download = filename;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const MIME_CANDIDATES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/webm",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
];

let active = null;
let lastMimeType = "";
let lastHadAudio = false;

export function isRecording() {
  return Boolean(active && active.recorder && active.recorder.state === "recording");
}

export function getRecordingInfo() {
  return {
    active: isRecording(),
    mimeType: active?.recorder?.mimeType || lastMimeType,
    hasAudio: lastHadAudio,
  };
}

export function startRecording(canvas, audioStream = null, fps = 30) {
  if (active) return false;
  if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") return false;

  const video = canvas.captureStream(Math.max(1, Math.floor(fps)));
  const tracks = [...video.getVideoTracks()];
  if (audioStream) tracks.push(...audioStream.getAudioTracks());
  if (!tracks.length) return false;

  const session = { recorder: null, stream: null, chunks: [] };
  session.stream = new MediaStream(tracks);
  lastHadAudio = audioStream ? audioStream.getAudioTracks().length > 0 : false;

  const audioMime = MIME_CANDIDATES.find(
    (t) => /opus|mp4a/.test(t) && MediaRecorder.isTypeSupported(t),
  );
  try {
    session.recorder = audioMime
      ? new MediaRecorder(session.stream, { mimeType: audioMime })
      : new MediaRecorder(session.stream);
  } catch {
    session.recorder = new MediaRecorder(session.stream);
  }
  lastMimeType = session.recorder.mimeType || "";

  session.recorder.ondataavailable = (e) => {
    if (e.data && e.data.size) session.chunks.push(e.data);
  };
  session.recorder.onstop = () => {
    const type = session.recorder?.mimeType || lastMimeType || "video/webm";
    const blob = new Blob(session.chunks, { type });
    const ext = type.includes("mp4") ? "mp4" : "webm";
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    downloadBlob(blob, `luminoise_${stamp}.${ext}`);
    session.chunks = [];
    session.recorder = null;
    if (session.stream) {
      session.stream.getTracks().forEach((t) => {
        if (t.kind === "video") t.stop();
      });
    }
    session.stream = null;
  };
  session.recorder.onerror = () => {
    if (active === session) active = null;
  };

  try {
    session.recorder.start(1000);
  } catch {
    session.stream.getTracks().forEach((t) => t.stop());
    return false;
  }
  active = session;
  return true;
}

export function stopRecording() {
  if (!active) return false;
  const session = active;
  active = null;
  try {
    if (session.recorder && session.recorder.state !== "inactive") session.recorder.stop();
  } catch {
    return false;
  }
  return true;
}
