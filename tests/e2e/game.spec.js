import { test, expect } from "@playwright/test";
import { layout } from "../../src/kitchen.js";

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/?halloween=0&christmas=0");   // Halloween (October) and Christmas (12 November to 6 January) have their own tests at the end
});
test.afterEach(() => expect(errors).toEqual([]));

const tool = (page, name) => page.locator("#tray").getByRole("button", { name, exact: true });
const step = page => page.locator("#tray").getAttribute("data-step");
const canvas = page => page.locator("#work-canvas");
const chip = (page, name) => page.locator("#steps").getByRole("button", { name, exact: true });
const binName = { pepperoni: "Pepperonis", mushroom: "Mushrooms", olive: "Olives", pepper: "Green peppers", pineapple: "Pineapples", basil: "Basil leaves" };
const dotsOn = (page, id) => page.locator(`.line[data-id="${id}"] .dots i.on`);

async function readOrder(page) {
  const sauce = await page.locator(".sauce-line").getAttribute("data-sauce");
  const cheese = await page.locator(".cheese-line").getAttribute("data-cheese") === "true";
  const toppings = {};
  for (const l of await page.locator(".ticket .line[data-id]").all()) toppings[await l.getAttribute("data-id")] = +(await l.getAttribute("data-count"));
  return { sauce, cheese, toppings };
}

// The kitchen as the game lays it out, with the given station in focus, in page coordinates.
async function kitchen(page, focus) {
  const b = await canvas(page).boundingBox();
  const L = layout(Math.floor(b.width), Math.floor(b.height), focus);
  const move = (x, y) => ({ x: b.x + x, y: b.y + y });
  const o = L.oven, c = L.counter;
  return {
    board: (fx = 0, fy = 0) => move(L.board.x + fx * L.board.r, L.board.y + fy * L.board.r),
    oven: () => move(o.x + o.s / 2, o.y + o.s * .62),
    cut: (fx = 0, fy = 0) => move(c.cut.x + fx * c.cut.r, c.cut.y + fy * c.cut.r),
    box: () => move(c.box.x + c.box.s / 2, c.box.y + c.box.s / 2),
    r: L.board.r,
  };
}
const tap = (page, p) => page.mouse.click(p.x, p.y);
// The i-th spot of a spiral over the pizza on the board.
const spot = i => [Math.cos(i * 2.4) * (.12 + .05 * (i % 9)), Math.sin(i * 2.4) * (.12 + .05 * (i % 9))];

async function roll(page) {
  const k = await kitchen(page, "board");
  for (let i = 0; i < 40 && await step(page) === "roll"; i++) {
    await page.mouse.move(k.board(0, -.6).x, k.board(0, -.6).y, { steps: 5 });
    await page.mouse.move(k.board(0, .6).x, k.board(0, .6).y, { steps: 5 });
  }
  await expect.poll(() => step(page)).toBe("sauce");
}
// Taps n spots on the board pizza with what's in your hand.
async function tapSpots(page, n, from = 0) {
  const k = await kitchen(page, "board");
  for (let i = from; i < from + n; i++) await tap(page, k.board(...spot(i)));
}
// As much sauce and cheese (if any) as we like, then on to the toppings by tapping the stage chips.
async function sauceAndCheese(page, sauce = "tomato", cheese = true) {
  await tool(page, sauce === "tomato" ? "Tomato sauce" : "Pesto sauce").click();
  await tapSpots(page, 4);
  if (cheese) {
    await chip(page, "Cheese").click();
    await tool(page, "Cheese").click();
    await tapSpots(page, 3);
  }
  await chip(page, "Toppings").click();
  await expect.poll(() => step(page)).toBe("top");
}
// Picks a topping up from its box, unless it's already in your hand (it stays there after each one).
async function holdTopping(page, id) {
  const bin = tool(page, binName[id]);
  if (await bin.getAttribute("aria-pressed") !== "true") await bin.click();
}
async function decorate(page, id, i) {
  const k = await kitchen(page, "board");
  await holdTopping(page, id);
  await tap(page, k.board(...spot(i)));
}
async function bake(page) {
  await tool(page, "Peel").click();
  await tap(page, (await kitchen(page, "board")).board());
  await expect.poll(() => step(page)).toBe("bake");
  const k = await kitchen(page, "oven");
  await tap(page, k.oven());
  for (let i = 0; i < 4; i++) { await tool(page, "Wood").click(); await tap(page, k.oven()); }
  await expect(page.locator("#tool-peel.pulse")).toBeVisible({ timeout: 20_000 });
  await tool(page, "Peel").click();
  await tap(page, k.oven());
  await tap(page, (await kitchen(page, "counter")).cut());
  await expect.poll(() => step(page)).toBe("cut");
}
async function cutBoxServe(page) {
  const k = await kitchen(page, "counter");
  await tool(page, "Cutter").click();
  for (const [x, y] of [[.8, 0], [0, .8], [.6, .6], [-.6, .6]]) await tap(page, k.cut(x, y));
  await expect.poll(() => step(page)).toBe("serve");
  await tap(page, k.cut());
  await tap(page, k.box());
  await tap(page, k.box());
  await page.locator("#creature").click({ force: true });
}

