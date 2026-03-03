"""
House AI — Utilities
Helper functions for prompt management and data loading.
"""

import json
import logging
import os
from functools import lru_cache

logger = logging.getLogger("house_ai")

@lru_cache()
def load_platform_guide() -> str:
    """Load and format the platform guide from JSON resource."""
    try:
        # Resolve path relative to this file
        current_dir = os.path.dirname(os.path.abspath(__file__))
        json_path = os.path.join(current_dir, "..", "resources", "platform_guide.json")
        
        with open(json_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        
        # Format as markdown for LLM
        guide = f"## {data['platform_name']} Guide\n\n"
        guide += f"{data['description']}\n\n"
        
        guide += "### Navigation:\n"
        for key, val in data['navigation'].items():
            guide += f"- {val}\n"
            
        guide += "\n### Features & Shortcuts:\n"
        for key, val in data['features'].items():
            guide += f"- {val}\n"
            
        guide += "\n### Support:\n"
        for key, val in data['support'].items():
            guide += f"- {val}\n"
            
        return guide
    except Exception as e:
        logger.error(f"Failed to load platform guide: {e}")
        return "House Mobile platform guide is currently unavailable."
