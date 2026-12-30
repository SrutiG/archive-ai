# Design System

How the app looks, and the parts to build it from.

## Rules

- **Three voices for text.** Headings are bold Playfair. The small title above a question, field or note is in light capitals (`ds-label`), never bold. Everything else is sentence case: help text in gray, answers in black.
- **Black fill means picked, or the main action.** Choices have a gray outline until they are picked. A picked picture keeps its colors and gets a thick black outline with a light gray background.
- **Lines.** Black around a page's own sections and buttons, `--color-border-input` around boxes to type in, `--color-border-secondary` between rows.
- **Square corners, no shadows.**
- **One gray for text**, `--color-text-secondary`. Lighter grays are too hard to read.
- **Tabs** use `TabBar`: a black line under the open one.
- **Windows** use `DialogWindow` in `src/components`: title on the left, `CloseButton` on the right, and the buttons that finish the task in `DialogWindow__actions`, which stays in view. Delete goes first in that row, as a link with `DialogWindow__apart`. A flow with steps passes `step`, so that the window keeps one height, and has Back in the same place. On a phone, a window fills the screen.
- **Focus** is drawn in `App.css` for every button, link and field. Do not remove it.

The quick questions (`MissingFieldsQuiz.css`) break these rules on purpose. They have rounded gray tiles so that they feel like a game.

## Structure

```
design-system/
├── tokens/
│   ├── colors.css      # Color variables
│   ├── typography.css  # Typography variables
│   └── spacing.css     # Spacing variables
├── components/
│   ├── Button.tsx      # Reusable button component
│   ├── CloseButton.tsx # The X that closes a window or a card
│   ├── Form.css        # The small titles, fields and help text of forms
│   ├── Heading.tsx     # Reusable heading component
│   ├── Text.tsx        # Reusable text component
│   ├── Divider.tsx     # Reusable divider component
│   ├── Message.tsx     # Success and error messages
│   ├── MessageIcon.tsx # The tick and exclamation mark on their own
│   ├── PageHeader.tsx  # Page header component
│   └── SectionHeader.tsx # Section header component
└── index.ts            # Main export file
```

## Usage

### Import Components

```tsx
import { Button, Heading, Text, PageHeader, SectionHeader } from '../design-system';

// Use Button
<Button variant="primary" size="medium">Click Me</Button>
<Button variant="secondary" size="small">Cancel</Button>

// Use Heading
<Heading level={1}>Page Title</Heading>
<Heading level={2}>Section Title</Heading>

// Use Text
<Text variant="body">Body text</Text>
<Text variant="description">Description text</Text>

// Use PageHeader
<PageHeader 
  title="Page Title" 
  description="Page description"
/>

// Use SectionHeader
<SectionHeader 
  title="Section Title" 
  description="Section description"
/>
```

### Use CSS Variables

```css
.my-component {
  color: var(--color-text-primary);
  background: var(--color-background);
  padding: var(--spacing-4);
  font-size: var(--font-size-base);
  font-family: var(--font-sans);
  border: var(--border-width-thin) solid var(--color-border-primary);
}
```

## Design Tokens

### Colors
- `--color-black`: #000
- `--color-white`: #fff
- `--color-gray-*`: Gray scale (100-600)
- `--color-text-primary`: Primary text color
- `--color-text-secondary`: Secondary text color
- `--color-border-primary`: Primary border color
- `--color-border-secondary`: Secondary border color
- `--color-success`, `--color-error`: Icons in success and error messages only. Their text stays black.

### Typography
- Font families: `--font-serif`, `--font-sans`, `--font-mono`
- Font sizes: `--font-size-xs` through `--font-size-3xl`
- Font weights: `--font-weight-light` through `--font-weight-bold`
- Letter spacing: `--letter-spacing-tight` through `--letter-spacing-wider`

### Spacing
- Spacing scale: `--spacing-0` through `--spacing-16`
- Border widths: `--border-width-thin`, `--border-width-medium`

## Components

### Button
- Variants: `primary`, `secondary`, `link`
- Sizes: `small`, `medium`, `large`
- All standard button props supported

### Heading
- Levels: 1-6
- Automatically styled with serif font

### Text
- Variants: `body`, `description`, `small`, `caption`
- Can render as `p`, `span`, or `div`

### Divider
- Variants: `primary`, `secondary`
- Orientation: `horizontal`, `vertical`

### Message
- Tones: `success`, `error`. The tone also sets the ARIA role.
- `inline` drops the box, for inside a dialog or a card
- Has no outer margin. Set it from the parent with `className`.
- Loading text and neutral notices do not use it

### PageHeader
- Displays page title and optional description
- Supports actions in top-right corner

### SectionHeader
- Displays section title and optional description
- Includes light divider underneath

