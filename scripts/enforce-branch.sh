#!/usr/bin/env bash
# Git pre-commit hook to prevent direct commits to main or test branches.

current_branch=$(git branch --show-current)

if [ "$current_branch" = "main" ]; then
    echo "❌ ERROR: Direct commits to 'main' (Production) are strictly forbidden!"
    echo "👉 Switch to 'dev' (or a feature branch) to commit your changes:"
    echo "   git checkout dev"
    exit 1
fi

if [ "$current_branch" = "test" ]; then
    echo "❌ ERROR: Direct commits to 'test' (Staging) are strictly forbidden!"
    echo "👉 Switch to 'dev' (or a feature branch) to commit your changes:"
    echo "   git checkout dev"
    exit 1
fi

exit 0
