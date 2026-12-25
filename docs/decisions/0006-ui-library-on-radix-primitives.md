# ADR 0006: The UI library builds on Radix primitives with its own CSS

- **Date:** 2026-12-25
- **Status:** accepted

## Context

The web app came from memolib v1 with sixteen hand-written components and
about 3,500 lines of CSS in two global files. Positioning of the tooltip and
the confirmation used Floating UI; everything else was plain elements. v1 put
off two things: keyboard navigation in menus, and focus management in the
surfaces that open over the page. The context menu could not be used from the
keyboard at all.

Stage 2 moves the components into a library, `packages/ui`, with a Storybook
that runs accessibility checks. That needs an answer to what the library
builds on for the controls that are hard to get right: menus, tooltips,
popovers, dialogs, grouped options.

The look is already designed: one set of oklch tokens and three themes. It is
the part of v1 worth keeping.

## Options

- **Keep hand-written components on Floating UI.** No new dependency. We
  would write and test roving focus, type-ahead, focus return and the ARIA
  roles ourselves, which is the work v1 never got to.
- **Radix primitives with our own CSS (chosen).** Unstyled components that
  supply behaviour and accessibility; the existing CSS stays. Can be adopted
  one control at a time.
- **shadcn/ui.** Radix underneath, source copied into the repository. Brings
  Tailwind into every component, so the existing CSS would be rewritten.
- **Radix Themes.** Fastest start, but it is a styled theme: the app would
  take its look and lose its own.
- **Base UI.** Unstyled like Radix, one package, more actively developed,
  shorter track record. Fills the same slot; not chosen, to stay with the
  library already familiar from another project.

## Decision

`packages/ui` (`@memolib6/ui`) holds the tokens, themes, element defaults and
components. Components keep their own CSS, one file per component, with class
names prefixed `m6-`. The controls with real interaction behaviour are built
on Radix primitives, from the single `radix-ui` package:

| Component        | Built on                                                         |
| ---------------- | ---------------------------------------------------------------- |
| `Menu`           | Radix Dropdown Menu, anchored to a zero-size element at a point  |
| `Tooltip`        | Radix Tooltip                                                    |
| `ConfirmPopover` | Radix Popover when anchored, non-modal Radix Dialog when centred |
| `Segmented`      | Radix Radio Group                                                |

The rest stay plain elements, because the browser already does their job:
`Button`, `IconButton`, `TitlebarButton`, `Chip`, `Kbd`, `Toast`, and the
native `Input`, `Select`, `Checkbox` and `Slider`. `Panel` stays hand-written:
it is deliberately non-modal, keeps focus where it was and does not close on
an outside click, which is not what a Radix dialog does.

The package is consumed as source through the workspace; it has no build
step of its own. Floating UI is no longer a dependency.

Storybook runs every story in a browser with axe, once per theme, and a
violation fails CI.

## Consequences

- The menu works from the keyboard: arrows, Home and End, type-ahead, Enter,
  Escape, and focus returns to where it was.
- A confirmation takes focus when it opens, on Cancel, so Enter cannot
  confirm a deletion by accident.
- The segmented control is one tab stop, and arrow keys move the selection.
- Tooltips share one hover delay through a `TooltipProvider` at the root of
  the app. A `Tooltip` without one above it throws.
- The accessibility checks found contrast failures in the v1 design, which
  were fixed in the tokens: the danger red is darker, text on accent and
  danger fills is a token (`--on-accent`, `--on-danger`) so the dark theme can
  use dark text on its light fills, the library theme's accent is slightly
  darker, and the native select takes the theme's colours.
- A visible focus ring is drawn for keyboard focus on buttons and links.
- The app's own layout CSS (shell, sidebar, editor, the big views) is one file
  per feature in `apps/web`, beside the feature's components. Its class names
  are not prefixed; only the library's are.
- Radix adds to the bundle. It is one dependency with a wide surface, and
  its components render some markup we do not control.

## Revisit when

Radix stops being maintained, or a control is needed that it does not have
and Base UI does.
