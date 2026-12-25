import type { Meta, StoryObj } from "@storybook/react-vite";
import { Chip } from "./Chip";

const hue = (h: number) => ({ l: 0.94, c: 0.04, h });

const meta = {
  title: "Components/Chip",
  component: Chip,
  args: { children: "recipes" },
} satisfies Meta<typeof Chip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Plain: Story = {};
export const Coloured: Story = { args: { color: hue(150) } };
export const Dismissible: Story = {
  args: { color: hue(250), onDismiss: () => {}, dismissLabel: "Remove recipes" },
};
export const Link: Story = {
  args: { href: "https://example.com/", title: "Open example.com", children: "example.com" },
};

/** Text contrast holds at every hue, because lightness and chroma are fixed. */
export const EveryHue: Story = {
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxWidth: 420 }}>
      {Array.from({ length: 12 }, (_, i) => i * 30).map((h) => (
        <Chip key={h} color={hue(h)}>
          hue {h}
        </Chip>
      ))}
      <Chip color={{ l: 0.94, c: 0, h: 0 }}>neutral</Chip>
    </div>
  ),
};
