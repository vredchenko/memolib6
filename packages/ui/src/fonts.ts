/* Self-hosted fonts via Fontsource — bundled by Vite, never fetched from a CDN
   (see AGENTS.md). These back the data-type
   presets in tokens.css. Variable families cover every weight in one axis;
   IBM Plex is static, so we load only the weights the UI actually uses.
   Family names carry the "… Variable" suffix — the CSS stacks list those
   first with the plain family name as fallback. */

// Base theme (Inter + JetBrains Mono), Engineering (Geist), Library (Inter
// Tight + Source Serif 4). Plex stays available for the editor's mono option.
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/inter-tight/index.css";
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "@fontsource-variable/source-serif-4/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";

// IBM Plex (static — only the weights the UI uses).
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-serif/400.css";
import "@fontsource/ibm-plex-serif/500.css";
import "@fontsource/ibm-plex-serif/600.css";
