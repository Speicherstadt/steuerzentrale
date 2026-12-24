/**
 * The release candidate of the Zentrale (docs/installation.md):
 *
 *   bun scripts/release-kandidat.ts kontext <ordner>      the image's build context with its Containerfile
 *   bun scripts/release-kandidat.ts unit <image@digest> <ordner>   the Quadlet unit for that image
 *
 * after `bun run build`. CI builds the image from the context for amd64 and arm64 with
 * `podman build --platform`; the Containerfile runs nothing (only COPY), so no emulation is needed.
 * The binary is the one `bun build --compile` made for each architecture (scripts/compile.ts).
 * A release is the same, built by a person from a tag and signed with the real key
 * (docs/plan.md, "Release").
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** An image by digest only: `<registry>/<name>@sha256:…` */
export const IMAGE = /^[a-z0-9.-]+(:\d+)?(\/[a-z0-9._-]+)+@sha256:[0-9a-f]{64}$/;

const ROOT = join(import.meta.dirname, "..");

/**
 * distroless cc (glibc and libstdc++, what a compiled Bun binary links) with the user nonroot
 * (65532), by digest: registry gcr.io, tag nonroot, queried 2026-11-23
 * (linux/amd64, linux/arm64 among its platforms)
 */
export const BASIS_IMAGE =
  "gcr.io/distroless/cc-debian12@sha256:9dac0a79194e45a7da0158a9c6da57b217585af0786db3845d1f0ec1a0dd182f";
const NUTZER = "65532:65532";
export const ZENTRALE_DATEN = "/var/lib/steuerzentrale";
const WEB = "/usr/share/steuerzentrale/web";
/** The port on 127.0.0.1 the server's reverse proxy passes requests on to */
export const ZENTRALE_PORT = 8300;

/** Podman's TARGETARCH and the target of scripts/compile.ts it takes the binary of */
export const ARCHITEKTUREN = { amd64: "linux-x64", arm64: "linux-arm64" } as const;

const containerfile = (): string =>
  [
    "# The Zentrale's image made by scripts/release-kandidat.ts; only COPY, so",
    "# `podman build --platform linux/amd64,linux/arm64` needs no emulation",
    `FROM ${BASIS_IMAGE}`,
    "ARG TARGETARCH",
    "COPY $TARGETARCH/steuerzentrale /usr/local/bin/steuerzentrale",
    `COPY web/ ${WEB}/`,
    // a named volume takes the owner of the folder it is mounted over (copy-up)
    `COPY --chown=${NUTZER} daten/ ${ZENTRALE_DATEN}/`,
    `ENV STEUERZENTRALE_DATA=${ZENTRALE_DATEN} STEUERZENTRALE_WEB=${WEB} STEUERZENTRALE_HOST=127.0.0.1 STEUERZENTRALE_PORT=${ZENTRALE_PORT}`,
    `USER ${NUTZER}`,
    'ENTRYPOINT ["/usr/local/bin/steuerzentrale"]',
    "LABEL org.opencontainers.image.source=https://github.com/Speicherstadt/steuerzentrale org.opencontainers.image.licenses=AGPL-3.0-only",
    "",
  ].join("\n");

/** The build context: one binary per architecture, the built interface, an empty data folder */
export const kontextAnlegen = (quelle: { zentrale: string; web: string }, ziel: string): void => {
  const fehlend = Object.values(ARCHITEKTUREN)
    .map((target) => join(quelle.zentrale, `steuerzentrale-${target}`))
    .filter((pfad) => !existsSync(pfad));
  if (fehlend.length > 0) throw new Error(`missing (bun run build): ${fehlend.join(", ")}`);
  if (!existsSync(join(quelle.web, "index.html")))
    throw new Error(`missing (bun run build): ${quelle.web}/index.html`);
  for (const [arch, target] of Object.entries(ARCHITEKTUREN)) {
    mkdirSync(join(ziel, arch), { recursive: true });
    copyFileSync(
      join(quelle.zentrale, `steuerzentrale-${target}`),
      join(ziel, arch, "steuerzentrale"),
    );
  }
  cpSync(quelle.web, join(ziel, "web"), { recursive: true });
  mkdirSync(join(ziel, "daten"), { recursive: true });
  writeFileSync(join(ziel, "Containerfile"), containerfile());
};

/**
 * The Zentrale under its own Linux user (rootless, lingering): the host's network, so it listens on
 * 127.0.0.1 for the reverse proxy and takes the client's address only from there; the key as a
 * Podman secret; the settings in an environment file. No AutoUpdate: a person updates the Zentrale
 * (docs/installation.md).
 */
export const zentraleUnit = (image: string): string => {
  if (!IMAGE.test(image)) throw new Error("the image by digest: <registry>/<name>@sha256:…");
  return `# The Zentrale of the Steuerzentrale (docs/installation.md)
[Unit]
Description=Steuerzentrale (Zentrale)
Wants=network-online.target
After=network-online.target

[Container]
ContainerName=steuerzentrale
Image=${image}
Network=host
NoNewPrivileges=true
Secret=steuerzentrale-secret-key,type=env,target=STEUERZENTRALE_SECRET_KEY
EnvironmentFile=%h/steuerzentrale.env
Volume=steuerzentrale-daten:${ZENTRALE_DATEN}

[Service]
Restart=always
TimeoutStartSec=900

[Install]
WantedBy=default.target
`;
};

if (import.meta.main) {
  const [befehl, a, b] = process.argv.slice(2);
  if (befehl === "kontext" && a) {
    kontextAnlegen(
      { zentrale: join(ROOT, "apps/zentrale/dist"), web: join(ROOT, "apps/web/dist") },
      a,
    );
    console.log(`image context in ${a}`);
  } else if (befehl === "unit" && a && b) {
    mkdirSync(b, { recursive: true });
    writeFileSync(join(b, "steuerzentrale.container"), zentraleUnit(a));
    console.log(`steuerzentrale.container for ${a} in ${b}`);
  } else {
    console.error(
      "usage: bun scripts/release-kandidat.ts kontext <ordner> | unit <image@digest> <ordner>",
    );
    process.exit(2);
  }
}
