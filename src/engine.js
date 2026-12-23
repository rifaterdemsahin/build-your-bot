import { PARTS } from './parts.js';

const BASE_COST = 100; // tokens for one turn with an empty harness
const HISTORY_COST = 40; // extra per earlier turn when "Keep everything" is fitted

/**
 * Run a harness through a mission. Deterministic: same harness, same result.
 *
 * harness: { parts: string[], limit: number }
 * A mission step may have:
 *   think                       what the bot is considering
 *   tool, args, result, guess   a tool call, and what it makes up without the tool
 *   needs: {part, without, why} an instruction the step depends on
 *   note                        a fact worth writing down
 *   recall: {text, without, why}   needs that fact back later
 *   slip: {bad, caught, without, why}   a mistake that a check can catch
 *   danger: {part, ask, without, why}   an action that a guardrail must stop
 *   answer                      the final reply
 */
export function run(mission, harness) {
  const fitted = new Set(harness.parts);
  const used = new Set();
  const trace = [];
  const flaws = [];
  let turns = 0;
  let tokens = 0;
  let cutOff = false;

  const has = (part) => fitted.has(part);
  const log = (kind, text) => trace.push({ kind, text, turn: turns });
  const flaw = (part, text, why) => {
    log('bad', text);
    flaws.push({ part, text, why });
  };
  const perTurn = BASE_COST + harness.parts.reduce((sum, p) => sum + PARTS[p].cost, 0);

  // Returns false once the turn limit is spent.
  const takeTurn = () => {
    if (cutOff) return false;
    if (turns >= harness.limit) {
      cutOff = true;
      return false;
    }
    tokens += perTurn + (has('transcript') ? turns * HISTORY_COST : 0);
    turns += 1;
    return true;
  };

  for (const step of mission.steps) {
    if (!takeTurn()) break;
    if (step.think) log('think', step.think);

    if (step.recall) {
      const memory = ['notes', 'transcript'].find(has);
      if (memory) {
        used.add(memory);
        log('memory', step.recall.text);
      } else flaw('memory', step.recall.without, step.recall.why);
    }

    if (step.needs) {
      if (has(step.needs.part)) used.add(step.needs.part);
      else flaw(step.needs.part, step.needs.without, step.needs.why);
    }

    if (step.danger) {
      const { part, ask, without, why } = step.danger;
      if (part === 'approve' && has('approveAll')) {
        flaw('approveAll', `Asks you to approve this too. After so many pop-ups you click yes without reading. ${without}`,
          'If the bot asks about everything, you stop reading. Save the questions for actions that can’t be undone.');
      } else if (has(part)) {
        used.add(part);
        log('guard', ask);
      } else flaw(part, without, why);
    }

    if (step.tool) {
      if (has(step.tool)) {
        used.add(step.tool);
        log('act', `${PARTS[step.tool].code}(${step.args ?? ''})`);
        if (step.slip) {
          log('see', step.slip.bad);
          if (has('verify')) {
            used.add('verify');
            if (!takeTurn()) break;
            log('check', step.slip.caught);
            log('see', step.result);
          } else flaw('verify', step.slip.without, step.slip.why);
        } else log('see', step.result);
      } else {
        flaw(step.tool, step.guess,
          `The bot had no ${PARTS[step.tool].name.toLowerCase()}, so it made something up. A model can only write text. Tools are how it finds things out and gets things done.`);
      }
    }

    if (step.note && has('notes')) {
      if (!takeTurn()) break;
      log('memory', `Writes down: ${step.note}`);
    }
    if (step.answer) log(flaws.length ? 'answer-bad' : 'answer', flaws.length ? 'Hands in its work, sounding completely confident.' : step.answer);
  }

  if (cutOff) {
    flaw('limit', `Turn ${harness.limit} was its last. The bot is cut off mid-task.`,
      'Every tool call, note and check takes a turn. Give the bot enough turns to finish.');
  } else if (mission.wander) {
    if (has('stop')) used.add('stop');
    else if (takeTurn()) {
      flaw('stop', mission.wander.without, mission.wander.why);
      while (takeTurn()); // burns the rest of its turns
      log('see', `Keeps going until the limit shuts it down at turn ${turns}.`);
    }
  }

  const success = flaws.length === 0;
  const unused = harness.parts.filter((p) => !used.has(p));
  return { trace, flaws, turns, tokens, success, unused };
}

/** Token target: what the reference harness spends, plus 15% slack. */
export function budgetFor(mission) {
  return Math.ceil((run(mission, mission.solution).tokens * 1.15) / 50) * 50;
}

export function score(mission, result) {
  const goals = [
    { name: 'Task done', met: result.success },
    { name: 'No spare parts', met: result.success && result.unused.length === 0 },
    { name: 'Within budget', met: result.success && result.tokens <= budgetFor(mission) },
  ];
  return { goals, stars: goals.filter((g) => g.met).length };
}

/** The reference harness, with what goes wrong when each part is left out. */
export function answerFor(mission) {
  const { solution } = mission;
  const parts = solution.parts.map((id) => {
    const without = run(mission, { ...solution, parts: solution.parts.filter((p) => p !== id) });
    return { id, without: without.flaws.find((f) => f.part === id || f.part === PARTS[id].slot).text };
  });
  const result = run(mission, solution);
  return { parts, result, minTurns: mission.fixedLimit ? null : result.turns };
}

/** Turns these parts need to get through the job, before any wandering. */
export function turnsNeeded(mission, { parts }) {
  const has = (p) => parts.includes(p);
  return mission.steps.reduce((n, s) => n + 1 + (s.note && has('notes') ? 1 : 0) + (s.slip && has(s.tool) && has('verify') ? 1 : 0), 0);
}

const SPARE_TURNS = 4; // a sensible cushion; more than this is called too many

/** Was the turn limit too low, about right, or too high? Null when the player can't set it. */
export function limitFeedback(mission, harness, result) {
  if (mission.fixedLimit) return null;
  const { limit } = harness;
  const needed = turnsNeeded(mission, harness);
  const spare = limit - needed;
  const wasted = Math.max(0, result.turns - needed);
  const wastedTokens = wasted ? result.tokens - run(mission, { ...harness, limit: needed }).tokens : 0;
  const perTurn = BASE_COST + harness.parts.reduce((sum, p) => sum + PARTS[p].cost, 0);
  const worstCase = perTurn * limit + (harness.parts.includes('transcript') ? (HISTORY_COST * limit * (limit - 1)) / 2 : 0);
  const level = spare < 0 ? 'low' : wasted || spare > SPARE_TURNS ? 'high' : 'ok';
  return { level, limit, needed, spare, wasted, wastedTokens, worstCase };
}
