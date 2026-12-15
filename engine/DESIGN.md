# Prehog Engine

Use [b5de5C2ni](https://ui.shadcn.com/create?preset=b5de5C2ni) for editor surfaces only. Mira, neutral dark base, teal theme and charts, Geist with inherited headings, Lucide, zero radius, default translucent menus and subtle menu accents. Keep the running game visible inside its outlined frame. Dock the inspector on the right or below the game on narrow screens. The host game retains its own design system.

Use the checked-in dark values from the shadcn init registry in src/styles/theme.css. Adapt registry markup to @ui-sdk/solid in src/components/ui. Never install React registry components directly. Use the shared 28px Mira button and 14px button icons. Keep keyboard focus visible and avoid animated viewport resizing. Add each new primitive to /?engine=components.

Run `pnpm --filter @prehog/engine verify:ds` after changing controls. When deliberately replacing the preset, review the decoded options, update components.json and the theme, then update the snapshot in the verifier.
