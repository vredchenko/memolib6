import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "./Button";

const meta = {
  title: "Components/Button",
  component: Button,
  args: { children: "Save" },
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Primary: Story = { args: { variant: "primary" } };
export const Danger: Story = { args: { variant: "danger", children: "Delete" } };
export const Disabled: Story = { args: { disabled: true } };
export const WithTooltip: Story = { args: { tooltip: "Save the memo (⌘S)" } };

export const Variants: Story = {
  render: () => (
    <div style={{ display: "flex", gap: 8 }}>
      <Button>Cancel</Button>
      <Button variant="primary">Confirm</Button>
      <Button variant="danger">Delete</Button>
      <Button disabled>Unavailable</Button>
    </div>
  ),
};
