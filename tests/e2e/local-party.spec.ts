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

async function setup(page: Page, names: string[], options: { mode?: string; format?: string; timer?: string; count?: string } = {}) {
  await page.goto("/jouer");
  await page.waitForLoadState("networkidle");
  for (const n of names) await addPlayer(page, n);
  await page.getByRole("button", { name: /Continuer/ }).click();
  if (options.mode) await page.getByRole("radiogroup", { name: "Mode de jeu" }).getByRole("radio", { name: new RegExp(options.mode) }).click();
  if (options.format) await page.getByRole("radiogroup", { name: "Durée" }).getByRole("radio", { name: options.format }).click();
  if (options.timer) {
    await page.getByRole("button", { name: /Thèmes, références et chrono/ }).click();
    await page.getByRole("radiogroup", { name: "Chrono du quiz" }).getByRole("radio", { name: options.timer }).click();
  }
  if (options.count) await page.getByRole("radiogroup", { name: "Comment on compte ?" }).getByRole("radio", { name: options.count }).click();
  await page.getByRole("button", { name: new RegExp(`C'est parti · ${names.length} joueurs`) }).click();
}

/** Joue la partie en cours jusqu'à l'écran de résultats, quel que soit le jeu tiré. */
async function playUntilResults(page: Page) {
  const seen = new Set<string>();
  for (let i = 0; i < 120; i++) {
    await page.waitForTimeout(320);
    if (await page.getByText(/^Partie terminée ·/).isVisible()) return seen;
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
      await estimate.fill(await page.getByRole("slider", { name: "Ajuster avec le curseur" }).inputValue());
      await page.getByRole("button", { name: /Valider et cacher/ }).click();
      continue;
    }
    const nobody = page.getByRole("button", { name: "Personne n'a trouvé" });
    if (await nobody.isVisible()) { await nobody.click(); continue; }
    const nextCard = page.getByRole("button", { name: /^Personnage suivant/ });
    if (await nextCard.isVisible()) { await nextCard.click(); continue; }
    const found = page.getByRole("button", { name: /Trouvé !/ });
    if (await found.isVisible()) { await found.click(); continue; }
    const hideRole = page.getByRole("button", { name: "J'ai vu, je cache" });
    if (await hideRole.isVisible()) { await hideRole.click(); continue; }
    const toVote = page.getByRole("button", { name: /Passer au vote/ });
    if (await toVote.isVisible()) { await toVote.click(); continue; }
    const accuse = page.getByRole("list", { name: "Joueur désigné" }).getByRole("button").first();
    if (await accuse.isVisible()) { await accuse.click(); continue; }
    const revealWord = page.getByRole("button", { name: "Révéler le mot" });
    if (await revealWord.isVisible()) { await revealWord.click(); continue; }
    const missed = page.getByRole("button", { name: /Mot pas trouvé|remporte la manche/ });
    if (await missed.isVisible()) { await missed.click(); continue; }
    const toOrder = page.getByRole("list", { name: "Événements à ranger" }).getByRole("button", { pressed: false }).first();
    if (await toOrder.isVisible()) { await toOrder.click(); continue; }
    const submitOrder = page.getByRole("button", { name: "Valider mon ordre" });
    if (await submitOrder.isVisible()) { await submitOrder.click(); continue; }
    const pollChoices = page.getByRole("list", { name: "Choix de chaque joueur" });
    if (await pollChoices.isVisible()) {
      for (const group of await pollChoices.getByRole("radiogroup").all()) await group.getByRole("radio").first().click();
      await page.getByRole("button", { name: "Révéler la majorité" }).click();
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
    await expect(page.getByRole("radio", { name: /^Mix/ })).toHaveAttribute("aria-checked", "true");
    const level = page.getByRole("slider", { name: "Niveau" });
    await level.fill("5");
    await expect(page.getByText("Expert").first()).toBeVisible();
    await page.getByRole("radiogroup", { name: "Durée" }).getByRole("radio", { name: "Rapide" }).click();
    await page.getByRole("button", { name: /Thèmes, références et chrono/ }).click();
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
    const valid = () => page.getByRole("slider", { name: "Ajuster avec le curseur" }).inputValue();
    await page.getByLabel(/^Ton estimation/).fill(await valid());
    await page.getByRole("button", { name: /Valider et cacher/ }).click();
    // L'estimation d'Ana n'est plus visible pour Bob.
    await expect(page.getByRole("button", { name: "C'est moi, Bob" })).toBeVisible();
    await page.getByRole("button", { name: "C'est moi, Bob" }).click();
    await expect(page.getByLabel(/^Ton estimation/)).toHaveValue("");
    await page.getByLabel(/^Ton estimation/).fill(await valid());
    await page.getByRole("button", { name: /Valider et cacher/ }).click();
    await expect(page.getByText("La bonne réponse")).toBeVisible();
    await expect(page.getByRole("list", { name: /Estimations/ }).getByRole("listitem")).toHaveCount(2);
    // Mêmes estimations : les deux joueurs sont ex æquo au premier rang.
    await expect(page.getByText("+100")).toHaveCount(2);
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByRole("heading", { name: /remporte la manche|Manche partagée/ })).toBeVisible();
  });

  test("Chronologie : on touche les événements dans l'ordre, puis le bon ordre s'affiche", async ({ page }) => {
    await setup(page, ["Ana", "Bob"], { mode: "Chronologie", format: "Rapide" });
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    await page.getByRole("button", { name: "C'est moi, Ana" }).click();
    const events = page.getByRole("list", { name: "Événements à ranger" }).getByRole("button");
    await expect(page.getByRole("button", { name: /^Encore \d à placer/ })).toBeDisabled();
    await events.nth(0).click();
    await expect(events.nth(0)).toHaveAttribute("aria-pressed", "true");
    // Retoucher un événement le retire.
    await events.nth(0).click();
    await expect(events.nth(0)).toHaveAttribute("aria-pressed", "false");
    const count = await events.count();
    for (let i = 0; i < count - 1; i++) await events.nth(i).click();
    // Le dernier se place tout seul.
    await expect(events.nth(count - 1)).toHaveAttribute("aria-pressed", "true");
    await expectNoHorizontalScroll(page);
    await page.getByRole("button", { name: "Valider mon ordre" }).click();
    await expect(page.getByText(/^Ana marque \d+ points?\./)).toBeVisible();
    await expect(page.getByRole("list", { name: "Le bon ordre" }).getByRole("listitem")).toHaveCount(count);
    await page.getByRole("button", { name: "Au tour de Bob" }).click();
    await expect(page.getByRole("button", { name: "C'est moi, Bob" })).toBeVisible();
  });

  test("La majorité : on note le choix de chacun et la majorité marque", async ({ page }) => {
    await setup(page, ["Ana", "Bob", "Chloé"], { mode: "La majorité", format: "Rapide" });
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    const reveal = page.getByRole("button", { name: /Révéler la majorité|choix à noter/ });
    await expect(reveal).toBeDisabled();
    await page.getByRole("radiogroup", { name: "Choix de Ana" }).getByRole("radio").nth(0).click();
    await page.getByRole("radiogroup", { name: "Choix de Bob" }).getByRole("radio").nth(0).click();
    await page.getByRole("radiogroup", { name: "Choix de Chloé" }).getByRole("radio").nth(1).click();
    await expectNoHorizontalScroll(page);
    await page.getByRole("button", { name: "Révéler la majorité" }).click();
    await expect(page.getByText("La majorité a choisi")).toBeVisible();
    await expect(page.getByText("Ana, Bob")).toBeVisible();
    await expect(page.getByText("+100")).toHaveCount(1);
    await page.getByRole("button", { name: /^Continuer/ }).click();
    await expect(page.getByText("Question 2 sur")).toBeVisible();
  });

  test("Reconnais le son : on écoute, on révèle, on coche qui a trouvé", async ({ page }) => {
    await setup(page, ["Ana", "Bob"], { mode: "Reconnais le son", format: "Rapide" });
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    await expect(page.getByText(/^Son 1 sur \d/)).toBeVisible();
    await page.getByRole("button", { name: "Écouter le son" }).click();
    await page.getByRole("button", { name: "Révéler la réponse" }).click();
    // Le crédit du son (auteur et licence) s'affiche à la révélation.
    await expect(page.getByRole("link", { name: /^Son : .+ · (Public domain|CC0|CC BY)/ })).toBeVisible();
    await page.getByRole("list", { name: "Joueurs ayant reconnu le son" }).getByRole("button", { name: /Bob/ }).click();
    await page.getByRole("button", { name: "Valider · 1 joueur gagne 100 points" }).click();
    await expect(page.getByText(/^Son 2 sur \d/)).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("Blind test DJ : le DJ voit le morceau à lancer, révèle et coche les autres", async ({ page }) => {
    await setup(page, ["Ana", "Bob", "Chloé"], { mode: "Blind test DJ", format: "Rapide" });
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    await expect(page.getByText("Tu es le DJ de cette manche")).toBeVisible();
    await page.getByRole("button", { name: "C'est moi, Ana" }).click();
    await expect(page.getByText("Lance maintenant dans ton appli")).toBeVisible();
    await expect(page.getByText(/Aucune musique n'est stockée ni diffusée/)).toBeVisible();
    await page.getByRole("button", { name: "Quelqu'un a trouvé ? Révéler" }).click();
    await expect(page.getByRole("link", { name: /Voir le clip/ })).toHaveAttribute("href", /^https:\/\/www\.youtube\.com\/results\?search_query=/);
    // Le DJ (Ana) ne peut pas marquer : seuls Bob et Chloé sont proposés.
    const finders = page.getByRole("list", { name: "Joueurs ayant trouvé" }).getByRole("button");
    await expect(finders).toHaveCount(2);
    await expect(finders.filter({ hasText: "Ana" })).toHaveCount(0);
    await finders.filter({ hasText: "Chloé" }).click();
    await page.getByRole("button", { name: "Valider · 1 joueur gagne 100 points" }).click();
    await expect(page.getByText(/^Morceau 2 sur \d/)).toBeVisible();
  });

  test("ludothèque : « Jouer à Blind test DJ » présélectionne ce jeu, même après un Mix en cours", async ({ page }) => {
    // Une partie Mix est en cours (réglages enregistrés sur le téléphone).
    await setup(page, ["Ana", "Bob"], { format: "Standard" });
    await expect(page.getByText(/^Manche 1 sur 6/).first()).toBeVisible();
    await page.goto("/jeux");
    await page.getByRole("link", { name: "Jouer à Blind test DJ" }).click();
    // Les joueurs sont gardés ; il en faut 3 pour ce jeu, donc on revient d'abord à l'étape des joueurs.
    await expect(page.getByRole("list", { name: "Joueurs" }).getByText("Bob", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Continuer/ }).click();
    await expect(page.getByText(/Blind test DJ se joue à 3 joueurs minimum/)).toBeVisible();
    await expect(page.getByRole("button", { name: /C'est parti · 2 joueurs/ })).toBeDisabled();
    await page.getByRole("button", { name: "Étape précédente" }).click();
    await addPlayer(page, "Chloé");
    await page.getByRole("button", { name: /Continuer/ }).click();
    await expect(page.getByRole("radiogroup", { name: "Mode de jeu" }).getByRole("radio", { name: /Blind test DJ/ })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: /C'est parti · 3 joueurs/ }).click();
    await expect(page.locator("#round-title")).toHaveText("Blind test DJ");
    // Et chaque bouton de la ludothèque mène bien à son jeu.
    await page.goto("/jeux");
    await page.getByRole("link", { name: "Jouer à Reconnais le son" }).click();
    await expect(page.getByRole("radiogroup", { name: "Mode de jeu" }).getByRole("radio", { name: /Reconnais le son/ })).toHaveAttribute("aria-checked", "true");
    await expect(page).toHaveURL(/\/jouer$/);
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

test.describe("Nouveaux jeux, équipes et coopératif", () => {
  test("Qui suis-je ? : le lecteur voit la réponse et désigne qui a trouvé", async ({ page }) => {
    await setup(page, ["Ana", "Bob", "Chloé"], { mode: "Qui suis-je", format: "Rapide" });
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    await expect(page.getByText(/^Personnage 1 sur \d+ · lecteur$/)).toBeVisible();
    await page.getByRole("button", { name: /^C'est moi, / }).click();
    await expect(page.getByText("Réponse secrète, ne la dis pas !")).toBeVisible();
    await expect(page.getByText("+100 points")).toBeVisible();
    await page.getByRole("button", { name: "Indice suivant (2/4)" }).click();
    await expect(page.getByText("+75 points")).toBeVisible();
    await page.getByRole("list", { name: "Joueur ayant trouvé" }).getByRole("button").first().click();
    await expect(page.getByText(/trouve au 2e indice/)).toBeVisible();
  });

  test("L'Imposteur : un seul imposteur parmi les rôles distribués en secret", async ({ page }) => {
    await setup(page, ["Ana", "Bob", "Chloé", "Dan"], { mode: "L'Imposteur" });
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    let impostors = 0;
    for (let i = 0; i < 4; i++) {
      await page.getByRole("button", { name: /voir mon rôle/ }).click();
      await expect(page.getByRole("button", { name: "J'ai vu, je cache" })).toBeVisible();
      if (await page.getByRole("heading", { name: "L'imposteur" }).isVisible()) impostors++;
      await page.getByRole("button", { name: "J'ai vu, je cache" }).click();
    }
    // Le premier tour est en variante « sans mot » : l'imposteur sait qu'il l'est.
    expect(impostors).toBe(1);
    await expect(page.getByRole("heading", { name: "Tour des indices" })).toBeVisible();
    await page.getByRole("button", { name: /Passer au vote/ }).click();
    await page.getByRole("list", { name: "Joueur désigné" }).getByRole("button").first().click();
    await expect(page.getByText(/Démasqué|Raté/)).toBeVisible();
  });

  test("Fais-le deviner : chrono, Trouvé et récapitulatif du tour", async ({ page }) => {
    await setup(page, ["Ana", "Bob", "Chloé"], { mode: "Fais-le deviner", format: "Rapide" });
    await expect(page.getByText(/Variante/)).toBeVisible();
    await page.getByRole("button", { name: /^C'est parti/ }).click();
    await page.getByRole("button", { name: /^C'est moi, / }).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await page.getByRole("button", { name: /Trouvé !/ }).click();
    await page.getByRole("button", { name: /Trouvé !/ }).click();
    await expect(page.getByText("2 trouvés")).toBeVisible();
  });

  test("en équipes à 4 : équipes équilibrées affichées, classement par équipe à la fin", async ({ page }) => {
    await page.goto("/jouer");
    await page.waitForLoadState("networkidle");
    for (const [n, a] of [["Kid", "6-10"], ["Ado", "15-17"], ["Papa", "41-55"], ["Mamie", "71+"]]) {
      await addPlayer(page, n);
      await page.getByLabel(`Génération de ${n}`).selectOption(a);
    }
    await page.getByRole("button", { name: /Continuer/ }).click();
    await page.getByRole("radiogroup", { name: "Mode de jeu" }).getByRole("radio", { name: /Info ou intox/ }).click();
    await page.getByRole("radiogroup", { name: "Durée" }).getByRole("radio", { name: "Rapide" }).click();
    await page.getByRole("radiogroup", { name: "Comment on compte ?" }).getByRole("radio", { name: "En équipes" }).click();
    await expect(page.getByRole("list", { name: "Équipes" })).toContainText("Kid, Mamie");
    await page.getByRole("button", { name: /C'est parti · 4 joueurs/ }).click();
    await playUntilResults(page);
    await expect(page.getByRole("list", { name: "Classement des équipes" }).getByRole("listitem")).toHaveCount(2);
  });

  test("tous ensemble : un score collectif, pas de gagnant", async ({ page }) => {
    await setup(page, ["Ana", "Bob"], { mode: "Juste chiffre", format: "Rapide", count: "Tous ensemble" });
    await playUntilResults(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("La tablée décroche");
    await expect(page.getByRole("meter", { name: /points possibles/ })).toBeVisible();
  });
});

test.describe("Phase 3 : thèmes, générations, tablées, bibliothèque", () => {
  test("ambiance Générations, thèmes choisis et partie lancée", async ({ page }) => {
    await page.goto("/jouer");
    await page.waitForLoadState("networkidle");
    for (const [n, a] of [["Lou", "6-10"], ["Papi", "71+"], ["Maman", "41-55"]]) {
      await addPlayer(page, n);
      await page.getByLabel(`Génération de ${n}`).selectOption(a);
    }
    await page.getByRole("button", { name: /Continuer/ }).click();
    await page.getByRole("radio", { name: /Générations/ }).click();
    await expect(page.getByRole("radio", { name: /Générations/ })).toHaveAttribute("aria-checked", "true");
    // L'ambiance Générations active le comptage collectif et les références croisées.
    await expect(page.getByRole("radiogroup", { name: "Comment on compte ?" }).getByRole("radio", { name: "Tous ensemble" })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: /Thèmes, références et chrono/ }).click();
    await expect(page.getByRole("radiogroup", { name: "Références" }).getByRole("radio", { name: "Croisé" })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("list", { name: "Thèmes" }).getByRole("button", { name: /Musique/ }).click();
    await page.getByRole("list", { name: "Thèmes" }).getByRole("button", { name: /Cinéma/ }).click();
    await expect(page.getByText(/2 thèmes · Croisé/)).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.getByRole("radiogroup", { name: "Durée" }).getByRole("radio", { name: "Rapide" }).click();
    await page.getByRole("button", { name: /C'est parti · 3 joueurs/ }).click();
    await expect(page.getByText("Le hasard a choisi…")).toBeVisible();
  });

  test("une tablée enregistrée se recharge en un geste", async ({ page }) => {
    await page.goto("/jouer");
    await page.waitForLoadState("networkidle");
    await addPlayer(page, "Ana");
    await addPlayer(page, "Bob");
    await page.getByRole("button", { name: /Continuer/ }).click();
    await page.getByRole("radiogroup", { name: "Durée" }).getByRole("radio", { name: "Soirée" }).click();
    await page.getByRole("button", { name: "Enregistrer cette tablée" }).click();
    await page.getByLabel("Nom de la tablée").fill("Les potes du vendredi");
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page.getByText(/« Les potes du vendredi » est enregistrée/)).toBeVisible();

    // Nouvelle session : la tablée est proposée et recharge joueurs et réglages.
    await page.evaluate(() => sessionStorage.clear());
    await page.goto("/jouer");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /Charger la tablée Les potes du vendredi/ }).click();
    await expect(page.getByRole("list", { name: "Joueurs" }).getByRole("listitem")).toHaveCount(2);
    await page.getByRole("button", { name: /Continuer/ }).click();
    await expect(page.getByRole("radiogroup", { name: "Durée" }).getByRole("radio", { name: "Soirée" })).toHaveAttribute("aria-checked", "true");

    // Elle apparaît aussi dans les réglages, où l'on peut la supprimer.
    await page.goto("/reglages");
    await page.getByRole("button", { name: "Supprimer la tablée Les potes du vendredi" }).click();
    await expect(page.getByText("Aucune tablée enregistrée.")).toBeVisible();
  });

  test("la bibliothèque filtre, signale et vérifie un import", async ({ page }) => {
    await page.goto("/bibliotheque");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Bibliothèque" })).toBeVisible();
    await page.getByRole("group", { name: "Niveau" }).getByRole("button", { name: /Niveau 5/ }).click();
    const first = page.getByRole("button", { name: "Signaler" }).first();
    await first.click();
    await expect(page.getByText("1 signalé sur cet appareil.")).toBeVisible();
    await page.getByLabel("Pack JSON").fill("{ pas valide");
    await page.getByRole("button", { name: "Vérifier" }).click();
    await expect(page.getByText(/JSON illisible/)).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});

test.describe("Comptes", () => {
  test("sans Supabase configuré, l'app reste jouable et le compte l'annonce honnêtement", async ({ page }) => {
    await page.goto("/compte");
    await expect(page.getByRole("heading", { name: "Mon compte" })).toBeVisible();
    await expect(page.getByText("Les comptes arrivent bientôt")).toBeVisible();
    await page.goto("/reglages");
    await expect(page.getByRole("link", { name: /Mon compte/ })).toHaveCount(0);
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
