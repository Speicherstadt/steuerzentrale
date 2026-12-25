import { Input, m } from "@steuerzentrale/ui";
import type { KontoEingabe } from "../../../zentrale/src/routes/konto-schema.ts";

/** The fields below as the Zentrale takes them; JSON leaves out a password not entered */
export const kontoEingabe = (w: Record<string, string>): KontoEingabe => ({
  name: w.name ?? "",
  email: w.email ?? "",
  passwort: w.passwort,
});

/** Name, address and optional password of a new account (invitation, first owner) */
export const KontoFelder = () => (
  <>
    <Input label={m.einl_name()} name="name" autocomplete="name" required maxlength={100} />
    <Input label={m.anm_email()} name="email" type="email" autocomplete="email" required />
    <Input
      label={m.anm_passwort()}
      name="passwort"
      type="password"
      autocomplete="new-password"
      minlength={12}
      maxlength={128}
      hint={m.einl_passwort_hinweis()}
    />
  </>
);
