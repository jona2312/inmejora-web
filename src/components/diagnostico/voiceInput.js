// The standalone QA file embeds a Spanish ASR model. No microphone data leaves that file.
export const offline = () => !!document.getElementById('dx-model');
let loading;
export function loadLocal() {
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const raw = atob(document.getElementById('dx-model').textContent);
      const data = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
      const model = new window.Vosk.Model(data.buffer, -1);
      const timeout = setTimeout(fail, 30000);
      function fail() {
        clearTimeout(timeout);
        model.terminate();
        reject(new Error('model'));
      }
      model.on('error', fail);
      model.on('load', ({ result }) => {
        clearTimeout(timeout);
        if (result) resolve(model);
        else fail();
      });
    }).catch((error) => {
      loading = undefined;
      throw error;
    });
  return loading;
}

export function localInput({ stage, partial, finish, fail }, file) {
  let stream, context, input, node, recognizer, timer, deadline;
  let ended = false,
    stopped = false,
    text = '';
  function release() {
    clearTimeout(timer);
    stream?.getTracks().forEach((track) => track.stop());
    input?.disconnect();
    node?.disconnect();
    if (node) node.onaudioprocess = null;
    if (context && context.state !== 'closed') context.close().catch(() => {});
  }
  function abort() {
    ended = true;
    clearTimeout(deadline);
    release();
    recognizer?.remove();
    recognizer = null;
  }
  function error(reason) {
    if (ended) return;
    abort();
    fail(reason);
  }
  function stop() {
    if (ended || stopped) return;
    if (!recognizer) {
      abort();
      finish('');
      return;
    }
    stopped = true;
    release();
    stage('finishing');
    recognizer.retrieveFinalResult();
    deadline = setTimeout(() => error('timeout'), file ? 45000 : 12000);
  }
  async function begin() {
    if (!file && !navigator.mediaDevices?.getUserMedia) return error('permission');
    if (file && file.size > 8 * 1024 * 1024) return error('file');
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    context = new AudioContext({ sampleRate: 16000 });
    if (!file && context.state === 'suspended') await context.resume();
    if (ended) return;
    stage('loading');
    let model;
    try {
      model = await loadLocal();
    } catch {
      return error('model');
    }
    if (ended) return;
    let samples;
    if (file) {
      try {
        const audio = await context.decodeAudioData(await file.arrayBuffer());
        if (ended) return;
        if (audio.duration > 90) return error('file');
        samples = audio.getChannelData(0);
      } catch {
        return error('file');
      }
    } else {
      stage('permission');
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: false },
        video: false,
      });
      if (ended) {
        release();
        return;
      }
    }
    const rate = context.sampleRate;
    recognizer = new model.KaldiRecognizer(rate);
    recognizer.on('error', () => error('model'));
    recognizer.on('partialresult', (m) => {
      if (!ended) partial([text, m.result.partial].filter(Boolean).join(' '));
    });
    recognizer.on('result', (m) => {
      if (ended) return;
      text = [text, m.result.text].filter(Boolean).join(' ');
      if (m.final) {
        abort();
        finish(text);
      } else partial(text);
    });
    if (file) {
      for (let i = 0; i < samples.length; i += 4096)
        recognizer.acceptWaveformFloat(samples.subarray(i, i + 4096), rate);
      stop();
      return;
    }
    input = context.createMediaStreamSource(stream);
    node = context.createScriptProcessor(2048, 1, 1);
    node.onaudioprocess = (e) => {
      if (!stopped && !ended) recognizer.acceptWaveform(e.inputBuffer);
    };
    input.connect(node);
    node.connect(context.destination);
    stream.getAudioTracks()[0].onended = stop;
    stage('listening');
    timer = setTimeout(stop, 90000);
  }
  begin().catch((e) => error(e.name || 'model'));
  return {
    abort,
    stop: () => {
      // Allow the audio graph to deliver its last frame before flushing.
      if (ended || stopped) return;
      stage('finishing');
      clearTimeout(timer);
      timer = setTimeout(stop, 220);
    },
  };
}

export function browserInput({ stage, partial, finish, fail }) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) throw new Error('unsupported');
  const rec = new Speech();
  let last = '',
    final = '',
    timer;
  rec.lang = 'es-AR';
  rec.interimResults = true;
  rec.continuous = true;
  rec.onstart = () => stage('listening');
  rec.onresult = ({ results }) => {
    last = Array.from(results, (r) => r[0].transcript)
      .join(' ')
      .trim();
    final = Array.from(results)
      .filter((r) => r.isFinal !== false)
      .map((r) => r[0].transcript)
      .join(' ')
      .trim();
    partial(last);
  };
  rec.onerror = (e) => {
    clearTimeout(timer);
    if (last || final) finish(last || final);
    else fail(e?.error);
  };
  rec.onend = () => {
    clearTimeout(timer);
    finish(last || final);
  };
  stage('permission');
  timer = setTimeout(() => rec.stop(), 90000);
  try {
    rec.start();
  } catch (e) {
    clearTimeout(timer);
    throw e;
  }
  return {
    abort() {
      clearTimeout(timer);
      rec.abort();
    },
    stop() {
      stage('finishing');
      rec.stop();
    },
  };
}
