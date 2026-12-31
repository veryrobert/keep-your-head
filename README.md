![Keep your head](card.png)

# Keep your head

A pixel-art history quiz for listeners of *The Rest Is History*. Tom and Dom have fallen through time and are trying to escape the guillotine. Get your history right and help them keep their heads.

**Play it: [kyh.robertfarrelly.com](https://kyh.robertfarrelly.com)**. It works on a phone or a computer, with nothing to install.

<img src="docs/play.gif" width="280" alt="A level opens, a question is answered, and Tom and Dom fall further back in time">

## How it works

You start in 2026 and fall backwards, one place at a time, until you reach a cave in about 45,000 BC. That takes 26 questions.

- **Three lives.** A wrong answer costs one. Lose all three and the blade drops.
- **20 seconds a question.** There is a setting for 60.
- **Five levels.** The further back you go, the older it gets.
- **Something new every day.** Everybody gets the same game on the same day. You can play again as often as you like.
- **The Kaiser.** Once a game you can ask Wilhelm II for a hint. He makes it about himself.

| Level | Years |
|---|---|
| 1. The modern world | 2026 to 1900 |
| 2. Empires and revolutions | 1899 to 1600 |
| 3. Knights and Tudors | 1599 to 1000 |
| 4. The ancient world | AD 999 to 1500 BC |
| 5. The beginning | before 1500 BC |

Right or wrong, Tom or Dom tells you something about the answer that you may not have known.

<p>
<img src="docs/home.png" width="200" alt="The front page: Tom and Dom either side of a guillotine">
<img src="docs/level.png" width="200" alt="Level 3: Tom and Dom talking beside a knight">
<img src="docs/question.png" width="200" alt="A question at Clermont in 1095, with Pope Urban II">
<img src="docs/end.png" width="200" alt="The end of the game: Tom and Dom in the cave with their heads on">
</p>

### Bonus rounds

One in each level.

- **Guess who:** three clues, from hard to easy, spoken by somebody from history.
- **Moment in time:** when did it happen? The closer you get, the better.
- **In order:** drag four events from oldest to newest.
- **Fact or legend:** three stories. Did they happen?
- **Win a life back:** if you have lost one, the guillotine offers a single chance to get it back.

<p>
<img src="docs/bonus-who.png" width="200" alt="Guess who">
<img src="docs/bonus-order.png" width="200" alt="Put these in order">
<img src="docs/bonus-legend.png" width="200" alt="Fact or legend">
<img src="docs/share.png" width="200" alt="The picture you can share at the end">
</p>

## What is in it

- 1,159 questions and 184 sets of guess-who clues, at 184 places
- A picture for every place, drawn in code on a grid of 195 by 150 pixels
- Sound effects made in the browser, and one recorded theme tune

There is no framework. The game is plain JavaScript and canvas.

## Found a mistake?

[Open an issue](https://github.com/veryrobert/keep-your-head/issues) with the question, what is wrong with it, and where you read the right answer. A link is best.

## Adding questions

To suggest one, [open an issue](https://github.com/veryrobert/keep-your-head/issues) with the question, the right answer, three wrong ones and a source.

### What makes a good one

- It is about history: who, what happened, why, when, what came next.
- It makes sense by itself. Name the people, and leave no unexplained "he" or "it".
- It has one right answer. If historians argue about it, leave it out or say whose account it is.
- The three wrong answers are believable: the same kind of thing, from the same age, and about the same length.
- The line afterwards says something new, in the third person, and does not repeat the answer. If the story is doubtful, it says so.
- British or Irish spelling and dates.

| Part | Longest |
|---|---|
| Question | 140 characters |
| Each answer | 36 |
| Line afterwards | 150 |
| Kaiser's hint | 110 |

### How a question is stored

One line of JSON each, in `questions/launch.jsonl`:

```json
{
  "id": "great-fire-05",
  "place": "great-fire",
  "where": "The Great Fire of London",
  "year": "AD 1666",
  "asker": "Samuel Pepys",
  "kind": "question",
  "level": 1,
  "question": "The Great Fire of London started in a baker's shop. Which street was it in?",
  "right": "Pudding Lane",
  "wrong": ["Drury Lane", "Fetter Lane", "Mincing Lane"],
  "after": "The baker was Thomas Farriner. It began soon after midnight, on a Sunday.",
  "hint": "I am told the name makes Englishmen hungry.",
  "game_level": 2
}
```

- `level` is how hard it is, from 1 (nearly everyone knows it) to 4 (one in ten).
- `game_level` is the level of the game it belongs to, which depends on the year.
- `id` is the place and a number. Never use a number twice at the same place.

A guess-who set has `"kind": "clues"`, with `person`, three `clues` and three `wrong` names instead. The clues are the only place where somebody from history says "I".

Then:

1. `node questions/build.js` turns the file into the game's own format. It stops if anything is missing or an answer appears twice.
2. If two questions at one place give each other away, add the pair to `questions/give-each-other-away.txt` and they will never come up together.
3. `node game/test/new.js` plays 15,000 games and checks the rules.
4. Serve `game/` and look at it on a small phone.

A new **place** also needs a picture, at least five questions and a set of clues.

> The working files for steps 1 to 4 are not in this repository yet. It holds the finished game and the scores service.

## What is in this repository

| File | What it is |
|---|---|
| `index.html`, `game.js`, `style.css` | the game |
| `deck-*.js` | the questions (spoilers) |
| `scenes-*.js` | the pictures |
| `theme.js` | the theme tune |
| `worker.js`, `engine.js`, `wrangler.jsonc` | the scores service, a small Cloudflare Worker |

To run it yourself, download it and serve the folder, for example with `npx serve`. High scores need the service, and the game plays without them.

The service keeps a scrambled random key for each player, the name they choose, one score a day, their votes on questions and anything they suggest. It keeps no emails and no addresses.

## Credits

Made by [Robert Farrelly](https://robertfarrelly.com), who also made the theme tune.

Lettering: [Departure Mono](https://departuremono.com) by Helena Zhang. Icons: [Pixelarticons](https://pixelarticons.com) by Gerrit Halfmann, and HackerNoon's Pixel Icon Library.

Unofficial. Made by a listener, and nothing to do with Goalhanger or the hosts.
