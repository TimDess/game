import { expect, test, type Browser, type Page } from "@playwright/test";

/** Plusieurs « téléphones » : un contexte de navigateur par joueur (identité séparée). */
async function phone(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  return context.newPage();
}

async function createRoom(page: Page, name: string): Promise<string> {
  await page.goto("/salon");
  await page.getByLabel("Ton prénom ou pseudo").fill(name);
  await page.getByRole("button", { name: "Créer le salon" }).click();
  await expect(page.getByRole("heading", { name: "Le salon est ouvert" })).toBeVisible();
  const url = new URL(page.url());
  const code = url.searchParams.get("code");
  expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  return code!;
}

async function joinRoom(page: Page, code: string, name: string) {
  await page.goto(`/salon?code=${code}`);
  await expect(page.getByLabel("Code du salon")).toHaveValue(`${code.slice(0, 3)}-${code.slice(3)}`);
  await page.getByLabel("Ton prénom ou pseudo").fill(name);
  await page.getByRole("button", { name: "Entrer dans le salon" }).click();
}

test.describe("Chacun son téléphone (salons en mémoire)", () => {
  test.beforeEach(() => {
    test.skip(test.info().project.name !== "mobile", "un seul passage suffit : chaque test ouvre plusieurs téléphones");
  });

  test("trois téléphones jouent un quiz simultané de bout en bout", async ({ browser }) => {
    const host = await phone(browser);
    const code = await createRoom(host, "Léa");
    await expect(host.getByRole("img", { name: /QR code pour rejoindre le salon/ })).toBeVisible();

    const bob = await phone(browser);
    await joinRoom(bob, code, "Bob");
    await expect(bob.getByText("Léa va lancer la partie. Prépare-toi !")).toBeVisible();
    // Bob ne voit pas le bouton de lancement.
    await expect(bob.getByRole("button", { name: /Lancer la partie/ })).toHaveCount(0);

    const dup = await phone(browser);
    await joinRoom(dup, code, "bob");
    await expect(dup.getByText("Ce nom est déjà pris dans le salon. Ajoute une initiale ?")).toBeVisible();
    await dup.getByLabel("Ton prénom ou pseudo").fill("Mamie Jo");
    await dup.getByRole("button", { name: "Entrer dans le salon" }).click();
    const jo = dup;

    await expect(host.getByRole("list", { name: "Joueurs (3)" }).getByRole("listitem")).toHaveCount(3);
    await host.getByRole("radiogroup", { name: "Nombre de questions" }).getByRole("radio", { name: "5", exact: true }).click();
    await host.getByRole("radiogroup", { name: "Chrono par question" }).getByRole("radio", { name: "Sans chrono" }).click();
    await host.getByRole("button", { name: "Lancer la partie · 3 joueurs" }).click();

    for (let q = 1; q <= 5; q++) {
      for (const p of [host, bob, jo]) await expect(p.getByText(`Question ${q} sur 5`)).toBeVisible({ timeout: 15000 });
      // Pendant la question : aucune bonne réponse dévoilée.
      await expect(bob.getByText("La bonne réponse")).toHaveCount(0);
      await host.getByRole("group", { name: "Réponses" }).getByRole("button").nth(0).click();
      await expect(host.getByText("Réponse envoyée")).toBeVisible();
      await bob.getByRole("group", { name: "Réponses" }).getByRole("button").nth(1).click();
      await jo.getByRole("group", { name: "Réponses" }).getByRole("button").nth(0).click();
      // Tout le monde a répondu : révélation automatique sur les trois téléphones.
      for (const p of [host, bob, jo]) await expect(p.getByText("Les réponses de chacun")).toBeVisible({ timeout: 15000 });
      await expect(bob.getByText("Léa passe à la suite.")).toBeVisible();
      await host.getByRole("button", { name: q < 5 ? /Question suivante/ : /Voir les résultats/ }).click();
    }

    for (const p of [host, bob, jo]) {
      await expect(p.getByText("Partie terminée · 5 questions")).toBeVisible({ timeout: 15000 });
      await expect(p.getByRole("list", { name: "Classement" }).getByRole("listitem")).toHaveCount(3);
    }
    await host.getByRole("button", { name: "La revanche" }).click();
    for (const p of [host, bob, jo]) await expect(p.getByText("Question 1 sur 5")).toBeVisible({ timeout: 15000 });
  });

  test("un joueur qui recharge sa page retrouve la partie et sa réponse", async ({ browser }) => {
    const host = await phone(browser);
    const code = await createRoom(host, "Ana");
    const bob = await phone(browser);
    await joinRoom(bob, code, "Bob");
    await host.getByRole("button", { name: "Lancer la partie · 2 joueurs" }).click();
    await expect(bob.getByText("Question 1 sur 10")).toBeVisible({ timeout: 15000 });
    await bob.getByRole("group", { name: "Réponses" }).getByRole("button").nth(2).click();
    await expect(bob.getByText("Réponse envoyée")).toBeVisible();
    await bob.reload();
    await expect(bob.getByText("Question 1 sur 10")).toBeVisible({ timeout: 15000 });
    await expect(bob.getByRole("group", { name: "Réponses" }).getByRole("button").nth(2)).toHaveAttribute("aria-pressed", "true");
    await expect(bob.getByText("1 sur 2 ont répondu")).toBeVisible();
  });

  test("à la fin du chrono, la question se révèle même si quelqu'un n'a pas répondu", async ({ browser }) => {
    test.setTimeout(60_000);
    const host = await phone(browser);
    const code = await createRoom(host, "Ana");
    const bob = await phone(browser);
    await joinRoom(bob, code, "Bob");
    await host.getByRole("radiogroup", { name: "Chrono par question" }).getByRole("radio", { name: "15 s" }).click();
    await host.getByRole("button", { name: "Lancer la partie · 2 joueurs" }).click();
    await expect(bob.getByRole("timer")).toBeVisible({ timeout: 15000 });
    await host.getByRole("group", { name: "Réponses" }).getByRole("button").nth(0).click();
    // Bob ne répond pas : le chrono suffit à clore la question.
    await expect(bob.getByText("Pas de réponse cette fois.")).toBeVisible({ timeout: 25000 });
    await expect(host.getByText("pas de réponse")).toBeVisible();
  });

  test("un code inconnu est signalé clairement", async ({ browser }) => {
    const page = await phone(browser);
    await page.goto("/salon");
    await page.getByRole("radio", { name: "Rejoindre un salon" }).click();
    await page.getByLabel("Code du salon").fill("ZZZ-ZZZ");
    await expect(page.getByText("Ce salon n'existe pas ou a expiré. Vérifie le code.")).toBeVisible();
  });
});
