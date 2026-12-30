import type { Meta, StoryObj } from "@storybook/react-vite";

// The source colours behind the grayscale, pastel and gruvbox themes, as fixed
// values: the toolbar theme does not change them. tokens.css assigns them to
// roles, and adds the steps between them that a full theme needs.
interface Colour {
  name: string;
  hex: string;
}

function Palette({ groups }: { groups: { title: string; colours: Colour[] }[] }) {
  return (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      {groups.map(({ title, colours }) => (
        <section key={title}>
          <h3 style={{ margin: "0 0 0.75rem", fontSize: "0.875rem" }}>{title}</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(9rem, 1fr))",
              gap: "0.75rem",
            }}
          >
            {colours.map(({ name, hex }) => (
              <div
                key={name}
                style={{
                  border: "1px solid var(--border-strong)",
                  borderRadius: "var(--radius)",
                  overflow: "hidden",
                }}
              >
                <div style={{ height: "4.5rem", background: hex }} />
                <div style={{ padding: "0.5rem 0.625rem", background: "var(--bg)" }}>
                  <div>{name}</div>
                  <code style={{ fontFamily: "var(--font-mono)", color: "var(--text-2)" }}>
                    {hex}
                  </code>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const meta = {
  title: "Foundations/Palettes",
  component: Palette,
} satisfies Meta<typeof Palette>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Grayscale: Story = {
  args: {
    groups: [
      {
        title: "Grayscale",
        colours: [
          { name: "Black", hex: "#000000" },
          { name: "Dark gray", hex: "#4b5563" },
          { name: "Gray", hex: "#9ca3af" },
          { name: "Light gray", hex: "#d1d5db" },
          { name: "White", hex: "#ffffff" },
        ],
      },
    ],
  },
};

export const Pastels: Story = {
  args: {
    groups: [
      {
        title: "Pastels",
        colours: [
          { name: "Mint", hex: "#b5ead7" },
          { name: "Lavender", hex: "#c7ceea" },
          { name: "Peach", hex: "#ffc8a2" },
          { name: "Sky", hex: "#a2d2ff" },
        ],
      },
    ],
  },
};

/** The micro editor's gruvbox scheme, with the one-accent ramp of a starship
 *  prompt built on the same palette. */
export const Gruvbox: Story = {
  args: {
    groups: [
      {
        title: "Editor (micro)",
        colours: [
          { name: "Background", hex: "#282828" },
          { name: "Cursor line", hex: "#3c3836" },
          { name: "Status line", hex: "#665c54" },
          { name: "Comment", hex: "#928374" },
          { name: "Foreground", hex: "#ebdbb2" },
          { name: "Statement", hex: "#fb4934" },
          { name: "Symbol", hex: "#d79921" },
          { name: "Search", hex: "#fabd2f" },
          { name: "String", hex: "#b8bb26" },
          { name: "Identifier", hex: "#8ec07c" },
          { name: "Constant", hex: "#d3869b" },
          { name: "Underlined", hex: "#458588" },
        ],
      },
      {
        title: "Prompt (starship)",
        colours: [
          { name: "User", hex: "#504945" },
          { name: "Directory", hex: "#45403d" },
          { name: "Git (the accent)", hex: "#689d6a" },
          { name: "Runtime", hex: "#3c3836" },
          { name: "Container", hex: "#32302f" },
          { name: "Time", hex: "#1d2021" },
          { name: "Container text", hex: "#83a598" },
        ],
      },
    ],
  },
};
