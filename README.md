# Pizza Party

![Pizza Party: rolling out the dough and choosing a sauce for a monster's pizza](docs/demo.gif)

A pizza making game for a four-year-old. A hungry monster comes to the counter with an order, and you make its pizza from start to finish in a little kitchen with three stations: the prep board, a brick oven and the counter. The station you're working at gets the most room. Everything works by tapping: tap a tool or ingredient to pick it up, then tap where it should go.

1. **Roll** the ball of dough flat by moving the rolling pin over it. No clicking needed; on a touch screen, rub it with a finger.
2. **Sauce** and **cheese:** pick up the tomato or pesto ladle and tap the pizza to pour sauce where you tap, as much or as little as you like. Sauces mix, so half tomato and half pesto works. The cheese works the same way. "Take some off" removes the last ladle or handful.
3. **Toppings:** decorate by hand. Tap a box (pepperoni, mushrooms, olives, green peppers, pineapple or basil) to pick a topping up, then tap the pizza to put one down. It stays in your hand, so keep tapping to put down more; the monster counts each one out loud. Tap its box again (or another box) when you're done with it. With an empty hand, tap a topping on the pizza to pick it up and move it.
4. **Bake:** pick up the peel, tap the pizza to slide the peel under it, then tap the oven to slide it in. Pick up wood and tap the oven to make the fire hotter, so it bakes faster. The cheese melts and the crust turns golden; it never burns. At the "Ding!", use the peel to take it out and put it on the cutting board.
5. **Cut:** pick up the cutter and tap the edge of the pizza; each cut runs through the middle from where you tap. Four cuts make eight slices.
6. **Serve:** tap the pizza to pick it up and tap the box to put it in. Then pick up the box and give it to the monster, who opens it and gobbles up every slice.

The stage chips along the top (Roll, Sauce, Cheese, Toppings, Bake, Cut, Serve) are buttons: tap one to go to that stage at any time, for example back to the sauce after the toppings are on. Each stage's tools only work where the pizza actually is, and the game moves on by itself when a stage is finished (rolled flat, in the oven, out on the board, cut into eight). In Orders mode the peel won't lift the pizza until it has the ordered sauce (and no other), cheese or no cheese as ordered, the right toppings, and something on every slice.

Tools and toppings stay in your hand until you put them back (tap their button again); a log is one at a time, and so is a topping lifted off the pizza to move it. With a keyboard, Enter on a tool picks it up and Enter on the kitchen uses it.

- **Orders:** each monster wants a sauce, cheese or no cheese, and toppings, shown on its order ticket as pictures and dots, in amounts a real pizza would have: eight to ten of one topping, four to six each of two, or three to five each of three. Orders start with one kind of topping and grow to three. Most monsters want cheese (the first two always do); for one that doesn't, the ticket crosses the cheese out and you skip the Cheese stage. The toppings have to be spread out, too: while you decorate, dashed lines show where the eight slices will be, the ticket's "Every slice" pie fills in, and once the count is right any bare slice glows until a topping is moved onto it. Every fifth monster throws a pizza party.
- **Free play:** make any pizza you like.
- **At Halloween** (all of October) the tablecloth turns purple and orange, the monsters come in costume (a witch's hat, bat wings, a jack-o'-lantern on an antenna or vampire fangs). Every ingredient has a spooky version with its own name: the pepperoni is carved like jack-o'-lanterns, the mushrooms are little ghosts, the olives are spiders, the green pepper rings are googly eyeballs, the pineapple is striped like candy corn, the basil leaves are bats, the tomato sauce is pumpkin, the pesto is slime and the cheese is cobwebs. Every fifth monster throws a Spooky Pizza Party. Grown-ups can pick **Auto** (by the date), **Everyday**, **Halloween** or **Christmas** in the theme chooser from the theme button in the top bar, which is remembered; `?halloween=1` or `?halloween=0` in the address overrides it.
- **At Christmas** (12 November, the day after Remembrance Day, to 6 January) the tablecloth turns red and green, and the monsters come in a Santa hat, reindeer antlers with a red nose, a star on the antenna or an elf hat. Every ingredient has a Christmas version with its own name: the pepperoni is cut into stars, the mushrooms have snow on top, the olives are little wreaths, the green pepper rings are Christmas trees, the pineapple is striped like a candy cane, the basil is holly with red berries, the tomato sauce is cranberry, the pesto is pine and the cheese is snow. Every fifth monster throws a Christmas Pizza Party. The same chooser picks it; `?christmas=1` or `?christmas=0` overrides it.

Live at https://pizza-party-wheat.vercel.app

## Running it

No build step. It's a static page with plain ES modules.

```sh
npm install
npm start          # http://localhost:4173
```

## Tests

```sh
npm run test:unit  # orders, toppings, sauce coverage, baking, kitchen layout (node:test)
npm run test:e2e   # plays the game in Chromium (Playwright)
npm test           # both
```

## Layout

- `index.html`: markup and styles
- `src/pizza.js`: the rules (orders, topping placement and spread, sauce coverage, rolling and baking)
- `src/kitchen.js`: where the board, oven and counter go, and which one a tap lands on
- `src/draw.js`: canvas drawing for the board, pizza, toppings, oven, peel, counter and box
- `src/monster.js`: the monster customers
- `src/halloween.js`: when it's Halloween, and the monsters' costumes
- `src/christmas.js`: when it's Christmas (never at the same time as Halloween), and the monsters' Christmas outfits
- `src/game.js`: everything else, including steps, your hand, input, sound, voice and the party

## Deploying

Pushes to `main` deploy to production through Vercel's GitHub integration; pull requests get preview deployments. Vercel serves the repo root as a static site (`vercel.json`), and `.vercelignore` keeps tests and tooling out. GitHub Actions runs the tests on every push and pull request. Vercel Web Analytics (`src/analytics.js`) counts visits to the live site, without cookies.

The party tune is an original tarantella-style jingle written for the game.
