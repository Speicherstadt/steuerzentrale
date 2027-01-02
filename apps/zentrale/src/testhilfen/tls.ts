import * as x509 from "@peculiar/x509";

/* A server certificate for 127.0.0.1 from a test CA of its own, for the check from outside */
const P256 = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" } as const;
const TAG = 24 * 3600_000;

const pem = (art: string, der: ArrayBuffer) =>
  `-----BEGIN ${art}-----\n${Buffer.from(der)
    .toString("base64")
    .replace(/(.{64})/g, "$1\n")
    .trim()}\n-----END ${art}-----\n`;

const paar = async () =>
  (await crypto.subtle.generateKey(P256, true, ["sign", "verify"])) as CryptoKeyPair;

const privatPem = async (schluessel: CryptoKey) =>
  pem("PRIVATE KEY", await crypto.subtle.exportKey("pkcs8", schluessel));

/** A CA and a server certificate for 127.0.0.1 and localhost, valid around `jetzt` */
export const testTls = async (jetzt = Date.now()) => {
  const caPaar = await paar();
  const ca = await x509.X509CertificateGenerator.createSelfSigned({
    name: "CN=Test-CA",
    keys: caPaar,
    signingAlgorithm: P256,
    serialNumber: "01",
    notBefore: new Date(jetzt - TAG),
    notAfter: new Date(jetzt + TAG),
    extensions: [new x509.BasicConstraintsExtension(true, 0, true)],
  });
  const serverPaar = await paar();
  const zertifikat = await x509.X509CertificateGenerator.create({
    subject: "CN=localhost",
    issuer: ca.subject,
    publicKey: serverPaar.publicKey,
    signingKey: caPaar.privateKey,
    signingAlgorithm: P256,
    serialNumber: "02",
    notBefore: new Date(jetzt - TAG),
    notAfter: new Date(jetzt + TAG),
    extensions: [
      new x509.SubjectAlternativeNameExtension([
        { type: "dns", value: "localhost" },
        { type: "ip", value: "127.0.0.1" },
      ]),
      new x509.ExtendedKeyUsageExtension([x509.ExtendedKeyUsage.serverAuth]),
    ],
  });
  return {
    ca: ca.toString("pem"),
    zertifikat: zertifikat.toString("pem"),
    schluessel: await privatPem(serverPaar.privateKey),
  };
};
