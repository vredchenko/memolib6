import type { Meta, StoryObj } from "@storybook/react-vite";
import { LayoutGrid, List } from "lucide-react";
import { useState } from "react";
import { Segmented } from "./Segmented";

const meta = {
  title: "Components/Segmented",
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

type Theme = "base" | "engineering" | "library";

/** One tab stop. Arrow keys move the selection. */
export const Text: Story = {
  render: function Render() {
    const [value, setValue] = useState<Theme>("base");
    return (
      <Segmented<Theme>
        ariaLabel="Theme"
        value={value}
        onChange={setValue}
        options={[
          { value: "base", label: "Base" },
          { value: "engineering", label: "Engineering" },
          { value: "library", label: "Library" },
        ]}
      />
    );
  },
};

/** Icon-only options need an `ariaLabel` each. */
export const Icons: Story = {
  render: function Render() {
    const [value, setValue] = useState("grid");
    return (
      <Segmented
        ariaLabel="Layout"
        value={value}
        onChange={setValue}
        options={[
          { value: "grid", label: <LayoutGrid size={14} />, ariaLabel: "Grid" },
          { value: "list", label: <List size={14} />, ariaLabel: "List" },
        ]}
      />
    );
  },
};

export const Disabled: Story = {
  render: () => (
    <Segmented
      ariaLabel="Density"
      value="comfortable"
      onChange={() => {}}
      disabled
      options={[
        { value: "comfortable", label: "Comfortable" },
        { value: "compact", label: "Compact" },
      ]}
    />
  ),
};
