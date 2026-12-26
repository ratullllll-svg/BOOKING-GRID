export type ModalPresencePhase = 'closed' | 'entering' | 'entered' | 'exiting';

export const MODAL_SPRING_ENTER_MS = 380;
export const MODAL_SPRING_EXIT_MS = 220;
export const POPOVER_SPRING_ENTER_MS = 320;
export const POPOVER_SPRING_EXIT_MS = 180;

/**
 * Pure state-transition resolver for animated modal/popover presence.
 * Ensures exit animations play fully before unmounting and safely cancels exit on rapid reopen.
 */
export function getNextPresencePhase(
  current: ModalPresencePhase,
  open: boolean
): ModalPresencePhase {
  if (open) {
    if (current === 'closed' || current === 'exiting') {
      return 'entering';
    }
    return current;
  }
  if (current === 'entering' || current === 'entered') {
    return 'exiting';
  }
  return 'closed';
}

export function isPresenceMounted(phase: ModalPresencePhase): boolean {
  return phase !== 'closed';
}

export function isPresenceClosing(phase: ModalPresencePhase): boolean {
  return phase === 'exiting';
}
