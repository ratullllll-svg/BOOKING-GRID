import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNextPresencePhase,
  isPresenceClosing,
  isPresenceMounted,
  MODAL_SPRING_ENTER_MS,
  MODAL_SPRING_EXIT_MS,
  POPOVER_SPRING_ENTER_MS,
  POPOVER_SPRING_EXIT_MS,
} from './modalTransition.ts';

test('Modal presence transitions cleanly through closed -> entering -> entered -> exiting -> closed', () => {
  let phase = getNextPresencePhase('closed', true);
  assert.equal(phase, 'entering');
  assert.equal(isPresenceMounted(phase), true);
  assert.equal(isPresenceClosing(phase), false);

  phase = 'entered';
  assert.equal(getNextPresencePhase(phase, true), 'entered');

  phase = getNextPresencePhase(phase, false);
  assert.equal(phase, 'exiting');
  assert.equal(isPresenceMounted(phase), true);
  assert.equal(isPresenceClosing(phase), true);

  assert.equal(getNextPresencePhase('closed', false), 'closed');
  assert.equal(isPresenceMounted('closed'), false);
});

test('Rapidly reopening during exit transitions immediately back to entering', () => {
  const reopened = getNextPresencePhase('exiting', true);
  assert.equal(reopened, 'entering');
  assert.equal(isPresenceClosing(reopened), false);
});

test('Spring enter and exit durations maintain responsive SaaS latency budgets', () => {
  assert.ok(MODAL_SPRING_ENTER_MS >= 300 && MODAL_SPRING_ENTER_MS <= 420);
  assert.ok(MODAL_SPRING_EXIT_MS >= 160 && MODAL_SPRING_EXIT_MS <= 260);
  assert.ok(POPOVER_SPRING_ENTER_MS >= 260 && POPOVER_SPRING_ENTER_MS <= 380);
  assert.ok(POPOVER_SPRING_EXIT_MS >= 140 && POPOVER_SPRING_EXIT_MS <= 220);
});
