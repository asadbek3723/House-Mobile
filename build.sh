#!/bin/bash
# House Mobile - Build Validation Script

set -e

echo "--- Building Frontend ---"
cd frontend
npm install
npm run build
cd ..

echo "--- Building Telegram Bot ---"
cd telegram-bot
npm install
cd ..

echo "--- Building AI Service (venv setup) ---"
cd house-ai
python -m venv .venv
# Activate
if [[ "$OSTYPE" == "msys" || "$OSTYPE" == "win32" ]]; then
    source .venv/Scripts/activate
else
    source .venv/bin/activate
fi
pip install -r requirements.txt
cd ..

echo "Build completed successfully!"
