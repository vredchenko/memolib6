import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Button } from "./Button";
import { Input } from "./Input";
import { Panel } from "./Panel";

const meta = {
  title: "Components/Panel",
  parameters: { layout: "fullscreen" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: function Render() {
    const [open, setOpen] = useState(true);
    return (
      <div style={{ padding: 24, minHeight: 360 }}>
        <Button onClick={() => setOpen(true)}>Open panel</Button>
        <p>The page stays usable while the panel is open. Escape closes it.</p>
        <Panel
          open={open}
          onClose={() => setOpen(false)}
          title="Edit tag"
          footer={
            <>
              <Button onClick={() => setOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => setOpen(false)}>
                Save
              </Button>
            </>
          }
        >
          <label style={{ display: "grid", gap: 6 }}>
            Name
            <Input defaultValue="recipes" />
          </label>
        </Panel>
      </div>
    );
  },
};
