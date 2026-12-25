import type { Meta, StoryObj } from "@storybook/react-vite";
import { Star, Trash2 } from "lucide-react";
import { IconButton } from "./IconButton";

const meta = {
  title: "Components/IconButton",
  component: IconButton,
  args: { tooltip: "Star", children: <Star size={14} strokeWidth={1.6} /> },
} satisfies Meta<typeof IconButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Active: Story = { args: { tone: "active", tooltip: "Starred" } };
export const Danger: Story = {
  args: { tone: "danger", tooltip: "Delete", children: <Trash2 size={14} strokeWidth={1.6} /> },
};
export const Disabled: Story = { args: { disabled: true } };
