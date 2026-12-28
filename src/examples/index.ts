import { parsePack } from "../pack/pack.ts";
import type { Pack } from "../pack/types.ts";
import noel from "./noel.json" with { type: "json" };

function load(raw: unknown): Pack {
  const result = parsePack(JSON.stringify(raw));
  if (!result.ok) throw new Error(result.errors.join("\n"));
  return result.pack;
}

export const examples: readonly Pack[] = [noel].map(load);
