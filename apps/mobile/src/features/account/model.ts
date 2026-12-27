export function validName(value: string) {
  return /^[\p{L}\p{N}_-]{2,30}$/u.test(value.trim());
}