test("opens with a hungry monster and a ball of dough", async ({ page }) => {
  await expect(page).toHaveTitle("Pizza Party");
  await expect(page.locator("#creature")).toHaveAttribute("aria-label", /hungry monster who wants/);
  await expect(page.locator("#steps li")).toHaveCount(7);
  await expect(page.locator("#steps li.now")).toContainText("Roll");
  await expect(page.locator("#hint")).toHaveText("Move the rolling pin over the dough");
  await expect(canvas(page)).toBeVisible();
});

test("rolling needs no click: just move over the dough", async ({ page }) => {
  await roll(page);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("making the pizza on the order, baking, cutting, boxing and serving it", async ({ page }) => {
    const order = await readOrder(page);
    await roll(page);
    await sauceAndCheese(page, order.sauce, order.cheese);
    let n = 0;
    for (const [id, count] of Object.entries(order.toppings)) for (let i = 0; i < count; i++) await decorate(page, id, n++);
    await expect(page.locator(".ticket .line.full")).toHaveCount(3 + Object.keys(order.toppings).length);
    await bake(page);
    await cutBoxServe(page);
    await expect(page.locator("#shelf > div")).toHaveCount(1, { timeout: 10_000 });
    await expect.poll(() => step(page), { timeout: 10_000 }).toBe("roll");
  });

  test("sauces mix, but a sauce that isn't on the order must come off before the peel will take the pizza", async ({ page }) => {
    const order = await readOrder(page);
    const [wrong, right] = order.sauce === "tomato" ? ["Pesto sauce", "Tomato sauce"] : ["Tomato sauce", "Pesto sauce"];
    await roll(page);
    await tool(page, right).click();
    await tapSpots(page, 2);
    await expect(page.locator(".sauce-line.full")).toBeVisible();
    await tool(page, wrong).click();                         // a ladle of the other sauce on top: both stay
    await tapSpots(page, 1, 2);
    await expect(page.locator("#announce")).toContainText("for this monster");
    await expect(page.locator(".sauce-line.full")).toHaveCount(0);
    await chip(page, "Cheese").click();                      // the first monsters always want cheese
    await tool(page, "Cheese").click();
    await tapSpots(page, 2);
    await chip(page, "Toppings").click();
    let n = 0;
    for (const [id, count] of Object.entries(order.toppings)) for (let i = 0; i < count; i++) await decorate(page, id, n++);
    await tool(page, "Peel").click();
    await tap(page, (await kitchen(page, "board")).board());
    await expect(page.locator("#hint")).toContainText("Take it off");   // shown, not only spoken
    await expect(page.locator("#steps li.need")).toContainText("Sauce");
    expect(await step(page)).toBe("top");
    await chip(page, "Sauce").click();                       // back to the sauce, toppings and all
    await tool(page, "Take some off").click();               // the last ladle was the wrong one
    await expect(page.locator(".sauce-line.full")).toBeVisible();
    await chip(page, "Toppings").click();
    await tool(page, "Peel").click();
    await tap(page, (await kitchen(page, "board")).board());
    await expect.poll(() => step(page)).toBe("bake");
  });

  test("sauce and cheese can be any amount, and you can go back for more", async ({ page }) => {
    await page.getByRole("button", { name: "Free play" }).click();
    await roll(page);
    await expect(tool(page, "Take some off")).toBeDisabled();
    await tool(page, "Tomato sauce").click();
    await tapSpots(page, 1);                                  // just one ladle
    await tool(page, "Take some off").click();               // takes it off again, ladle still in hand
    await expect(tool(page, "Tomato sauce")).toHaveAttribute("aria-pressed", "true");
    await expect(tool(page, "Take some off")).toBeDisabled();
    await tapSpots(page, 1);
    await tool(page, "Pesto sauce").click();                 // and some pesto too
    await tapSpots(page, 1, 1);
    await chip(page, "Toppings").click();                    // skip the cheese for now
    await expect(page.locator("#steps li.done")).toHaveCount(2); // rolled and sauced
    await decorate(page, "olive", 5);
    await chip(page, "Cheese").click();                      // and come back for it
    await tool(page, "Cheese").click();
    await tapSpots(page, 1);
    await chip(page, "Toppings").click();
    await expect(page.locator("#steps li.done")).toHaveCount(3);
    await tool(page, "Peel").click();
    await tap(page, (await kitchen(page, "board")).board());
    await expect.poll(() => step(page)).toBe("bake");
  });

  test("toppings are picked up and put down by hand, and can be moved", async ({ page }) => {
    const order = await readOrder(page);
    await roll(page);
    await sauceAndCheese(page, order.sauce, order.cheese);
    const [id] = Object.keys(order.toppings);
    const k = await kitchen(page, "board");
    await tool(page, binName[id]).click();
    await expect(tool(page, binName[id])).toHaveAttribute("aria-pressed", "true");
    await expect(dotsOn(page, id)).toHaveCount(0);   // still in the hand
    await tap(page, k.board(.3, .2));
    await expect(dotsOn(page, id)).toHaveCount(1);
    await expect(tool(page, binName[id])).toHaveAttribute("aria-pressed", "true");   // still holding it...
    await tap(page, k.board(-.3, .3));               // ...so another one goes straight down
    await expect(dotsOn(page, id)).toHaveCount(2);
    await tool(page, "Take one off").click();        // takes the last one off, and keeps the hand full
    await expect(dotsOn(page, id)).toHaveCount(1);
    await expect(tool(page, binName[id])).toHaveAttribute("aria-pressed", "true");
    await tool(page, binName[id]).click();           // tapping the box again puts it back
    await expect(tool(page, binName[id])).toHaveAttribute("aria-pressed", "false");
    await tap(page, k.board(.3, .2));                // pick one up off the pizza...
    await expect(dotsOn(page, id)).toHaveCount(0);
    await tap(page, k.board(-.3, -.3));              // ...and put it somewhere else
    await expect(dotsOn(page, id)).toHaveCount(1);
    await expect(tool(page, binName[id])).toHaveAttribute("aria-pressed", "false");  // moving one is just that one
    await expect(dotsOn(page, id)).toHaveCount(1);
  });

  test("a topping stays in your hand until you pick up another or the pizza is full, and the peel still pulses", async ({ page }) => {
    const order = await readOrder(page);
    await roll(page);
    await sauceAndCheese(page, order.sauce, order.cheese);
    let n = 0;
    for (const [id, m] of Object.entries(order.toppings)) for (let i = 0; i < m; i++) await decorate(page, id, n++);
    const last = Object.keys(order.toppings).at(-1);
    await expect(tool(page, binName[last])).toHaveAttribute("aria-pressed", "true");   // the last one is still in your hand...
    await expect(page.locator("#tool-peel.pulse")).toBeVisible();                       // ...and the peel says it's ready all the same

    const other = Object.keys(binName).find(id => id !== last);
    await tool(page, binName[other]).click();                                            // picking up another swaps them
    await expect(tool(page, binName[other])).toHaveAttribute("aria-pressed", "true");
    await expect(tool(page, binName[last])).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("#tray .bin[aria-pressed=true]")).toHaveCount(1);

    const k = await kitchen(page, "board");
    for (; n < 24; n++) {                                                                // MAX_TOPPINGS
      await expect(tool(page, binName[other])).toHaveAttribute("aria-pressed", "true");
      await tap(page, k.board(...spot(n)));
    }
    await expect(tool(page, binName[other])).toHaveAttribute("aria-pressed", "false");  // the pizza is full, so it goes back
    await expect(page.locator("#tray .bin[aria-pressed=true]")).toHaveCount(0);
    await tool(page, binName[other]).click();
    await expect(page.locator("#announce")).toContainText("The pizza is full!");
    await expect(page.locator("#tray .bin[aria-pressed=true]")).toHaveCount(0);
    await tool(page, "Take one off").click();                                            // with room again, it can come back out
    await tool(page, binName[other]).click();
    await expect(tool(page, binName[other])).toHaveAttribute("aria-pressed", "true");
  });

  test("too many toppings must come off before the peel will take the pizza", async ({ page }) => {
    const order = await readOrder(page);
    await roll(page);
    await sauceAndCheese(page, order.sauce, order.cheese);
    const [id] = Object.keys(order.toppings);
    let n = 0;
    for (const [k, m] of Object.entries(order.toppings)) for (let i = 0; i < m; i++) await decorate(page, k, n++);
    await decorate(page, id, n++);
    await expect(page.locator(`.line[data-id="${id}"] .extra`)).toHaveText("+1");
    await tool(page, "Peel").click();
    await tap(page, (await kitchen(page, "board")).board());
    await expect(page.locator("#announce")).toContainText("Not yet");
    expect(await step(page)).toBe("top");
    await tool(page, "Take one off").click();          // puts the peel back
    await tool(page, "Take one off").click();          // takes the extra topping off
    await expect(page.locator(`.line[data-id="${id}"] .extra`)).toBeHidden();
    await expect(page.locator("#tool-peel.pulse")).toBeVisible();
  });

  test("the toppings must be spread out, with something on every slice", async ({ page }) => {
    const order = await readOrder(page);
    await roll(page);
    await sauceAndCheese(page, order.sauce, order.cheese);
    const pile = async () => (await kitchen(page, "board")).board(.45, .18);   // all in one slice
    for (const [id, m] of Object.entries(order.toppings)) for (let i = 0; i < m; i++) { await holdTopping(page, id); await tap(page, await pile()); }
    await expect(page.locator(".ticket .line[data-id].full")).toHaveCount(Object.keys(order.toppings).length);
    await expect(page.locator(".spread-line .slices path.on")).toHaveCount(1);
    await expect(page.locator(".spread-line")).not.toHaveClass(/full/);
    await tool(page, "Peel").click();
    await tap(page, (await kitchen(page, "board")).board());
    await expect(page.locator("#announce")).toContainText("Seven slices have nothing on them");
    expect(await step(page)).toBe("top");
    await tool(page, "Peel").click();                  // put the peel back
    for (let i = 1; i < 8; i++) {                      // move one from the pile onto each bare slice
      const a = (i + .5) * Math.PI / 4;
      await tap(page, await pile());
      await tap(page, (await kitchen(page, "board")).board(Math.cos(a) * .4, Math.sin(a) * .4));
    }
    await expect(page.locator(".spread-line")).toHaveClass(/full/);
    await expect(page.locator("#tool-peel.pulse")).toBeVisible();
    await bake(page);
  });

  test("the cheese is on the order, and the peel waits for it", async ({ page }) => {
    const order = await readOrder(page);
    expect(order.cheese).toBe(true);                   // the first monsters always want cheese
    await expect(page.locator(".cheese-line")).toHaveText("Cheese");
    await roll(page);
    await sauceAndCheese(page, order.sauce, false);
    let n = 0;
    for (const [id, count] of Object.entries(order.toppings)) for (let i = 0; i < count; i++) await decorate(page, id, n++);
    await expect(page.locator(".cheese-line")).not.toHaveClass(/full/);
    await expect(chip(page, "Cheese").locator("xpath=..")).toHaveClass(/need/);
    await tool(page, "Peel").click();
    await tap(page, (await kitchen(page, "board")).board());
    await expect(page.locator("#announce")).toContainText("It needs cheese");
    await tool(page, "Peel").click();
    await chip(page, "Cheese").click();
    await tool(page, "Cheese").click();
    await tapSpots(page, 2);
    await expect(page.locator(".cheese-line")).toHaveClass(/full/);
    await chip(page, "Toppings").click();
    await expect(page.locator("#tool-peel.pulse")).toBeVisible();
  });

  test("free play, all by keyboard, and five pizzas make a party", async ({ page }) => {
    test.setTimeout(240_000);
    await page.getByRole("button", { name: "Free play" }).click();
    await expect(page.locator(".ticket .any")).toHaveText("Any pizza you like!");
    const enter = () => canvas(page).press("Enter");
    const pickUp = name => tool(page, name).press("Enter");
    const enterWhile = async during => { for (let i = 0; i < 40 && await step(page) === during; i++) await enter(); await expect.poll(() => step(page)).not.toBe(during); };
    for (let n = 1; n <= 5; n++) {
      await enterWhile("roll");
      await pickUp("Tomato sauce"); await enter(); await enter();
      await chip(page, "Cheese").press("Enter");
      await pickUp("Cheese"); await enter(); await enter();
      await chip(page, "Toppings").press("Enter");
      await pickUp("Olives"); await enter();
      await pickUp("Peel"); await enter(); await enter();               // onto the peel, into the oven
      for (let i = 0; i < 4; i++) { await pickUp("Wood"); await enter(); }
      await expect(page.locator("#tool-peel.pulse")).toBeVisible({ timeout: 20_000 });
      await pickUp("Peel"); await enter(); await enter();               // out of the oven, onto the counter
      await expect.poll(() => step(page)).toBe("cut");
      await pickUp("Cutter"); await enterWhile("cut");
      await expect.poll(() => step(page)).toBe("serve");
      await enter(); await enter();                                     // pick up the pizza, into the box
      await enter();                                                    // pick up the box
      await page.locator("#creature").press("Enter");
      if (n < 5) {
        await expect(page.locator("#shelf > div")).toHaveCount(n, { timeout: 10_000 });
        await expect.poll(() => step(page), { timeout: 10_000 }).toBe("roll");
      }
    }
    const party = page.getByRole("dialog", { name: "Pizza party" });
    await expect(party).toBeVisible({ timeout: 10_000 });
    await expect(party.locator(".guest")).toHaveCount(5);
    await party.getByRole("button", { name: "End the party" }).click();
    await expect(party).toHaveCount(0);
    await expect.poll(() => step(page)).toBe("roll");
  });
});

