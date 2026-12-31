// A white D that is also a plate seen from the side, holding a yolk.
// The colours match `brand` in apps/mobile/src/ui/theme.ts.
// Adaptive launchers can mask the outer 1/5 on every side.
export function mark(adaptive = false) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 100 100">
${adaptive ? "" : '<rect width="100" height="100" fill="#0C3B2E"/>'}
<g transform="translate(50 50) scale(${adaptive ? 0.72 : 1}) translate(-50 -50)">
 <path d="M27 20h23a30 30 0 0 1 0 60H27a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6z" fill="#FFFFFF"/>
 <circle cx="50" cy="50" r="15.5" fill="#F7B52C"/>
</g></svg>`;
}
