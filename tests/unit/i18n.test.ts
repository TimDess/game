import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MESSAGES, t } from "@/i18n";

/** Parcourt récursivement un dossier et renvoie les fichiers .tsx. */
function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

/** Toutes les valeurs texte du dictionnaire (les fonctions sont appelées avec des valeurs d'exemple). */
function leaves(value: unknown, path = ""): [string, unknown][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => leaves(v, `${path}[${i}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  return [];
}

describe("textes de l'interface (i18n)", () => {
  it("aucun texte du dictionnaire n'est vide", () => {
    for (const messages of Object.values(MESSAGES)) {
      for (const [path, text] of leaves(messages)) expect(String(text).trim(), path).not.toBe("");
    }
  });
  it("gère les accords et les pluriels", () => {
    expect(t.common.points(1)).toBe("1 point");
    expect(t.common.points(0)).toBe("0 point");
    expect(t.common.points(2)).toBe("2 points");
    expect(t.infoIntox.validate(1)).toBe("Valider · 1 joueur gagne 100 points");
    expect(t.infoIntox.validate(3)).toBe("Valider · 3 joueurs gagnent 100 points");
    expect(t.results.podiumPlace(1, "Léa", 300)).toBe("1er : Léa, 300 points");
    expect(t.library.importDuplicates(["a", "b"])).toContain("2 identifiants existent déjà");
  });
  it("aucun composant n'écrit de texte d'interface en dur", () => {
    const offenders: string[] = [];
    for (const file of tsxFiles(join(process.cwd(), "src"))) {
      const source = readFileSync(file, "utf8");
      // Texte JSX entre deux balises, ou attribut d'accessibilité écrit en dur.
      const patterns = [/(?<![=-])>\s*[A-Za-zÀ-ÿ][^<>{}();=]*</g, /\b(aria-label|placeholder|title|label|hint)="[^"]*[A-Za-zÀ-ÿ]{2,}[^"]*"/g];
      for (const pattern of patterns) {
        for (const match of source.matchAll(pattern)) offenders.push(`${file.replace(process.cwd(), "")} : ${match[0].trim()}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
