import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: ["../src/**/*.mdx", "../src/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y", "@storybook/addon-vitest"],
  // No usage telemetry, from a developer's machine or from CI.
  core: { disableTelemetry: true },
  framework: {
    name: "@storybook/react-vite",
    options: {},
  },
  viteFinal: async (config) => {
    // Relative paths, so the build works under a GitHub Pages subpath.
    config.base = "./";

    // Storybook's mocker plugin injects vite-inject-mocker-entry.js with an
    // absolute path that ignores `base`, which is a 404 under a subpath. This
    // rewrites it after every other HTML transform.
    config.plugins = config.plugins || [];
    config.plugins.push({
      name: "fix-storybook-mocker-base-path",
      transformIndexHtml: {
        order: "post",
        handler(html: string) {
          return html.replace(
            'src="/vite-inject-mocker-entry.js"',
            'src="./vite-inject-mocker-entry.js"',
          );
        },
      },
    });

    return config;
  },
};
export default config;
