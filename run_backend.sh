#!/bin/bash
# Script to start the backend server

# Get the directory of this script
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"

echo -e "\e[34m[STARTING] Backend Server...\e[0m"
cd "$DIR/ai-platform-backend"

# Run backend development server
npm run dev
