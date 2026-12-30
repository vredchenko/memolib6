import type { Meta, StoryObj } from "@storybook/react-vite";

// The tokens every component reads. Switch theme in the toolbar: a theme only
// re-declares the tokens it changes, and no component CSS differs per theme.
const meta = {
  title: "Foundations/Themes",
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const surfaces = ["--bg", "--surface", "--surface-2", "--hover", "--selected", "--accent-soft"];
const lines = ["--rail", "--border", "--border-strong"];
const inks = ["--text", "--text-2", "--text-3", "--accent", "--accent-ink", "--danger"];

function Swatches({ title, names }: { title: string; names: string[] }) {
  return (
    <section>
      <h3 style={{ margin: "16px 0 8px", fontSize: 13 }}>{title}</h3>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, 150px)", gap: 10 }}>
        {names.map((name) => (
          <div key={name}>
            <div
              style={{
                height: 44,
                background: `var(${name})`,
                border: "1px solid var(--border-strong)",
                borderRadius: "var(--radius)",
              }}
            />
            <code style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>{name}</code>
          </div>
        ))}
      </div>
    </section>
  );
}

export const Colours: Story = {
  render: () => (
    <div>
      <Swatches title="Surfaces" names={surfaces} />
      <Swatches title="Lines" names={lines} />
      <Swatches title="Text and accents" names={inks} />
    </div>
  ),
};

// Every pairing of text and fill that a component uses, including the ones that
// only appear on hover or selection, which the component stories do not show.
const pairs = [
  ["--text", "--bg"],
  ["--text-2", "--bg"],
  ["--text-2", "--surface-2"],
  ["--text", "--hover"],
  ["--accent", "--bg"],
  ["--accent", "--hover"],
  ["--accent", "--selected"],
  ["--accent", "--accent-soft"],
  ["--on-accent", "--accent"],
  ["--on-accent", "--accent-ink"],
  ["--danger", "--bg"],
  ["--danger", "--danger-bg"],
  ["--on-danger", "--danger"],
  ["--toast-fg", "--toast-bg"],
] as const;

export const TextOnFills: Story = {
  render: () => (
    <div style={{ display: "grid", gap: "0.375rem", maxWidth: "26rem" }}>
      {pairs.map(([ink, fill]) => (
        <div
          key={ink + fill}
          style={{
            padding: "0.5rem 0.75rem",
            color: `var(${ink})`,
            background: `var(${fill})`,
            borderRadius: "var(--radius)",
          }}
        >
          {ink} on {fill}
        </div>
      ))}
    </div>
  ),
};

export const Type: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 12 }}>
      <p style={{ fontFamily: "var(--font-ui)", fontSize: 16, margin: 0 }}>
        Interface: the quick brown fox jumps over the lazy dog
      </p>
      <p style={{ fontFamily: "var(--font-serif)", fontSize: 16, margin: 0 }}>
        Reading: the quick brown fox jumps over the lazy dog
      </p>
      <p style={{ fontFamily: "var(--font-mono)", fontSize: 14, margin: 0 }}>
        Code: the quick brown fox jumps over the lazy dog
      </p>
    </div>
  ),
};
