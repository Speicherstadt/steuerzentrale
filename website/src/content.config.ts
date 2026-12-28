import { defineCollection } from "astro:content";
import { titles } from "@speicherstadt/docs";
import { docsLoader, pageSchema } from "@speicherstadt/docs/content";
import { nav } from "./nav.ts";
import { LANGUAGES } from "./site.ts";

export const collections = {
  docs: defineCollection({
    // only the top level: docs/solid-2.0/ is a copy of the Solid docs for people and agents in the repo
    loader: docsLoader({ titles: titles(nav, Object.keys(LANGUAGES)), pattern: ["*.md"] }),
    schema: pageSchema,
  }),
};
