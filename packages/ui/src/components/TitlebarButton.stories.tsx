import type { Meta, StoryObj } from "@storybook/react-vite";
import { PanelLeft } from "lucide-react";
import { TitlebarButton } from "./TitlebarButton";

const meta = {
  title: "Components/TitlebarButton",
  component: TitlebarButton,
  args: { tooltip: "Toggle sidebar", children: <PanelLeft size={15} strokeWidth={1.6} /> },
} satisfies Meta<typeof TitlebarButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Active: Story = { args: { active: true } };
