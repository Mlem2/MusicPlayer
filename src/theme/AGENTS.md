# `src/theme/` — Color Tokens & Tailwind Integration

Single source of truth for the app's color palette.

## Files

### `colors.js`
CommonJS module exporting `colors`:
- `fadedCharcoal`: `"#282728"` — Primary screen/app background.
- `washedBone`: `"#E5E3D9"` — Primary text and ghost icon tint (also used with opacity modifiers like `washedBone/60` and `washedBone/10`).
- `smudgedAmber`: `"#C89B67"` — Accent color (active track, filled CTA/play buttons, slider active track, artwork placeholder).
- `overcastSteel`: `"#3D3B39"` — Elevated surface background (`Surface`, `Artwork` container, inactive slider track, active row press state).

## Rules

- `tailwind.config.js` requires `./src/theme/colors` directly under `theme.extend.colors`, so adding a color here automatically exposes Tailwind classes (`bg-*`, `text-*`, `border-*`).
- Keep `colors.js` in CommonJS (`module.exports = colors`) so Metro/Tailwind config evaluation works in Node without ESM transpilation issues, while TypeScript/TSX files can still `import colors from "../theme/colors"`.
- Never hardcode hex color values in components or navigation headers; define them here first.
