// Pictures for each mission. `story` shows the problem (the last panel is what
// success looks like); `oops` shows each way it can go wrong, keyed by flaw.
export const SCENES = {
  refund: {
    story: [['☕💔', 'Maya’s mug arrived cracked'], ['📜', 'The shop has a refund policy'], ['🙋💬', 'Maya gets a clear, true answer']],
    oops: { goal: '📝☕📝', facts: '🫖🎁💷' },
  },
  picnic: {
    story: [['🧺❓', 'Nobody remembers the time'], ['☁️❓', 'Nobody knows if it will rain'], ['🧺☂️', 'Everyone arrives on time, and dry']],
    oops: { goal: '🥪🥪🥪', calendar: '📅❌', weather: '☀️➡️⛈️' },
  },
  train: {
    story: [['🚆🚆🚆🚆', 'Four train companies'], ['💷❓', 'Four different prices'], ['🎫✅', 'The cheapest ticket for Friday']],
    oops: { goal: '🏨', search: '🤥💷', stop: '🔁🎫❌' },
  },
  dinner: {
    story: [['💌', 'Priya’s message comes first'], ['🍽️🍽️🍽️', 'Then three restaurants to look at'], ['🎂😋', 'Priya gets a dish that suits her']],
    oops: { goal: '🪂', email: '🍕❓', search: '🏚️🤥', memory: '🥜🤢', stop: '🔁🍽️❌' },
  },
  receipts: {
    story: [['🧾🧾🧾', 'Three crumpled receipts'], ['🔢😵', 'Numbers that are easy to misread'], ['💷✅', 'One total you can trust']],
    oops: { goal: '🖋️📜', files: '🤷💷', calculator: '🤯🔢', verify: '£81 ≠ £18', stop: '🧾➕🧾' },
  },
  inbox: {
    story: [['📬🕵️', 'New mail, some of it from strangers'], ['📰📰📰', 'Hundreds of old newsletters'], ['📥✨', 'A tidy inbox with nothing precious lost']],
    oops: { goal: '📰➕📰', email: '📭🤥', data: '🦹📤🧾', approve: '👵🖼️🗑️', approveAll: '😴👆🗑️', stop: '📇🗑️' },
  },
  bakesale: {
    story: [['📝📝', 'A note and a sign-up sheet'], ['🧁❓', 'How many cakes is enough?'], ['📣🧁', 'Enough cake, and volunteers who know the plan']],
    oops: { goal: '🎨', files: '🤷📝', calculator: '🤯🧁', email: '📭🤥', memory: '🕙 ≠ 🕘', verify: '69 ≠ 96', approve: '📧😳', approveAll: '😴👆📧', stop: '📧📧📧' },
  },
};

export const oopsFor = (missionId, part) => (part === 'limit' ? '🪫✂️' : SCENES[missionId].oops[part]);
