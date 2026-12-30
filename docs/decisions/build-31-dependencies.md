# Build 31 dependency decisions

The Build 30 lockfile produced 28 npm findings including six high severity findings. Omitting development packages left 24 including two high. Counts include dependent packages. Both scans reported zero after a clean install of the revised lockfile. Advisory feeds change, so rerun both checks for each release.

- Use the same react-native-svg patch in the app and the root test environment. npm 11 resolved the workspace-only edge to css-select 5 despite a root override. With a direct root edge, npm resolves css-select 7 and patched css-what and domutils throughout. The app uses native drawing primitives. Keep CSS parsing out of the shipping JS bundle.
- Pin parse5 for the DOM tooling. Limit the glob and minimatch overrides to affected modern versions. Older callers still depend on the callback interface. npm continues to issue legacy package deprecation notices.
- When upstream packages accept patched versions, remove each override separately. Check `npm ls css-select css-what domutils glob minimatch parse5`, both audits, `npm run check`, the Expo export and the Android build with `node tools/check-release.mjs`. Watch for module format changes on Node 24 and for bundled CSS tooling. Avoid forced framework downgrades.

This changes the dependency graph only. No runtime permissions, storage migrations or paid services change.
