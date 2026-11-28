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

test.describe("Partie locale sur un seul téléphone", () => {
  test("trois joueurs jouent une partie complète et voient le classement", async ({ page }) => {
    await page.goto("/");
    await expectNoHorizontalScroll(page);
    await page.getByRole("link", { name: "Jouer", exact: false }).first().click();
    await expect(page.getByRole("heading", { name: /Qui est là/ })).toBeVisible();

    // Moins de deux joueurs : impossible de continuer.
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
    await expectNoHorizontalScroll(page);
    await page.getByRole("button", { name: /Continuer/ }).click();

    // Réglages : 2 questions chacun, sans chrono.
    await page.getByRole("radiogroup", { name: "Questions par joueur" }).getByRole("radio", { name: "2" }).click();
    await page.getByRole("radiogroup", { name: "Chrono" }).getByRole("radio", { name: "Sans chrono" }).click();
    await page.getByRole("button", { name: /C'est parti · 3 joueurs/ }).click();

    await expect(page.getByRole("heading", { name: "Quiz" })).toBeVisible();
    await page.getByRole("button", { name: /C'est parti/ }).click();

    const order = ["Léa", "Mamie Jo", "Hugo", "Léa", "Mamie Jo", "Hugo"];
    for (let i = 0; i < order.length; i++) {
      await expect(page.getByText(`Question ${i + 1} sur 6`).first()).toBeVisible();
      await page.getByRole("button", { name: `C'est moi, ${order[i]}` }).click();
      await page.getByRole("group", { name: "Réponses" }).getByRole("button").first().click();
      // Après la réponse, la bonne réponse est révélée.
      await expect(page.getByRole("group", { name: "Réponses" }).getByRole("button", { name: /bonne réponse/ })).toBeVisible();
      const next = i < order.length - 1 ? `Au tour de ${order[i + 1]}` : "Voir les résultats";
      await page.getByRole("button", { name: next }).click();
    }

    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Bravo|Victoire partagée/);
    await expect(page.getByRole("list", { name: "Podium" }).getByRole("listitem")).toHaveCount(3);
    await expect(page.getByRole("list", { name: "Classement complet" }).getByRole("listitem")).toHaveCount(3);
    await expectNoHorizontalScroll(page);

    // Revanche : mêmes joueurs, nouvelle manche.
    await page.getByRole("button", { name: "La revanche s'impose" }).click();
    await expect(page.getByRole("heading", { name: "Quiz" })).toBeVisible();
  });

  test("le chrono s'affiche et la pause le fige", async ({ page }) => {
    await page.goto("/jouer");
    await addPlayer(page, "Ana");
    await addPlayer(page, "Bob");
    await page.getByRole("button", { name: /Continuer/ }).click();
    await page.getByRole("button", { name: /C'est parti · 2 joueurs/ }).click();
    await page.getByRole("button", { name: /C'est parti/ }).click();
    await page.getByRole("button", { name: "C'est moi, Ana" }).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await page.getByRole("button", { name: "Mettre en pause" }).click();
    await expect(page.getByRole("dialog", { name: "Pause" })).toBeVisible();
    await expect(page.getByRole("timer")).toHaveAttribute("aria-label", /pause/);
    await page.getByRole("button", { name: "Reprendre" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("la partie reprend après un rechargement de la page", async ({ page }) => {
    await page.goto("/jouer");
    await addPlayer(page, "Ana");
    await addPlayer(page, "Bob");
    await page.getByRole("button", { name: /Continuer/ }).click();
    await page.getByRole("button", { name: /C'est parti · 2 joueurs/ }).click();
    await page.getByRole("button", { name: /C'est parti/ }).click();
    await expect(page.getByRole("button", { name: "C'est moi, Ana" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "C'est moi, Ana" })).toBeVisible();
  });
});

test.describe("Préférences", () => {
  test("le thème choisi est conservé sans flash au rechargement", async ({ page }) => {
    await page.goto("/reglages");
    await page.getByRole("radiogroup", { name: "Apparence" }).getByRole("radio", { name: "Sombre" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload();
    // Le script de démarrage pose l'attribut avant l'hydratation.
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("radiogroup", { name: "Apparence" }).getByRole("radio", { name: "Clair" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});
