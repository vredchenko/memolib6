import type { Preview } from "@storybook/react-vite";
import { useEffect } from "react";
import { TooltipProvider } from "../src";
import "../src/fonts";
import "../src/styles.css";

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    a11y: {
      // Every story is checked, and a violation fails the test run.
      test: "error",
      config: {
        rules: [{ id: "color-contrast", enabled: true }],
      },
    },
  },
  globalTypes: {
    theme: {
      description: "Theme",
      toolbar: {
        title: "Theme",
        icon: "paintbrush",
        items: [
          { value: "base", title: "Base" },
          { value: "engineering", title: "Engineering" },
          { value: "library", title: "Library" },
        ],
        dynamicTitle: true,
      },
    },
  },
  // STORYBOOK_THEME picks the theme the test run checks.
  initialGlobals: { theme: import.meta.env.STORYBOOK_THEME ?? "base" },
  decorators: [
    (Story, context) => {
      const theme = context.globals.theme as string;
      useEffect(() => {
        const root = document.documentElement;
        if (theme === "base") root.removeAttribute("data-theme");
        else root.setAttribute("data-theme", theme);
      }, [theme]);
      return (
        <TooltipProvider>
          <Story />
        </TooltipProvider>
      );
    },
  ],
};

export default preview;
