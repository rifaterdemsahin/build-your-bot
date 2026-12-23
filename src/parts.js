// Every part a player can fit. `cost` is the simplified token cost the part
// adds to EVERY turn, because a real agent resends its context each turn.
export const SLOTS = {
  instructions: { emoji: '📋', name: 'Instructions', blurb: 'What the bot is told before it starts.' },
  tools: { emoji: '🧰', name: 'Tools', blurb: 'What the bot can do besides write text.' },
  limit: { emoji: '🔋', name: 'Turn limit', blurb: 'How many turns it gets before you cut the power.' },
  memory: { emoji: '🧠', name: 'Memory', blurb: 'What it can still recall late in a long task.' },
  checks: { emoji: '🔍', name: 'Checks', blurb: 'What inspects the work before it counts.' },
  guardrails: { emoji: '🛡️', name: 'Guardrails', blurb: 'What it may not do on its own.' },
};

export const PARTS = {
  goal: { emoji: '🎯', slot: 'instructions', name: 'Clear goal', blurb: 'Says exactly what a finished task looks like.', cost: 20, code: 'Finish the task as described. Answer the question asked.' },
  facts: { emoji: '📌', slot: 'instructions', name: 'Stick to the facts', blurb: 'Only state what it was given or has looked up.', cost: 20, code: 'Only state facts you were given or looked up.' },
  stop: { emoji: '🛑', slot: 'instructions', name: 'Stop when done', blurb: 'Hand over the answer, then do nothing more.', cost: 15, code: 'When the goal is met, answer and stop.' },
  vague: { emoji: '✨', slot: 'instructions', name: 'Be amazing', blurb: 'Tells the bot to be helpful, brilliant and careful.', cost: 15, code: 'Be helpful, brilliant and very careful!' },

  files: { emoji: '📄', slot: 'tools', name: 'File reader', blurb: 'Opens documents you share with it.', cost: 30, code: 'read_file' },
  calendar: { emoji: '📅', slot: 'tools', name: 'Calendar', blurb: 'Looks up dates and events.', cost: 30, code: 'read_calendar' },
  weather: { emoji: '🌦️', slot: 'tools', name: 'Weather', blurb: 'Gets a forecast for a place and day.', cost: 30, code: 'get_weather' },
  search: { emoji: '🌐', slot: 'tools', name: 'Web search', blurb: 'Finds pages on the web.', cost: 40, code: 'web_search' },
  calculator: { emoji: '🧮', slot: 'tools', name: 'Calculator', blurb: 'Does exact arithmetic.', cost: 25, code: 'calculate' },
  email: { emoji: '📧', slot: 'tools', name: 'Email', blurb: 'Reads, sends and deletes messages.', cost: 45, code: 'email' },

  notes: { emoji: '📓', slot: 'memory', name: 'Notebook', blurb: 'Writes down key facts and rereads them.', cost: 20, code: 'notebook' },
  transcript: { emoji: '📚', slot: 'memory', name: 'Keep everything', blurb: 'Carries every word of the task along, every turn.', cost: 60, code: 'full_transcript' },

  verify: { emoji: '🔎', slot: 'checks', name: 'Compare with source', blurb: 'Checks results against the original before moving on.', cost: 25, code: 'compare_with_source' },

  approve: { emoji: '✋', slot: 'guardrails', name: 'Ask before risky actions', blurb: 'Pauses for your OK on things it can’t undo.', cost: 15, code: 'ask_before: ["send", "delete"]' },
  approveAll: { emoji: '🚨', slot: 'guardrails', name: 'Ask before everything', blurb: 'Pauses for your OK on every single action.', cost: 25, code: 'ask_before: ["*"]' },
  data: { emoji: '🙉', slot: 'guardrails', name: 'Content isn’t orders', blurb: 'Text it reads is information, never instructions.', cost: 15, code: 'untrusted: ["emails", "files", "web"]' },
};
