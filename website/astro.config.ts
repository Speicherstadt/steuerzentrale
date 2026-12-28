// docs/ as a website at https://speicherstadt.org/steuerzentrale/; most of it comes from @speicherstadt/docs
// (Speicherstadt/bausteine). .github/workflows/docs.yml publishes it and adds the demo under /demo/.
import { docsConfig } from "@speicherstadt/docs";
import { defineConfig } from "astro/config";
import { version } from "../package.json";
import { footer } from "./src/footer.ts";
import { movedAnchors } from "./src/moved-anchors.ts";
import { nav } from "./src/nav.ts";
import { DESCRIPTION, LANGUAGES, REPO, SITE } from "./src/site.ts";
import { symbols } from "./src/symbols.ts";

export default defineConfig(
  docsConfig({
    // With the path /steuerzentrale/: everything lies below it, the demo too (apps/web, build:demo)
    site: SITE,
    title: "Steuerzentrale",
    description: DESCRIPTION,
    languages: LANGUAGES,
    // The indigo of links and main button on the website as it was; as text 6.9:1 on white, 8.4:1 on the dark
    // background
    accent: { light: "#4051b5", dark: "#94a3f7", button: true },
    version,
    repo: REPO,
    nav,
    movedAnchors,
    symbols,
    footer,
    files: ["assets/screenshots/*.webp"],
    pictures: "assets/screenshots/*.webp",
    previewImage: "assets/screenshots/uebersicht-hell.webp",
    starlight: {
      logo: { src: "./public/favicon.svg" },
      head: [{ tag: "meta", attrs: { name: "author", content: "Tristan Teufel" } }],
    },
  }),
);
