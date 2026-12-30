# Content Management Guide

This guide explains how to manage static content and translations in the application.

## Quick Start

### Using Content in Components

1. Import the `useContent` hook:

```tsx
import { useContent } from "@/Provider/ContentProvider";
```

2. Use the `t` function to get translated content:

```tsx
function MyComponent() {
  const { t } = useContent();

  return (
    <div>
      <h1>{t("common", "labels.home")}</h1>
      <button>{t("common", "buttons.login")}</button>
    </div>
  );
}
```

## Adding New Content

### Step 1: Add to Config File

Edit the appropriate locale file in `config/locales/en/`:

```json
// config/locales/en/common.json
{
  "labels": {
    "myNewLabel": "My New Label"
  }
}
```

### Step 2: Use in Component

```tsx
const { t } = useContent();
const label = t("common", "labels.myNewLabel");
```

## Content Structure

### Namespace Organization

- `common` - Shared labels, buttons, messages
- `header` - Header-specific content
- `footer` - Footer-specific content
- `product` - Product page content
- `cart` - Cart page content
- `payment` - Payment flow content
- `store` - Store page content
- And more...

### Path Syntax

Use dot notation to access nested values:

- `t("common", "labels.home")` → `common.labels.home`
- `t("product", "productCard.new")` → `product.productCard.new`

## Dynamic Content

### String Replacements

Use placeholders with `{variableName}`:

```json
{
  "messages": {
    "welcome": "Welcome, {name}!"
  }
}
```

```tsx
t("common", "messages.welcome", { name: "John" });
// Returns: "Welcome, John!"
```

## Best Practices

✅ **DO:**

- Use `useContent` hook in all components
- Organize content by feature/page namespace
- Use descriptive keys (e.g., `buttons.login` not `btn1`)
- Add content to config files, not hardcode in components

❌ **DON'T:**

- Hardcode user-facing strings in components
- Use `useContent` in server components (use direct import instead)
- Mix content namespaces unnecessarily

## Server Components

For server components (like `layout.tsx`), import config directly:

```tsx
import commonEn from "@/config/locales/en/common.json";

export const metadata: Metadata = {
  title: commonEn.metadata.title,
};
```

## Adding New Languages

1. Create new locale folder: `config/locales/hi/` (for Hindi)
2. Copy English files and translate
3. Update `config/index.ts` to include new locale
4. Language will be available via locale switcher

## Examples

### Simple Text

```tsx
<h1>{t("common", "labels.home")}</h1>
```

### With Replacements

```tsx
<p>{t("product", "productCard.off", { discount: 20 })}</p>
// Returns: "20% OFF"
```

### Conditional Content

```tsx
const message = isLoggedIn ? t("common", "messages.welcomeBack") : t("common", "messages.welcome");
```

## Need Help?

- Check existing config files in `config/locales/en/` for examples
- Look at component examples using `useContent`
- Follow the namespace pattern for consistency