// The theme chooser opens from the button in the top bar.
async function pickTheme(page, name) {
  await page.locator("#theme-btn").click();
  await page.getByRole("radio", { name }).click();
  await expect(page.locator("#theme-pop")).toBeHidden();
}
const themeRadio = (page, name) => page.getByRole("radio", { name, includeHidden: true });

test.describe("at Halloween", () => {

  test("the monsters come in costume", async ({ page }) => {
    await page.goto("/?halloween=1");
    await expect(page.locator("body")).toHaveClass(/halloween/);
    await expect(page.locator("#theme-btn .look-halloween")).toBeVisible();
    await expect(page.locator("#creature .costume")).toHaveCount(1);
  });

  test("picking Halloween in the theme chooser turns it on at any time, and is remembered", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 4, 12, 10, 0));   // May
    await page.goto("/");
    await expect(themeRadio(page, "Auto")).toBeChecked();
    await expect(page.locator("#creature .costume")).toHaveCount(0);
    await pickTheme(page, "Halloween");
    await expect(page.locator("body")).toHaveClass(/halloween/);
    await expect(page.locator("#creature .costume")).toHaveCount(1);
    await page.reload();
    await expect(themeRadio(page, "Halloween")).toBeChecked();
    await expect(page.locator("body")).toHaveClass(/halloween/);
    await pickTheme(page, "Everyday");
    await expect(page.locator("#creature .costume")).toHaveCount(0);
    await page.reload();
    await expect(themeRadio(page, "Everyday")).toBeChecked();
    await expect(page.locator("body")).not.toHaveClass(/halloween/);
  });

  test("is on in October on Auto", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 9, 31, 18, 0));
    await page.goto("/");
    await expect(themeRadio(page, "Auto")).toBeChecked();
    await expect(page.locator("body")).toHaveClass(/halloween/);
  });

  test("the theme chooser closes with a tap elsewhere or Esc, and fits on a small phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/");
    const pop = page.locator("#theme-pop");
    await page.locator("#theme-btn").click();
    await expect(pop).toBeVisible();
    await expect(page.locator("#theme-btn")).toHaveAttribute("aria-expanded", "true");
    const box = await pop.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    await page.keyboard.press("Escape");
    await expect(pop).toBeHidden();
    await page.locator("#theme-btn").click();
    await page.mouse.click(180, 600);
    await expect(pop).toBeHidden();
  });

  test("every ingredient has a spooky version", async ({ page }) => {
    await page.goto("/?halloween=1");
    await expect(page.locator(".sauce-line")).toContainText(/Pumpkin sauce|Slime sauce/);
    await expect(page.locator(".cheese-line")).toHaveText("Cobweb cheese");
    await roll(page);
    await expect(tool(page, "Pumpkin sauce")).toBeVisible();
    await expect(tool(page, "Slime sauce")).toBeVisible();
    await chip(page, "Cheese").click();
    await expect(tool(page, "Cobweb cheese")).toBeVisible();
    await chip(page, "Toppings").click();
    for (const name of ["Pumpkin pepperonis", "Ghost mushrooms", "Spider olives", "Eyeball peppers", "Candy corn pineapples", "Basil bats"])
      await expect(tool(page, name)).toBeVisible();
    await pickTheme(page, "Everyday");                 // and back again, straight away
    await expect(tool(page, "Mushrooms")).toBeVisible();
    await expect(page.locator(".cheese-line")).toHaveText("Cheese");
  });

  test("the top bar still fits on a small phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/?halloween=1");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const bar = await page.locator(".bar").boundingBox(), mute = await page.locator("#mute").boundingBox();
    expect(mute.x + mute.width).toBeLessThanOrEqual(bar.x + bar.width + 1);
  });
});

