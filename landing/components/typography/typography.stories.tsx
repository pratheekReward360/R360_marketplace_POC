import type { Meta, StoryObj } from "@storybook/nextjs";
import { Typography } from "./typography";

const meta: Meta<typeof Typography> = {
  title: "Components/Typography",
  component: Typography,
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "A flexible, accessible, and theme-aware text component that standardizes font tokens and variants.",
      },
    },
  },
  argTypes: {
    as: {
      control: "select",
      options: ["p", "h1", "h2", "h3", "h4", "blockquote", "code", "small"],
    },
    size: {
      control: "select",
      options: [
        "xs",
        "sm",
        "base",
        "lg",
        "xl",
        "2xl",
        "3xl",
        "4xl",
        "5xl",
        "6xl",
        "7xl",
        "8xl",
        "9xl",
      ],
    },
    weight: {
      control: "select",
      options: [
        "thin",
        "extralight",
        "light",
        "normal",
        "medium",
        "semibold",
        "bold",
        "extrabold",
        "black",
      ],
    },
    style: {
      control: "select",
      options: ["normal", "italic"],
    },
    color: {
      control: "select",
      options: ["default", "muted", "primary", "secondary", "destructive"],
    },
    family: {
      control: "select",
      options: ["sans", "serif", "mono"],
    },
    align: {
      control: "select",
      options: ["left", "center", "right", "justify"],
    },
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof Typography>;

export const Default: Story = {
  args: {
    as: "p",
    size: "base",
    weight: "normal",
    children: "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Nulla facilisi.",
  },
};

export const Headings: Story = {
  render: () => (
    <div className="space-y-3">
      <Typography as="h1">Heading 1</Typography>
      <Typography as="h2">Heading 2</Typography>
      <Typography as="h3">Heading 3</Typography>
      <Typography as="h4">Heading 4</Typography>
    </div>
  ),
};

export const Styles: Story = {
  render: () => (
    <div className="space-y-2">
      <Typography style="italic">Italic text</Typography>
      <Typography weight="semibold">Semibold text</Typography>
      <Typography weight="bold" color="primary">
        Bold primary text
      </Typography>
      <Typography as="code">Inline code example</Typography>
      <Typography as="blockquote">
        “Simplicity is the soul of efficiency.” — Austin Freeman
      </Typography>
    </div>
  ),
};
