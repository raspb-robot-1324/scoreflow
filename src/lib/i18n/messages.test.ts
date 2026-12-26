import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ERROR_STATUS } from "../errors";
import { en } from "./en";
import { fr } from "./fr";
import { createTranslator } from "./translate";

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const keys = Object.keys(en) as (keyof typeof en)[];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "i18n" ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes(".test.")
      ? [readFileSync(path, "utf8")]
      : [];
  });
}

describe("messages", () => {
  it("has the same keys and variables in both languages", () => {
    expect(Object.keys(fr).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      // "Reste {n}" may drop nothing: both languages must use the same variables.
      expect([key, placeholders(fr[key])]).toEqual([key, placeholders(en[key])]);
    }
  });

  it("explains every error the server can send", () => {
    for (const code of [...Object.keys(ERROR_STATUS), "OFFLINE"]) {
      expect(en).toHaveProperty([`error.${code}`]);
    }
  });

  it("has no leftovers: every message is used somewhere", () => {
    const code = sources("src").join("\n");
    // `phase.${x}.now` in the code matches phase.voting.now, and so on.
    const patterns = [...code.matchAll(/["'`]([\w$][^"'`\s]*\.[^"'`\s]*)["'`]/g)].map(
      ([, text]) =>
        new RegExp(
          `^${text
            .replace(/[.*+?^()|[\]\\]/g, "\\$&")
            .replace(/\$\{[^}]*\}/g, "[\\w-]+")}(\\.(one|two|few|other))?$`,
        ),
    );
    expect(keys.filter((key) => !patterns.some((p) => p.test(key)))).toEqual([]);
  });

  it("fills in variables and plurals", () => {
    const [english, french] = [createTranslator("en"), createTranslator("fr")];
    expect(english.count("projects.count", 1)).toBe("1 project");
    expect(english.count("projects.count", 0)).toBe("0 projects");
    expect(french.count("projects.count", 0)).toBe("0 projet");
    expect(french("booth.n", { booth: 12 })).toBe("Table 12");
    const places = [1, 2, 3, 4, 11, 21];
    expect(places.map((n) => english.nth("vote.place", n).split(" ")[0])).toEqual(["1st", "2nd", "3rd", "4th", "11th", "21st"]);
    expect(places.map((n) => french.nth("vote.place", n).split(" ")[0])).toEqual(["1er", "2e", "3e", "4e", "11e", "21e"]);
  });
});
