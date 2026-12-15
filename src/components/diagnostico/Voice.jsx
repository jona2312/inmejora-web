import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';

export function useReadQuestions(question, enabled) {
  useEffect(() => {
    if (!enabled || !question || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const sentence = new SpeechSynthesisUtterance(question);
    sentence.lang = 'es-AR';
    window.speechSynthesis.speak(sentence);
    return () => window.speechSynthesis.cancel();
  }, [question, enabled]);
}

export function Sound({ on, toggle }) {
  if (!window.speechSynthesis) return null;
  return (
    <button type="button" className="dx-link" onClick={toggle} aria-pressed={on}>
      {on ? <Volume2 /> : <VolumeX />} {on ? 'Silenciar' : 'Leer preguntas'}
    </button>
  );
}

export function Dictate({ onResult }) {
  const active = useRef(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  useEffect(
    () => () => {
      const current = active.current;
      active.current = null;
      current?.abort();
    },
    [],
  );
  if (!Speech) return <small>Para hablar, usá el micrófono del teclado o escribí tu respuesta.</small>;
  function listen() {
    if (active.current) {
      active.current.stop();
      return;
    }
    setError('');
    window.speechSynthesis?.cancel();
    const fallback = 'No pudimos escucharte. Podés escribir o usar el micrófono del teclado.';
    try {
      const recognition = new Speech();
      recognition.lang = 'es-AR';
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        if (active.current === recognition) onResult(event.results[0][0].transcript);
      };
      recognition.onerror = () => {
        if (active.current === recognition) setError(fallback);
      };
      recognition.onend = () => {
        if (active.current === recognition) {
          active.current = null;
          setListening(false);
        }
      };
      active.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      active.current = null;
      setListening(false);
      setError(fallback);
    }
  }
  return (
    <div className="dx-speech">
      <button type="button" className="dx-chip" onClick={listen}>
        {listening ? <MicOff /> : <Mic />} {listening ? 'Detener' : 'Dictar'}
      </button>
      <small role="status">
        {error ||
          (listening
            ? 'Te escucho…'
            : 'Al dictar, tu navegador puede procesar la voz en línea. Revisá el texto antes de seguir.')}
      </small>
    </div>
  );
}
