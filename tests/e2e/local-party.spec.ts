import { expect, test, type Page } from "@playwright/test";

async function addPlayer(page: Page, name: string) {
  await page.getByPlaceholder("Prénom ou pseudo").fill(name);
  await page.getByRole("button", { name: "Ajouter ce joueur" }).click();
  await expect(page.getByRole("list", { name: "Joueurs" }).getByText(name, { exact: true })).toBeVisible();
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function setup(page: Page, names: string[], options: { mode?: string; format?: string; timer?: string } = {}) {
  await page.goto("/jouer");
  await page.waitForLoadState("networkidle");
  for (const n of names) await addPlayer(page, n);
  await page.getByRole("button", { name: /Continuer/ }).click();
  if (options.mode) await page.getByRole("radiogroup", { name: "Mode de jeu" }).getByRole("radio", { name: new RegExp(options.mode) }).click();
  if (options.format) await page.getByRole("radiogroup", { name: "Durée" }).getByRole("radio", { name: options.format }).click();
  if (options.timer) await page.getByRole("radiogroup", { name: "Chrono du quiz" }).getByRole("radio", { name: options.timer }).click();
  await page.getByRole("button", { name: new RegExp(`C'est parti · ${names.length} joueurs`) }).click();
}

/** Joue la partie en cours jusqu'à l'écran de résultats, quel que soit le jeu tiré. */
async function playUntilResults(page: Page) {
  const seen = new Set<string>();
  for (let i = 0; i < 120; i++) {
    await page.waitForTimeout(320);
    if (await page.getByRole("list", { name: "Podium" }).isVisible()) return seen;
    const intro = page.getByRole("button", { name: /^C'est parti/ });
    if (await intro.isVisible()) {
      seen.add((await page.locator("#round-title").textContent()) ?? "");
      await intro.click();
      continue;
    }
    const handoff = page.getByRole("button", { name: /^C'est moi, / });
    if (await handoff.isVisible()) { await handoff.click(); continue; }
    const answers = page.getByRole("group", { name: "Réponses" }).getByRole("button").first();
    if ((await answers.isVisible()) && (await answers.isEnabled())) { await answers.click(); continue; }
    const quizNext = page.getByRole("button", { name: /^(Au tour de|Continuer)/ });
    if (await quizNext.isVisible()) { await quizNext.click(); continue; }
    const reveal = page.getByRole("button", { name: /Révéler la réponse/ });
    if (await reveal.isVisible()) { await reveal.click(); continue; }
    const validate = page.getByRole("button", { name: /Personne n'avait juste|Valider ·/ });
    if (await validate.isVisible()) { await validate.click(); continue; }
    const estimate = page.getByLabel(/^Ton estimation/);
    if (await estimate.isVisible()) {
      await estimate.fill(String(10 + i));
      await page.getByRole("button", { name: /Valider et cacher/ }).click();
      continue;
    }
    const nextRound = page.getByRole("button", { name: "Manche suivante" });
    if (await nextRound.isVisible()) { await nextRound.click(); continue; }
  }
  throw new Error("La partie ne s'est pas terminée");
}

test.describe("Partie locale sur un seul téléphone", () => {
  test("une partie Mix rapide enchaîne 3 jeux différents jusqu'au podium", async ({ page }) => {
    await page.goto("/");
    await expectNoHorizontalScroll(page);
    await page.getByRole("link", { name: "Jouer", exact: false }).first().click();
    await expect(page.getByRole("heading", { name: /Qui est là/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Continuer/ })).toBeDisabled();
    await addPlayer(page, "Léa");
    await addPlayer(page, "Mamie Jo");
    await addPlayer(page, "Hugo");
    // Doublon refusé, accents et casse ignorés.
    await page.getByPlaceholder("Prénom ou pseudo").fill("lea");
    await page.getByRole("button", { name: "Ajouter ce joueur" }).click();
    await expect(page.getByText(/déjà à table/)).toBeVisible();
    await page.getByLabel("Génération de Mamie Jo").selectOption("71+");
    await page.getByLabel("Génération de Hugo").selectOption("11-14");
    await page.getByRole("button", { name: /Continuer/ }).click();

    // Le Mix est sélectionné par défaut ; on règle le niveau et la durée.
    await expect(page.getByRole("radio", { name: /Mix/ })).toHaveAttribute("aria-checked", "true");
    const level = page.getByRole("slider", { name: "Niveau" });
    await level.fill("5");
    await expect(page.getByText("Expert").first()).toBeVisible();
    await page.getByRole("radiogroup", { name: "Durée" }).getByRole("radio", { name: "Rapide" }).click();
    await page.getByRole("radiogroup", { name: "Chrono du quiz" }).getByRole("radio", { name: "Sans chrono" }).click();
    await expectNoHorizontalScroll(page);
    await page.getByRole("button", { name: /C'est parti · 3 joueurs/ }).click();

    const games = await playUntilResults(page);
    expect(games.size).toBe(3);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Bravo|Victoire partagée/);
    await expect(page.getByText("Partie terminée · 3 manches")).toBeVisible();
    await expect(page.getByRole("list", { name: "Classement complet" }).getByRole("listitem")).toHaveCount(3);
    await expectNoHorizontalScroll(page);

    await page.getByRole("button", { name: "La revanche s'impose" }).click();
    await expect(page.getByText("Manche 1 sur 3")).toBeVisible();
  });

  test("Juste chiffre : estimations secrètes puis classement par proximité", async ({ page }) => {
    await setup(page, ["Ana", "Bob"], { mode: "Juste chiffre", format: "Rapide" });
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    await page.getByRole("button", { name: "C'est moi, Ana" }).click();
    // Une valeur hors bornes est refusée avec un message.
    await page.getByLabel(/^Ton estimation/).fill("-999999999");
    await page.getByRole("button", { name: /Valider et cacher/ }).click();
    await expect(page.getByRole("status")).toContainText("Entre");
    await page.getByLabel(/^Ton estimation/).fill("12");
    await page.getByRole("button", { name: /Valider et cacher/ }).click();
    // L'estimation d'Ana n'est plus visible pour Bob.
    await expect(page.getByRole("button", { name: "C'est moi, Bob" })).toBeVisible();
    await page.getByRole("button", { name: "C'est moi, Bob" }).click();
    await expect(page.getByLabel(/^Ton estimation/)).toHaveValue("");
    await page.getByLabel(/^Ton estimation/).fill("40");
    await page.getByRole("button", { name: /Valider et cacher/ }).click();
    await expect(page.getByText("La bonne réponse")).toBeVisible();
    await expect(page.getByRole("list", { name: /Estimations/ }).getByRole("listitem")).toHaveCount(2);
    await expect(page.getByText("+100")).toBeVisible();
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByRole("heading", { name: /remporte la manche|Manche partagée/ })).toBeVisible();
  });

  test("Info ou intox : l'animateur révèle et coche qui avait vu juste", async ({ page }) => {
    await setup(page, ["Ana", "Bob", "Chloé"], { mode: "Info ou intox", format: "Rapide" });
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    await expect(page.getByText("Affirmation 1 sur 5")).toBeVisible();
    await page.getByRole("button", { name: /Révéler la réponse/ }).click();
    await expect(page.getByRole("heading", { name: /^(Info|Intox) !$/ })).toBeVisible();
    await page.getByRole("button", { name: /Bob/ }).click();
    await expect(page.getByRole("button", { name: /Bob/ })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: /Valider · 1 joueur gagne 100 points/ }).click();
    await expect(page.getByText("Affirmation 2 sur 5")).toBeVisible();
  });

  test("le chrono du quiz s'affiche et la pause le fige", async ({ page }) => {
    await setup(page, ["Ana", "Bob"], { mode: "Quiz", timer: "20 s" });
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    await page.getByRole("button", { name: /^C'est moi, / }).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await page.getByRole("button", { name: "Mettre en pause" }).click();
    await expect(page.getByRole("dialog", { name: "Pause" })).toBeVisible();
    await expect(page.getByRole("timer")).toHaveAttribute("aria-label", /pause/);
    await page.getByRole("button", { name: "Reprendre" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("la partie reprend après un rechargement de la page", async ({ page }) => {
    await setup(page, ["Ana", "Bob"], { mode: "Quiz" });
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    const handoff = page.getByRole("button", { name: /^C'est moi, / });
    await expect(handoff).toBeVisible();
    const label = await handoff.textContent();
    await page.reload();
    await expect(page.getByRole("button", { name: label ?? "" })).toBeVisible();
  });
});

test.describe("Préférences", () => {
  test("le thème choisi est conservé sans flash au rechargement", async ({ page }) => {
    await page.goto("/reglages");
    await page.getByRole("radiogroup", { name: "Apparence" }).getByRole("radio", { name: "Sombre" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("radiogroup", { name: "Apparence" }).getByRole("radio", { name: "Clair" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});
