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

/** Réglages de l'organisateur : jeu et chrono. */
async function configure(host: Page, mode: RegExp, timer: string) {
  await host.getByRole("radiogroup", { name: "Jeu" }).getByRole("radio", { name: mode }).click();
  await host.getByRole("radiogroup", { name: "Chrono par question" }).getByRole("radio", { name: timer, exact: true }).click();
}

/** Répond sur un téléphone, quel que soit le jeu affiché. */
async function answerAny(page: Page) {
  const options = page.getByRole("group", { name: "Réponses" }).getByRole("button");
  const estimate = page.getByLabel("Ton estimation");
  const order = page.getByRole("list", { name: "Événements à ranger" });
  await expect(options.first().or(estimate).or(order.first())).toBeVisible({ timeout: 15000 });
  if (await estimate.isVisible()) {
    await estimate.fill(await page.getByRole("slider", { name: "Ajuster avec le curseur" }).inputValue());
    await page.getByRole("button", { name: "Valider mon estimation" }).click();
  } else if (await order.isVisible()) {
    const cards = order.getByRole("button");
    const n = await cards.count();
    for (let i = 0; i < n - 1; i++) await cards.nth(i).click();
    await page.getByRole("button", { name: "Valider mon ordre" }).click();
  } else await options.first().click();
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
    await configure(host, /^Quiz/, "Sans chrono");
    await host.getByRole("button", { name: "Lancer la partie · 3 joueurs" }).click();

    for (let q = 1; q <= 5; q++) {
      for (const p of [host, bob, jo]) await expect(p.getByText(new RegExp(`^${q} sur 5 ·`))).toBeVisible({ timeout: 15000 });
      await host.getByRole("group", { name: "Réponses" }).getByRole("button").nth(0).click();
      await expect(host.getByText("Ta réponse est enregistrée")).toBeVisible();
      // Pendant la question, personne ne voit le classement de la question (donc pas la réponse).
      await expect(bob.getByRole("heading", { name: "Classement" })).toHaveCount(0);
      await bob.getByRole("group", { name: "Réponses" }).getByRole("button").nth(1).click();
      await jo.getByRole("group", { name: "Réponses" }).getByRole("button").nth(0).click();
      // Tout le monde a répondu : révélation automatique sur les trois téléphones.
      for (const p of [host, bob, jo]) await expect(p.getByRole("heading", { name: "Classement" })).toBeVisible({ timeout: 15000 });
      await expect(bob.getByText("Léa passe à la suite.")).toBeVisible();
      await host.getByRole("button", { name: q < 5 ? /Question suivante/ : /Voir les résultats/ }).click();
    }

    for (const p of [host, bob, jo]) {
      await expect(p.getByText("Partie terminée · 1 manche")).toBeVisible({ timeout: 15000 });
      await expect(p.getByRole("list", { name: "Classement" }).getByRole("listitem")).toHaveCount(3);
    }
    await host.getByRole("button", { name: "La revanche" }).click();
    for (const p of [host, bob, jo]) await expect(p.getByText(/^1 sur 5 ·/)).toBeVisible({ timeout: 15000 });
  });

  test("une soirée Mix en équipes à quatre téléphones va jusqu'aux résultats", async ({ browser }) => {
    test.setTimeout(120_000);
    const host = await phone(browser);
    const code = await createRoom(host, "Léa");
    const others: Page[] = [];
    for (const name of ["Bob", "Mamie Jo", "Hugo"]) {
      const p = await phone(browser);
      await joinRoom(p, code, name);
      others.push(p);
    }
    const all = [host, ...others];
    await configure(host, /^Mix/, "Sans chrono");
    await host.getByRole("radiogroup", { name: "Comment on compte ?" }).getByRole("radio", { name: "En équipes" }).click();
    await host.getByRole("button", { name: "Lancer la partie · 4 joueurs" }).click();

    for (let round = 1; round <= 3; round++) {
      for (let guard = 0; guard < 6; guard++) {
        for (const p of all) await answerAny(p);
        for (const p of all) await expect(p.getByRole("heading", { name: "Classement" })).toBeVisible({ timeout: 15000 });
        const next = host.getByRole("button", { name: /Question suivante|Manche suivante|Voir les résultats/ });
        const label = await next.textContent();
        await next.click();
        if (!/Question suivante/.test(label ?? "")) break;
      }
      if (round < 3) {
        for (const p of all) await expect(p.getByText(/^Fin de la manche ·/)).toBeVisible({ timeout: 15000 });
        await expect(others[0].getByText("Léa lance la manche suivante.")).toBeVisible();
        await expect(host.getByRole("list", { name: "Équipes" }).getByRole("listitem")).toHaveCount(2);
        await host.getByRole("button", { name: /Manche suivante/ }).click();
      }
    }
    for (const p of all) await expect(p.getByText("Partie terminée · 3 manches")).toBeVisible({ timeout: 15000 });
    await expect(host.getByRole("heading", { level: 1 })).toContainText(/Victoire des|Égalité parfaite/);
  });

  test("un joueur qui recharge sa page retrouve la partie et sa réponse", async ({ browser }) => {
    const host = await phone(browser);
    const code = await createRoom(host, "Ana");
    const bob = await phone(browser);
    await joinRoom(bob, code, "Bob");
    await configure(host, /^Quiz/, "Sans chrono");
    await host.getByRole("button", { name: "Lancer la partie · 2 joueurs" }).click();
    await expect(bob.getByText(/^1 sur 5 ·/)).toBeVisible({ timeout: 15000 });
    await bob.getByRole("group", { name: "Réponses" }).getByRole("button").nth(2).click();
    await expect(bob.getByText("Ta réponse est enregistrée")).toBeVisible();
    await bob.reload();
    await expect(bob.getByText(/^1 sur 5 · 1 sur 2 ont répondu/)).toBeVisible({ timeout: 15000 });
    await expect(bob.getByRole("group", { name: "Réponses" }).getByRole("button").nth(2)).toHaveAttribute("aria-pressed", "true");
  });

  test("à la fin du chrono, la question se révèle même si quelqu'un n'a pas répondu", async ({ browser }) => {
    test.setTimeout(60_000);
    const host = await phone(browser);
    const code = await createRoom(host, "Ana");
    const bob = await phone(browser);
    await joinRoom(bob, code, "Bob");
    await configure(host, /^Quiz/, "15 s");
    await host.getByRole("button", { name: "Lancer la partie · 2 joueurs" }).click();
    await expect(bob.getByRole("timer")).toBeVisible({ timeout: 15000 });
    await host.getByRole("group", { name: "Réponses" }).getByRole("button").nth(0).click();
    // Bob ne répond pas : le chrono suffit à clore la question.
    await expect(bob.getByText("Pas de réponse cette fois.")).toBeVisible({ timeout: 25000 });
    await expect(host.getByRole("heading", { name: "Classement" })).toBeVisible();
  });

  test("blind test DJ : l'organisateur voit le morceau, les autres choisissent le titre", async ({ browser }) => {
    const host = await phone(browser);
    const code = await createRoom(host, "DJ Léa");
    const bob = await phone(browser);
    await joinRoom(bob, code, "Bob");
    const jo = await phone(browser);
    await joinRoom(jo, code, "Jo");
    await configure(host, /^Blind test DJ/, "Sans chrono");
    await host.getByRole("button", { name: "Lancer la partie · 3 joueurs" }).click();
    await expect(host.getByText("Lance maintenant dans ton appli")).toBeVisible({ timeout: 15000 });
    await expect(host.getByText(/Tu es le DJ/)).toBeVisible();
    // Les joueurs ne voient pas le titre : seulement 4 propositions.
    await expect(bob.getByText("Quel est ce morceau ?")).toBeVisible({ timeout: 15000 });
    await expect(bob.getByText("Lance maintenant dans ton appli")).toHaveCount(0);
    await expect(bob.getByRole("group", { name: "Réponses" }).getByRole("button")).toHaveCount(4);
    await expect(bob.getByText(/^1 sur 5 · 0 sur 2 ont répondu/)).toBeVisible();
    await bob.getByRole("group", { name: "Réponses" }).getByRole("button").nth(0).click();
    await jo.getByRole("group", { name: "Réponses" }).getByRole("button").nth(1).click();
    for (const p of [host, bob, jo]) await expect(p.getByRole("link", { name: /Voir le clip/ })).toBeVisible({ timeout: 15000 });
    await host.getByRole("button", { name: /Question suivante/ }).click();
    await expect(host.getByText("Lance maintenant dans ton appli")).toBeVisible({ timeout: 15000 });
  });

  test("après Reconnais le son, l'organisateur change de jeu et lance le Blind test DJ", async ({ browser }) => {
    test.setTimeout(120_000);
    const host = await phone(browser);
    const code = await createRoom(host, "Léa");
    const bob = await phone(browser);
    await joinRoom(bob, code, "Bob");
    const jo = await phone(browser);
    await joinRoom(jo, code, "Jo");
    const all = [host, bob, jo];
    await configure(host, /^Reconnais le son/, "Sans chrono");
    await host.getByRole("radiogroup", { name: "Durée" }).getByRole("radio", { name: "Rapide" }).click();
    await host.getByRole("button", { name: "Lancer la partie · 3 joueurs" }).click();
    for (let guard = 0; guard < 12; guard++) {
      for (const p of all) await answerAny(p);
      const next = host.getByRole("button", { name: /Question suivante|Voir les résultats/ });
      const label = await next.textContent();
      await next.click();
      if (!/Question suivante/.test(label ?? "")) break;
    }
    await expect(host.getByRole("button", { name: "La revanche" })).toBeVisible({ timeout: 15000 });
    await expect(bob.getByRole("button", { name: "Changer de jeu ou de réglages" })).toHaveCount(0);
    await host.getByRole("button", { name: "Changer de jeu ou de réglages" }).click();
    for (const p of all) await expect(p.getByRole("heading", { name: "Le salon est ouvert" })).toBeVisible({ timeout: 15000 });
    await configure(host, /^Blind test DJ/, "Sans chrono");
    await host.getByRole("button", { name: "Lancer la partie · 3 joueurs" }).click();
    await expect(host.getByText("Lance maintenant dans ton appli")).toBeVisible({ timeout: 15000 });
    await expect(bob.getByText("Quel est ce morceau ?")).toBeVisible({ timeout: 15000 });
  });

  test("un code inconnu est signalé clairement", async ({ browser }) => {
    const page = await phone(browser);
    await page.goto("/salon");
    await page.getByRole("radio", { name: "Rejoindre un salon" }).click();
    await page.getByLabel("Code du salon").fill("ZZZ-ZZZ");
    await expect(page.getByText("Ce salon n'existe pas ou a expiré. Vérifie le code.")).toBeVisible();
  });
});
