import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { Button } from "./Button";
import { ConfirmPopover } from "./ConfirmPopover";

const meta = {
  title: "Components/ConfirmPopover",
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function Demo({ anchored }: { anchored: boolean }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState("none");
  return (
    <div style={{ padding: 24, minHeight: 260, display: "flex", gap: 16, alignItems: "start" }}>
      <span style={{ flex: 1 }}>Outcome: {result}</span>
      <Button
        variant="danger"
        onClick={(e) => {
          setAnchor(e.currentTarget);
          setOpen(true);
        }}
      >
        Delete memo
      </Button>
      {open && (
        <ConfirmPopover
          title="Delete this memo?"
          body="It moves to the trash and can be restored from there."
          danger
          anchor={anchored ? anchor : null}
          onConfirm={() => {
            setResult("deleted");
            setOpen(false);
          }}
          onCancel={() => {
            setResult("cancelled");
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

const open: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Delete memo" }));
  const dialog = await within(document.body).findByRole("alertdialog");
  // Focus starts on Cancel, so Enter cannot delete by accident.
  await expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();
};

/** Anchored to the button that asked. */
export const Anchored: Story = { render: () => <Demo anchored />, play: open };

/** With no anchor (a keyboard shortcut, a menu item) the card is centred. */
export const Centred: Story = { render: () => <Demo anchored={false} />, play: open };

export const EscapeCancels: Story = {
  render: () => <Demo anchored />,
  play: async (context) => {
    await open(context);
    await userEvent.keyboard("{Escape}");
    await expect(within(context.canvasElement).getByText("Outcome: cancelled")).toBeVisible();
  },
};
