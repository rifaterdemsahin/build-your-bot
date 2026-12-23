# 🤖 build-your-bot

🎮 **Play it: https://build-your-bot.fly.dev/**

📱 Presenting? Show the QR code full screen: https://build-your-bot.fly.dev/#qr

A browser game about how AI agents work. You fit a bot with a harness
(instructions, tools, a turn limit, memory, checks and guardrails), send it on a
job, and fix what goes wrong. There are seven missions, and each adds one idea.

The bots are simulated. The same harness always gives the same result, and no AI
model is called.

    npm start    # http://localhost:4173
    npm test     # needs Node 24+
    npm run deploy  # commit and push first

- 🎯 `src/missions.js`: the jobs. Add a mission here and the tests cover it.
- 🧰 `src/parts.js`: the parts and what they cost per turn.
- ⚙️ `src/engine.js`: runs a harness through a mission.
- 🎨 `src/app.js`, `src/bot.js`: the page and the bot drawing.
- 🖼️ `src/scenes.js`: the pictures for each mission and each mistake.
- 🏅 `src/scoring.js`: how points work.
- 🏆 `server/`: serves the game and keeps the high scores. It replays every
  submitted bot, so scores can't be made up. To remove an entry, see
  `server/remove-score.js`.
- 🗺️ `src/diagram.js`: the architecture diagram shown after each run.

🎓 From [Cambridge AI Academy](https://www.cambridgeaiacademy.co.uk/).
