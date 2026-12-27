export function validName(value: string) {
  return /^[\p{L}\p{N}_-]{2,30}$/u.test(value.trim());
}

// Only for new accounts. Keep existing sign-in and sync passphrases compatible.
export function signupWarning(password: string, name: string, email: string) {
  const value = password.trim();
  if (Array.from(value).length < 15)
    return "Use at least 15 characters. Try several unrelated words.";
  const key = value.toLowerCase().normalize("NFKC");
  const identifiers = [name, email, email.split("@")[0]!].map((s) =>
    s.trim().toLowerCase().normalize("NFKC"),
  );
  if (
    identifiers.some(
      (id) =>
        id.length >= 4 &&
        key.startsWith(id) &&
        /^[\d\W_]*$/.test(key.slice(id.length)),
    )
  )
    return "Choose a password unrelated to your username or email.";
  if (
    /^(?:password|p@ssw0rd|qwerty|letmein|welcome|daily[ _-]?plate|iloveyou|admin|changeme|1234567890|abcdefghijklmnopqrstuvwxyz)[\d\W_]*$/i.test(
      key,
    ) ||
    /^(.{1,12})\1+$/u.test(key)
  )
    return "Avoid common passwords and repeating patterns.";
  return "";
}
