"use client";

import { createContext, use, useCallback, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, LazyMotion, MotionConfig } from "framer-motion";
import { getInvitationMessages } from "@/i18n";
import { LangProvider } from "./lang";
import { recordViewAction } from "@/app/i/[token]/actions";

// Las funciones de animación se cargan aparte, sin bloquear el primer render.
const loadFeatures = () => import("./motion-features").then((m) => m.default);

type ExperienceState = { opened: boolean; open: () => void };
const ExperienceContext = createContext<ExperienceState>({ opened: true, open: () => {} });
export const useExperience = () => use(ExperienceContext);

/**
 * Raíz interactiva de la invitación: sobre → contenido, música y registro de apertura.
 * El contenido llega ya renderizado desde el servidor como `children`.
 */
export function Experience({
  token,
  envelope,
  musicSrc,
  initiallyOpened = false,
  lang = "es",
  children,
}: {
  token: string;
  envelope: ReactNode;
  musicSrc: string | null;
  /** Vista previa del editor: sin sobre. */
  initiallyOpened?: boolean;
  lang?: string;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(initiallyOpened);
  const [playing, setPlaying] = useState(false);
  // Sigue los eventos del audio: también puede pausarlo quien incrusta la invitación (PreviewFrame).
  const audioRef = useRef<HTMLAudioElement>(null);

  const open = useCallback(() => {
    setOpened(true);
    window.scrollTo({ top: 0 });
    // El toque en el sello es el gesto del usuario que permite iniciar el audio.
    const audio = audioRef.current;
    if (audio) {
      audio.volume = 0.55;
      audio.play().catch(() => setPlaying(false));
    }
    const device = window.matchMedia("(pointer: coarse)").matches ? "mobile" : "desktop";
    void recordViewAction(token, device);
  }, [token]);

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => setPlaying(false));
    } else {
      audio.pause();
    }
  };

  const t = getInvitationMessages(lang).music;

  return (
    <LangProvider lang={lang}>
    <ExperienceContext value={{ opened, open }}>
      <LazyMotion features={loadFeatures} strict>
        <MotionConfig reducedMotion="user">
          <AnimatePresence>{!opened && envelope}</AnimatePresence>
          {/* Oculto (no solo tapado) mientras el sobre está cerrado: así no compite como LCP. */}
          <div inert={!opened} aria-hidden={!opened} className={opened ? "inv-opened" : "invisible"}>
            {children}
          </div>
          {musicSrc && (
            <>
              <audio ref={audioRef} src={musicSrc} preload="none" loop onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
              {opened && (
                <button
                  type="button"
                  onClick={toggleMusic}
                  aria-pressed={playing}
                  aria-label={playing ? t.pause : t.play}
                  title={playing ? t.pause : t.play}
                  className="fixed right-4 bottom-4 z-40 grid size-12 place-items-center rounded-full border border-inv-ink/15 bg-inv-paper/90 text-inv-ink shadow-lg backdrop-blur"
                >
                  <MusicIcon playing={playing} />
                </button>
              )}
            </>
          )}
        </MotionConfig>
      </LazyMotion>
    </ExperienceContext>
    </LangProvider>
  );
}

function MusicIcon({ playing }: { playing: boolean }) {
  if (playing) {
    // Mientras suena: tres barras que se mueven (estado visible sin leer la etiqueta).
    return (
      <span aria-hidden className="inv-eq flex h-4 items-end gap-[3px]">
        <span className="block h-full w-[3px] rounded-full bg-current" />
        <span className="block h-full w-[3px] rounded-full bg-current" />
        <span className="block h-full w-[3px] rounded-full bg-current" />
      </span>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
      {!playing && <path d="M3 3l18 18" />}
    </svg>
  );
}
