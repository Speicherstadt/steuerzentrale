import rootPaket from "../../../package.json" with { type: "json" };

/**
 * The version of the Steuerzentrale from the root package.json, the one place "Bump version" raises
 * and release.yml checks against the tag
 */
export const VERSION: string = rootPaket.version;
