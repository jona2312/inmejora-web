import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pickHeroScene } from '@/data/heroScenes';

const REVEAL_DELAY_MS = 1400;
const REVEAL_DURATION_MS = 1300;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const SceneImage = ({ base, alt, focus, priority, className = '', style }) => (
  <picture>
    <source srcSet={`${base}.webp`} type="image/webp" />
    <img
      src={`${base}.jpg`}
      alt={alt}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      draggable={false}
      className={`absolute inset-0 w-full h-full object-cover select-none ${className}`}
      style={{ objectPosition: focus, ...style }}
    />
  </picture>
);

// Estado compartido del héroe: arranca en el "antes" y revela solo el "después".
export const useHeroBeforeAfter = () => {
  const scene = useMemo(() => pickHeroScene(), []);
  const [pos, setPos] = useState(0); // 0 = todo "antes", 100 = todo "después"
  const [isNarrow, setIsNarrow] = useState(false);
  const frame = useRef(0);
  const timer = useRef(0);

  const stopReveal = useCallback(() => {
    clearTimeout(timer.current);
    cancelAnimationFrame(frame.current);
  }, []);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 640px)');
    const onChange = () => setIsNarrow(narrow.matches);
    onChange();
    narrow.addEventListener('change', onChange);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPos(100);
    } else {
      timer.current = setTimeout(() => {
        const start = performance.now();
        const step = (now) => {
          const t = Math.min(1, (now - start) / REVEAL_DURATION_MS);
          setPos(easeInOut(t) * 100);
          if (t < 1) frame.current = requestAnimationFrame(step);
        };
        frame.current = requestAnimationFrame(step);
      }, REVEAL_DELAY_MS);
    }
    return () => {
      narrow.removeEventListener('change', onChange);
      stopReveal();
    };
  }, [stopReveal]);

  return { scene, pos, setPos, isNarrow, stopReveal };
};

// Fondo: las dos imágenes superpuestas y la línea de corte.
export const HeroBackground = ({ scene, pos, isNarrow }) => {
  if (!scene) return <div className="absolute inset-0 bg-neutral-900" />;

  const focus = isNarrow ? scene.focusMobile : scene.focusDesktop;
  const showLine = pos > 0.5 && pos < 99.5;

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden" data-hero-scene={scene.id}>
      <SceneImage base={scene.before} alt={scene.altBefore} focus={focus} priority />
      <SceneImage
        base={scene.after}
        alt={scene.altAfter}
        focus={focus}
        className="brightness-105 saturate-[1.08]"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      />

      {showLine && (
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-0 w-[3px] bg-[#FCD34D] shadow-[0_0_30px_10px_rgba(252,211,77,0.65)] z-10 pointer-events-none"
          style={{ left: `${pos}%` }}
        />
      )}

      {/* Capa liviana: solo oscurece detrás del texto y de la barra de navegación */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 60% 45% at 50% 52%, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0.12) 70%, rgba(0,0,0,0) 100%), linear-gradient(180deg, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0) 20%, rgba(0,0,0,0) 72%, rgba(0,0,0,0.38) 100%)',
        }}
      />
    </div>
  );
};

// Control para pasar del antes al después. Siempre va debajo de la botonera.
export const HeroCompareControl = ({ scene, pos, setPos, stopReveal }) => {
  if (!scene) return null;
  return (
      <div className="pointer-events-auto mt-6 w-[min(88vw,22rem)] flex flex-col items-center gap-2" data-hero-control>
        <div className="flex items-center gap-3 w-full rounded-full bg-black/45 backdrop-blur-sm border border-white/30 px-4 py-2">
          <span className="text-white text-xs font-semibold uppercase tracking-wide">Antes</span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={Math.round(pos)}
            onPointerDown={stopReveal}
            onKeyDown={stopReveal}
            onChange={(e) => {
              stopReveal();
              setPos(Number(e.target.value));
            }}
            aria-label="Comparar antes y después de la reforma"
            aria-valuetext={`${Math.round(pos)} % después`}
            className="flex-1 h-2 cursor-ew-resize accent-[#FCD34D]"
          />
          <span className="text-[#FCD34D] text-xs font-semibold uppercase tracking-wide">Después</span>
        </div>
        <p className="text-white/90 text-[11px] leading-tight text-center bg-black/40 rounded px-2 py-0.5">
          Antes: estado original · Después: visualización generada con IA
        </p>
      </div>
  );
};
