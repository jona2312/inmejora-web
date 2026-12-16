import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Volume2, VolumeX } from 'lucide-react';
import recordings from './preguntas.json';
import { browserInput, localInput, offline } from './voiceInput';

const { clips, prompts } = recordings;
export { prompts };
let playback;
function silence() {
  playback?.pause();
  playback = null;
}

export function useReadQuestions(question, enabled) {
  useEffect(() => {
    const clip = clips[prompts[question]?.clip || question];
    if (!enabled || !clip) return;
    playback = new Audio(clip);
    playback.play().catch(() => {});
    return silence;
  }, [question, enabled]);
}

export function Sound({ on, toggle }) {
  return (
    <button type="button" className="dx-link" aria-pressed={on} onClick={toggle}>
      {on ? <Volume2 /> : <VolumeX />}
      {on ? 'Silenciar' : 'Leer preguntas'}
    </button>
  );
}

const stages = {
  loading: 'Preparando el dictado local…',
  permission: 'Permití el micrófono cuando lo pida el navegador.',
  listening: 'Te escucho. Podés hacer pausas. Tocá Detener al terminar.',
  finishing: 'Transcribiendo…',
};
function explanation(code) {
  if (['NotAllowedError', 'SecurityError', 'permission', 'not-allowed', 'service-not-allowed'].includes(code))
    return 'El navegador bloqueó el micrófono. Abrí la página directamente en Chrome o Edge y permití el micrófono en los ajustes del sitio.';
  if (['NotFoundError', 'NotReadableError', 'audio-capture'].includes(code))
    return 'No hay un micrófono disponible. Revisá el dispositivo de entrada y cerrá otras llamadas.';
  if (code === 'network')
    return 'El servicio de dictado del navegador no respondió. Probá con el micrófono del teclado.';
  if (code === 'file') return 'Elegí un audio compatible de hasta 90 segundos y 8 MB, por ejemplo WAV o MP3.';
  if (code === 'model')
    return 'No se pudo preparar el dictado local. Cerrá otras pestañas y volvé a abrir el archivo en Chrome o Edge.';
  if (code === 'timeout') return 'Se agotó la espera. Probá con una frase más corta.';
  return 'No se detectó voz. Podés escribir o elegir una opción.';
}

export function Dictate({ onResult, onActive }) {
  const [phase, setPhase] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState('');
  const active = useRef(null);
  const local = offline();
  const supported = local || window.SpeechRecognition || window.webkitSpeechRecognition;
  useEffect(() => {
    const cancel = () => {
      const previous = active.current;
      active.current = null;
      previous?.input?.abort();
      if (previous) {
        onActive(false);
        setPhase('');
        setPreview('');
      }
    };
    window.addEventListener('pagehide', cancel);
    return () => {
      window.removeEventListener('pagehide', cancel);
      cancel();
    };
  }, [local, onActive]);
  function start(file) {
    if (active.current) {
      if (phase === 'listening') active.current.input?.stop();
      else {
        active.current.input?.abort();
        active.current = null;
        onActive(false);
        setPhase('');
        setPreview('');
      }
      return;
    }
    silence();
    setMessage('');
    setPreview('');
    onActive(true);
    const session = {};
    active.current = session;
    function end(text, code) {
      if (active.current !== session) return;
      active.current = null;
      onActive(false);
      setPhase('');
      setPreview('');
      if (text) {
        onResult(text);
        setMessage('Listo. Revisá el texto antes de continuar.');
      } else setMessage(explanation(code));
    }
    const callbacks = {
      stage: (v) => {
        if (active.current === session) setPhase(v);
      },
      partial: (v) => {
        if (active.current === session) setPreview(v);
      },
      finish: (text) => end(text),
      fail: (code) => end('', code),
    };
    try {
      session.input = local ? localInput(callbacks, file) : browserInput(callbacks);
    } catch (e) {
      end('', e.name);
    }
  }
  return (
    <div className="dx-dictation">
      <div className="dx-speech">
        {supported && (
          <button type="button" className="dx-chip" onClick={() => start()} disabled={phase === 'finishing'}>
            {phase ? <Square /> : <Mic />}
            {phase === 'listening' ? 'Detener' : phase ? 'Cancelar' : 'Dictar'}
          </button>
        )}
        <small role="status">
          {stages[phase] ||
            message ||
            (!supported
              ? 'Usá el micrófono del teclado o escribí tu respuesta.'
              : local
                ? 'El audio se transcribe en tu equipo. Hasta 90 segundos.'
                : 'Al dictar, el navegador puede procesar la voz en línea. Revisá el texto antes de seguir.')}
        </small>
      </div>
      {preview && <p className="dx-bubble">{preview}</p>}
      {local && !phase && (
        <label className="dx-audio">
          Transcribir un audio guardado
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) start(f);
            }}
          />
        </label>
      )}
    </div>
  );
}
