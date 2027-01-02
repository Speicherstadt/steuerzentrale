// The components of the Zentrale's UI (DESIGN.md) and the texts, compiled by Paraglide from
// messages/de.json and messages/en.json. Copied from Speicherstadt/kennwort, packages/ui
// (commit b1ee742), so the suite shares one look.

export { Button, type ButtonProps, buttonClass, IconButton } from "./components/button.tsx";
export { Dialog, type DialogProps } from "./components/dialog.tsx";
export { Icon, type IconProps } from "./components/icon.tsx";
export { Input, type InputProps } from "./components/input.tsx";
export { type Tab, Tabs, type TabsProps } from "./components/tabs.tsx";
export { cn } from "./lib/cn.ts";
export { m } from "./paraglide/messages.js";
export type { Locale } from "./paraglide/runtime.js";
export { getLocale, locales, setLocale } from "./paraglide/runtime.js";
