#!/bin/bash
set -e

# Parse args
ENV_FILE=""
CLEAN_BUILD=false

while [[ "$#" -gt 0 ]]; do
    case $1 in
        --env)
            ENV_FILE="$2"
            shift 2
            ;;
        --clean)
            CLEAN_BUILD=true
            shift
            ;;
        *)
            echo "Unknown argument: $1"
            exit 1
            ;;
    esac
done

# Validate
if [[ -z "$ENV_FILE" ]]; then
    echo "❌ ERROR: --env <env-file> argument is required."
    exit 1
fi

if [[ ! -f "$ENV_FILE" ]]; then
    echo "❌ ERROR: Env file '$ENV_FILE' does not exist."
    exit 1
fi

echo "Using env file: $ENV_FILE"

# Clean build artifacts if requested
if [[ "$CLEAN_BUILD" == true ]]; then
    echo "🧹 Cleaning build artifacts..."
    rm -rf .next .turbo node_modules/.cache tsconfig.tsbuildinfo
    echo "✅ Clean completed"
fi

# Build with env-cmd
env-cmd -f "$ENV_FILE" next build

# Copy static files
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public

# Copy env file to standalone
cp "$ENV_FILE" .next/standalone/

echo "✅ Build completed using $ENV_FILE"
