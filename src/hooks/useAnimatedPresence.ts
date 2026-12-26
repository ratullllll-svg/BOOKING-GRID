import { useEffect, useState } from 'react';
import {
  getNextPresencePhase,
  isPresenceClosing,
  isPresenceMounted,
  MODAL_SPRING_ENTER_MS,
  MODAL_SPRING_EXIT_MS,
  type ModalPresencePhase,
} from '../utils/modalTransition';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useAnimatedPresence(
  open: boolean,
  exitDurationMs = MODAL_SPRING_EXIT_MS,
  enterDurationMs = MODAL_SPRING_ENTER_MS
) {
  const [prevOpen, setPrevOpen] = useState(open);
  const [phase, setPhase] = useState<ModalPresencePhase>(() =>
    open ? 'entering' : 'closed'
  );

  // Sync phase immediately during render when `open` changes so enter/exit keyframes start with zero 1-frame lag.
  let activePhase = phase;
  if (open !== prevOpen) {
    activePhase = getNextPresencePhase(phase, open);
    setPrevOpen(open);
    setPhase(activePhase);
  }

  useEffect(() => {
    const reduced = prefersReducedMotion();
    if (activePhase === 'entering') {
      const timer = window.setTimeout(
        () => setPhase('entered'),
        reduced ? 0 : enterDurationMs
      );
      return () => window.clearTimeout(timer);
    }
    if (activePhase === 'exiting') {
      const timer = window.setTimeout(
        () => setPhase('closed'),
        reduced ? 0 : exitDurationMs
      );
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [activePhase, enterDurationMs, exitDurationMs]);

  return {
    mounted: isPresenceMounted(activePhase),
    isClosing: isPresenceClosing(activePhase),
    phase: activePhase,
  };
}
