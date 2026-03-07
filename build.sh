#!/bin/bash
# House Mobile Build Script
echo "Starting build process..."
cd frontend
npm install
npm run build
echo "Build completed successfully!"
