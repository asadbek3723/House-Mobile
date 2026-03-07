#!/bin/bash
# House Mobile Start Script
echo "Starting application..."
cd frontend
# Check if build exists, if not run dev
if [ -d "dist" ]; then
  npm run preview
else
  npm run dev
fi