test.describe("at Christmas", () => {

  test("the monsters come dressed for Christmas", async ({ page }) => {
    await page.goto("/?christmas=1");
    await expect(page.locator("body")).toHaveClass(/christmas/);
    await expect(page.locator("#theme-btn .look-christmas")).toBeVisible();
    await expect(page.locator("#creature .costume").first()).toBeAttached();
  });

  test("the theme chooser picks one theme at a time, is remembered, and Auto goes back to the date", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 9, 20, 10, 0));   // October: Halloween by the date
    await page.goto("/");
    await expect(page.locator("body")).toHaveClass(/halloween/);
    await pickTheme(page, "Christmas");
    await expect(page.locator("body")).toHaveClass(/christmas/);
    await expect(page.locator("body")).not.toHaveClass(/halloween/);
    await expect(themeRadio(page, "Auto")).not.toBeChecked();
    await page.reload();
    await expect(themeRadio(page, "Christmas")).toBeChecked();
    await pickTheme(page, "Auto");
    await expect(page.locator("body")).toHaveClass(/halloween/);
    await expect(page.locator("body")).not.toHaveClass(/christmas/);
    await page.reload();
    await expect(themeRadio(page, "Auto")).toBeChecked();
  });

  test("is on in December on Auto", async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 20, 10, 0));
    await page.goto("/");
    await expect(page.locator("body")).toHaveClass(/christmas/);
    await expect(page.locator("body")).not.toHaveClass(/halloween/);
  });

  test("every ingredient has a Christmas version", async ({ page }) => {
    await page.goto("/?christmas=1");
    await expect(page.locator(".sauce-line")).toContainText(/Cranberry sauce|Pine sauce/);
    await expect(page.locator(".cheese-line")).toHaveText("Snow cheese");
    await roll(page);
    await expect(tool(page, "Cranberry sauce")).toBeVisible();
    await expect(tool(page, "Pine sauce")).toBeVisible();
    await chip(page, "Cheese").click();
    await expect(tool(page, "Snow cheese")).toBeVisible();
    await chip(page, "Toppings").click();
    for (const name of ["Star pepperonis", "Snowy mushrooms", "Wreath olives", "Christmas tree peppers", "Candy cane pineapples", "Holly leaves"])
      await expect(tool(page, name)).toBeVisible();
    await pickTheme(page, "Everyday");                 // and back again, straight away
    await expect(tool(page, "Mushrooms")).toBeVisible();
    await expect(page.locator(".cheese-line")).toHaveText("Cheese");
  });

  test("the top bar still fits on a small phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/?christmas=1");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const bar = await page.locator(".bar").boundingBox(), mute = await page.locator("#mute").boundingBox();
    expect(mute.x + mute.width).toBeLessThanOrEqual(bar.x + bar.width + 1);
  });
});

test("the theme colour follows the theme", async ({ page }) => {
  await page.goto("/?christmas=0&halloween=0");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#fff3e2");
  await page.goto("/?halloween=1");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#2d2347");
  await page.goto("/?christmas=1");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#1f6b3a");
});
