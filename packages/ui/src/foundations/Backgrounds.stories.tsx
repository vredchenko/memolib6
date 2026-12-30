import type { Meta, StoryObj } from "@storybook/react-vite";
import asfaltDark from "./backgrounds/asfalt-dark.png";
import asfaltLight from "./backgrounds/asfalt-light.png";
import brushedAlum from "./backgrounds/brushed-alum.png";
import cleanTextile from "./backgrounds/clean-textile.png";

// Candidate backgrounds, kept here for reference. No component or theme uses
// them yet. Authors and licences are in backgrounds/CREDITS.md.
interface Props {
  image: string;
  /** Shows through the transparent parts of the image. */
  color: string;
  size?: string;
  credit: string;
}

function Background({ image, color, size = "auto", credit }: Props) {
  return (
    <figure style={{ margin: 0 }}>
      <div
        style={{
          height: "20rem",
          backgroundImage: image,
          backgroundColor: color,
          backgroundSize: size,
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius)",
        }}
      />
      <figcaption style={{ marginTop: "0.5rem", color: "var(--text-2)" }}>{credit}</figcaption>
    </figure>
  );
}

const meta = {
  title: "Foundations/Backgrounds",
  component: Background,
} satisfies Meta<typeof Background>;
export default meta;
type Story = StoryObj<typeof meta>;

export const PlusPattern: Story = {
  args: {
    image: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23cccccc' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
    color: "#ffffff",
    size: "60px 60px",
    credit: "Hero Patterns, by Steve Schoger (CC BY 4.0)",
  },
};

export const BrushedAluminum: Story = {
  args: {
    image: `url("${brushedAlum}")`,
    color: "#e8e8e8",
    credit: "Subtle Patterns, by Tim Ward (CC BY-SA 3.0)",
  },
};

export const AsfaltLight: Story = {
  args: {
    image: `url("${asfaltLight}")`,
    color: "#f0f0f0",
    credit: "Subtle Patterns, by Atle Mo (CC BY-SA 3.0)",
  },
};

export const AsfaltDark: Story = {
  args: {
    image: `url("${asfaltDark}")`,
    color: "#2c2c2c",
    credit: "Subtle Patterns, by Atle Mo (CC BY-SA 3.0)",
  },
};

export const CleanTextile: Story = {
  args: {
    image: `url("${cleanTextile}")`,
    color: "#f8f8f8",
    credit: "Subtle Patterns, by N8rx (CC BY-SA 3.0)",
  },
};

export const GraphPaper: Story = {
  args: {
    image:
      "linear-gradient(#e0e0e0 1px, transparent 1px), linear-gradient(90deg, #e0e0e0 1px, transparent 1px)",
    color: "#ffffff",
    size: "20px 20px",
    credit: "CSS gradients",
  },
};

export const NotebookPaper: Story = {
  args: {
    image:
      "linear-gradient(90deg, transparent 39px, #f8d4d4 39px, #f8d4d4 41px, transparent 41px), repeating-linear-gradient(transparent, transparent 31px, #9fc5e8 31px, #9fc5e8 32px)",
    color: "#fefefe",
    size: "100% 32px",
    credit: "CSS gradients",
  },
};
