import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Tooltip } from "./Tooltip";

const meta = {
  title: "Components/Tooltip",
  component: Tooltip,
  args: {
    label: "Pinned memos stay at the top", // The child must pass props through to a DOM element. A bare element
    // does; Button and IconButton take a `tooltip` prop for this instead.
    children: (
      <button type="button" className="m6-btn">
        Hover or focus me
      </button>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ padding: 48 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Tooltip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Below: Story = { args: { placement: "bottom" } };

/** Keyboard focus opens the tooltip at once, with no hover delay. */
export const OpenOnFocus: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("button")).toHaveFocus();
    await expect(await within(document.body).findByRole("tooltip")).toBeInTheDocument();
  },
};
