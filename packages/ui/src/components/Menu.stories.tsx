import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { Button } from "./Button";
import { Menu, type MenuItem } from "./Menu";

const meta = {
  title: "Components/Menu",
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const items: MenuItem[] = [
  { label: "Rename" },
  { label: "Move to…" },
  { label: "Export (coming soon)", disabled: true },
  { separator: true },
  { label: "Move to trash", danger: true },
];

function Demo() {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [last, setLast] = useState("nothing yet");
  return (
    <div
      style={{ padding: 24, minHeight: 280 }}
      onContextMenu={(e) => {
        e.preventDefault();
        setPos({ x: e.clientX, y: e.clientY });
      }}
    >
      <Button
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos({ x: r.left, y: r.bottom + 4 });
        }}
      >
        Open menu
      </Button>
      <p>Or right-click anywhere here. Last chosen: {last}</p>
      {pos && (
        <Menu
          x={pos.x}
          y={pos.y}
          onClose={() => setPos(null)}
          items={items.map((it) => (it.label ? { ...it, onSelect: () => setLast(it.label!) } : it))}
        />
      )}
    </div>
  );
}

export const Closed: Story = { render: () => <Demo /> };

/** Opened, then driven from the keyboard: arrows move, Enter chooses. */
export const Keyboard: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Open menu" }));
    const body = within(document.body);
    await expect(await body.findByRole("menu")).toBeVisible();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect(body.getByRole("menuitem", { name: "Move to…" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByText(/Last chosen: Move to…/)).toBeVisible();
  },
};

export const Open: Story = {
  render: () => <Demo />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Open menu" }));
    await expect(await within(document.body).findByRole("menu")).toBeVisible();
  },
};
