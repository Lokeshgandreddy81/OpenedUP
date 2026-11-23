"""
chapter_engine.config

Engine constants, versioning, and default parameters.
"""

from pathlib import Path
from typing import Final

# Parser version: Invalidation key for cached DocModel representations.
PARSER_VERSION: Final[str] = "2.0.0"

# Default local cache directory for parsed DocModels
DEFAULT_CACHE_DIR: Final[Path] = Path(".cache/chapter_engine")

# Coordinate tolerance (matches SPEC §4.1 epsilon = 1e-4)
Y_TOLERANCE: Final[float] = 1e-4

# Header / Footer band clustering defaults
MAX_HEADER_TOP_Y: Final[float] = 0.14  # Running headers reside in the top margin band (y <= 0.14)
MIN_FOOTER_BOTTOM_Y: Final[float] = 0.85  # Folios and footers reside in the bottom margin band (y >= 0.85)
MIN_HEADER_REPEAT_COUNT: Final[int] = 2  # Must repeat across at least 2 pages (or parity sets)
MIN_HEADER_PAGE_RATIO: Final[float] = 0.15  # Or appear on at least 15% of eligible pages

# Column detection defaults
COLUMN_GUTTER_MIN_WIDTH: Final[float] = 0.02  # Gutter must be at least 2% of page width
COLUMN_SPLIT_SEARCH_MIN: Final[float] = 0.35  # Look for gutter between 35% and 65% of page width
COLUMN_SPLIT_SEARCH_MAX: Final[float] = 0.65
TWO_COLUMN_LINE_THRESHOLD: Final[float] = 0.60  # At least 60% of content lines must fall clearly into col 0 or 1
