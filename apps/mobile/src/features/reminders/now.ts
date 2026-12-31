/** Minutes after midnight on this phone's clock. */
export function minuteNow(now = new Date()) {
  return now.getHours() * 60 + now.getMinutes();
}
