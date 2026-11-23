"""
chapter_engine.errors

Typed exception hierarchy for the PDF document model and chapter engine.
Guarantees loud, typed failures on malformed, empty, or encrypted PDFs.
"""

from typing import Optional


class ChapterEngineError(Exception):
    """Base exception for all chapter engine errors."""
    pass


class CorruptPdfError(ChapterEngineError):
    """Raised when a PDF file is corrupt, unreadable, or not a valid PDF."""
    def __init__(self, message: str, path: Optional[str] = None):
        self.path = path
        super().__init__(f"Corrupt PDF{f' ({path})' if path else ''}: {message}")


class EmptyPdfError(ChapterEngineError):
    """Raised when a PDF file is 0 bytes or contains 0 pages."""
    def __init__(self, message: str, path: Optional[str] = None):
        self.path = path
        super().__init__(f"Empty PDF{f' ({path})' if path else ''}: {message}")


class EncryptedPdfError(ChapterEngineError):
    """Raised when a PDF is encrypted and requires a password to open."""
    def __init__(self, message: str, path: Optional[str] = None):
        self.path = path
        super().__init__(f"Encrypted PDF{f' ({path})' if path else ''}: {message}")
