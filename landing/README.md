# Edge Rewards - LMS (Loyalty Management System)

A Next.js-based web application for Axis Bank's Edge Rewards program, providing a comprehensive loyalty management system with product catalog, voucher redemption, points management, and order processing capabilities.

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **React**: 19.0.0
- **TypeScript**: 5.x
- **Styling**: Tailwind CSS 4, Material-UI 7
- **State Management**: Zustand
- **Data Fetching**: TanStack React Query, Axios
- **UI Components**: Radix UI, shadcn/ui
- **Caching**: Redis (ioredis)
- **Build**: Standalone output mode

## Prerequisites

Before setting up the project, ensure you have the following installed:

- **Node.js**: v18.x or higher
- **npm**: v9.x or higher
- **Redis**: For caching and session management
- **Git**: For version control

## Setup Instructions

### 1. Clone the Repository

```bash
git clone <repository-url>
cd LMS_NextJS
```

### 2. Install Dependencies

**Important**: Always use the `-f` (force) flag when installing dependencies to resolve potential peer dependency conflicts:

```bash
npm install -f
```

This is required due to the complex dependency tree with React 19 and Next.js 16 compatibility requirements.

### 3. Environment Configuration

Copy the example environment file and configure it:

```bash
cp env.example .env.local
```

Edit `.env.local` and configure the following required variables:

#### Required Environment Variables

**Application Settings:**

- `NEXT_PUBLIC_BASE_PATH` - Base path for the application (leave empty for root)
- `NEXT_PUBLIC_SITE_URL` - Public site URL

**LMS API:**

- `LMS_API_BASE_URL` - LMS API base URL (server-side)
- `LMS_API_KEY` - LMS API Key (server-side)

**Feature Flags:**

- `NEXT_PUBLIC_ENABLE_LOCALE_SWITCHER` - Enable/disable locale switcher (true/false)

See `env.example` for a complete list of all available environment variables.

> ## Important:
>
> Only `LMS_API_BASE_URL` and `LMS_API_KEY` should be defined in `.env` file for server side.
> All other server side variables should come from LMS API.
> Check `lib/serverConfig.ts` for more details.
>
> ---
>
> Several of the client side variables are also loaded from the LMS API at runtime.
> Check `lib/clientConfigActions.ts` and `useClientConfig.ts` for more details.

### 4. Run Development Server

```bash
npm run dev
```

The application will be available at [http://localhost:3000](http://localhost:3000).

### 5. Git Hooks Setup (Husky)

The project uses Husky for git hooks. After installation, Husky will be automatically set up via the `prepare` script. The hooks will:

- Run ESLint and Prettier on staged files before commits
- Format code automatically

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build production bundle
- `npm run start` - Start production server (after build)
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint errors and format code with Prettier

## Project Structure

```
LMS_NextJS/
├── app/                    # Next.js App Router pages and routes
│   ├── _landingPage/      # Landing page components
│   ├── api/               # API routes
│   ├── cart/              # Shopping cart pages
│   ├── store/             # Store/product pages
│   ├── vouchers/          # Voucher pages
│   └── ...
├── apis/                  # API client functions
│   ├── lms/              # LMS API clients
│   └── cms/              # CMS API clients
├── components/            # Reusable React components
│   ├── ui/               # UI component library
│   └── ...
├── config/               # Configuration files
│   └── locales/         # Translation files (en, hi)
├── hooks/               # Custom React hooks
├── lib/                 # Utility functions
├── Provider/            # React context providers
└── public/              # Static assets
```

## Key Features

- 🛍️ **Product Catalog**: Browse products, vouchers, and deals
- 🛒 **Shopping Cart**: Add items, manage quantities, and checkout
- 💰 **Points Management**: View points balance, transaction history, and redeem points
- 📦 **Order Management**: Track orders and view order history
- ❤️ **Wishlist**: Save favorite products
- 🔐 **Authentication**: OAuth/SSO integration
- 🌐 **Multi-language**: English and Hindi support
- 📱 **Responsive Design**: Mobile-first responsive UI
- 🔄 **Offline Support**: Service worker for offline functionality

## Documentation

- **[Content Management Guide](./CONTENT_MANAGEMENT.md)** - How to manage static content and translations
- **[AWS Deployment Guide](./AWS_DEPLOYMENT.md)** - Instructions for deploying to AWS

## Building for Production

### Standard Build

```bash
npm run build
```

### Build with Custom Environment File

Use the provided build script with a specific environment file:

```bash
chmod +x build.sh
./build.sh --env .env.production
```

The build script will:

1. Build the Next.js application with the specified environment file
2. Copy static files to the standalone output
3. Copy the environment file to the standalone directory

## Development Guidelines

### Code Style

- The project uses ESLint and Prettier for code formatting
- Run `npm run lint:fix` before committing to auto-fix issues
- Git hooks will automatically format staged files

### Adding New Content/Translations

See [CONTENT_MANAGEMENT.md](./CONTENT_MANAGEMENT.md) for detailed instructions on:

- Adding new translations
- Using the `useContent` hook
- Managing content namespaces

### TypeScript

- Strict mode is enabled
- Use TypeScript for all new files
- Type definitions are available in `common/types/`

## Troubleshooting

### Dependency Installation Issues

If you encounter peer dependency warnings or conflicts:

```bash
# Always use force flag
npm install -f
```

### Redis Connection Issues

- Ensure Redis is running: `redis-cli ping` should return `PONG`
- Verify Redis password if authentication is enabled

### Build Errors

- Clear `.next` directory: `rm -rf .next`
- Clear node_modules and reinstall: `rm -rf node_modules && npm install -f`
- Check environment variables are properly set

## Learn More

- [Next.js Documentation](https://nextjs.org/docs) - Learn about Next.js features and API
- [React Query Documentation](https://tanstack.com/query/latest) - Data fetching and caching
- [Tailwind CSS Documentation](https://tailwindcss.com/docs) - Utility-first CSS framework
- [Zustand Documentation](https://zustand-demo.pmnd.rs/) - State management

## Support

For issues, questions, or contributions, please refer to the project's issue tracker or contact the development team.
