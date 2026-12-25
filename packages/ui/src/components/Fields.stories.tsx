import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Checkbox } from "./Checkbox";
import { Input } from "./Input";
import { Select } from "./Select";
import { Slider } from "./Slider";

// Input, Select, Checkbox and Slider are the browser's own controls with our
// styling. They are accessible as they come, provided each has a label.
const meta = {
  title: "Components/Form fields",
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const column = { display: "grid", gap: 6, maxWidth: 280 } as const;

export const TextInput: Story = {
  render: () => (
    <label style={column}>
      Name
      <Input placeholder="Untitled" />
    </label>
  ),
};

export const Password: Story = {
  render: () => (
    <label style={column}>
      Password
      <Input type="password" defaultValue="correct horse" />
    </label>
  ),
};

export const SelectField: Story = {
  render: () => (
    <label style={column}>
      Sort by
      <Select defaultValue="updated">
        <option value="updated">Last edited</option>
        <option value="created">Created</option>
        <option value="title">Title</option>
      </Select>
    </label>
  ),
};

export const CheckboxField: Story = {
  render: () => (
    <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <Checkbox defaultChecked />
      Show word count
    </label>
  ),
};

export const SliderField: Story = {
  render: function Render() {
    const [value, setValue] = useState(220);
    return (
      <label style={column}>
        Hue: {value}
        <Slider
          min={0}
          max={360}
          value={value}
          onChange={(e) => setValue(Number(e.target.value))}
        />
      </label>
    );
  },
};
