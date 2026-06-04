#!/bin/bash
# Script to start the frontend dev server

# Get the directory of this script
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"

echo -e "\e[32m[STARTING] Frontend Dev Server...\e[0m"
cd "$DIR/frontend"

# Run frontend development server
npm run dev
