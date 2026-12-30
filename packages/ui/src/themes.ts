/** Every theme in tokens.css. `base` is the default and has no `data-theme`
 *  block of its own: it is what `:root` declares. */
export const THEMES = [
  { id: "base", label: "Default" },
  { id: "engineering", label: "Engineering" },
  { id: "library", label: "Library" },
  { id: "grayscale", label: "Grayscale" },
  { id: "pastel", label: "Pastel" },
  { id: "gruvbox", label: "Gruvbox" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
