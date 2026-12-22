// Who signs the completion certificate. Fill in the name once it's agreed; until then only the title shows.
export const CERT_SIGNATORY_NAME = "";
export const CERT_SIGNATORY_TITLE = "Programme Lead, WorkBridge Empowerment Foundation";

/** e.g. WDNI-BTW-27-K7Q4XM (no 0/O/1/I so it's easy to read out). */
export function newCertificateNo(year = new Date().getFullYear()) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return `WDNI-BTW-${String(year).slice(-2)}-${code}`;
}
