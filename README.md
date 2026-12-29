# Storeys

A tower-building management game for the browser. Build offices, flats, cafés and hotels, keep the lifts moving, and climb from one star to five.

It is an original game in the tower-sim genre, with its own name, art, rules and balance.

## Play

Open `index.html` in a browser. There is no build step and there are no dependencies. The game saves to that browser every night (game time); the menu has a save code for moving a tower elsewhere.

## Lifts

Lifts and stairs sit on their own layer (`way`) in front of rooms (`occ`), so they can cross finished floors. Each lift has a timetable: how many cars run, and where idle ones wait, for four periods on weekdays and weekends. New lifts set their own timetable: every midnight they look at who rode and how long they waited, then choose where idle cars wait and how many run. Changing anything by hand takes over. Stops can be switched off per floor. Service lifts carry only couriers and cleaners, whose trolleys take two or three places in a passenger lift.

From two stars, you can build escalators, for $32,000 and $500 a day, or upgrade a staircase for the difference in price. An escalator moves people more than twice as fast, and they will ride three in a row where they would climb only one or two flights of stairs. Trolleys still need a lift. Scenarios leave escalators out.

An express lift stops at the street, basements, every 10th floor and any floor with a sky lobby (at least 8 open lobby tiles, floor 5 or higher).

## Demand

The city wants a limited number of workers, residents and hotel guests, counted in people. Demand grows with the star rating, and the markets feed each other: homes attract firms, firms attract residents, and offices and leisure attract guests. Booms and slumps show a week ahead. Too many rooms stand empty and pull rents down in that market. Prices and advertising campaigns shift demand.

Scenarios have no market and leave out the newer rooms, because their medals were set without them. Towers saved before demand existed get a week to adjust.

## Star ratings

| Stars | Population | Approval | Also needed |
|---|---|---|---|
| 2 | 130 | 55% | 3 kinds of tenant room or business, held for 12 hours |
| 3 | 500 | 60% | 6 kinds, held for 36 hours |
| 4 | 1,000 | 65% | Metro station and a passed inspection, held for 48 hours |
| 5 | 2,500 | 70% | Observatory and two delighted VIPs, held for 72 hours |

Towers can rise to floor 100 and go down to basement 15.

## Code

- `src/sim.js`: room catalogue (`D`), state, routing, people, lifts, schedules, economy, building rules, saves
- `src/market.js`: demand for offices, homes and hotel rooms, forecasts and advertising
- `src/city.js`: decisions, timed effects, milestones, and the people you can click
- `src/guests.js`: waste rounds, the inspector and VIP guests
- `src/trade.js`: business queues, daily figures and complaints
- `src/render.js`: canvas drawing
- `src/audio.js`: synthesised effects and ambience, no audio files
- `src/timetable.js`: timetables that set themselves, and the tips on the timetable screen
- `src/insight.js`: hourly lift logs, what each lift needs, and the places that hints point to
- `src/deals.js`: contracts from the city and the landmark goal
- `src/alarm.js`: emergencies, security guards and outside help
- `src/scenes.js`: scenarios, their goals and medals, in a save slot of their own
- `src/ui.js`: interface, input, main loop

The files are plain scripts sharing one scope, loaded in that order, so the game also runs from `file://`. Most balance numbers are in `D`, `STAR` and `TAX` at the top of `sim.js`.

## Releasing

Raise the `?v=` number on every script and the stylesheet in `index.html`, so browsers fetch the new files instead of mixing them with cached ones. Menu > Show frame rate displays it.

## Tests

Difficulty lives in `LEVELS` in `src/sim.js` (Relaxed, Standard, Tough). To compare settings, run `runBuilder` from `tests/builder.js` with `S.lvl` set after `starter()`.

`tests/scenes.js` holds a scripted player for each scenario: `playScene('heat', 'one')` plays Heatwave with a single security room. Medal thresholds come from its runs.

New games start on an empty lot. `tests/playtest.py` plays one from nothing to five stars with the builder in `tests/builder.js`; other tests load a small ready-made tower from `tests/sample.js`. `python3 tests/features.py` clicks through each feature.

`python3 tests/fuzz.py` builds, demolishes and reloads at random to catch freezes, and names the action that caused one.

`python3 tests/sounds.py` renders every effect offline, checks level and length, and writes WAVs to `tests/shots/`.

`python3 tests/playtest.py` has a scripted builder play up to 200 days in headless Chromium and prints progress and page errors. It needs `pip install playwright` and `playwright install chromium`.
