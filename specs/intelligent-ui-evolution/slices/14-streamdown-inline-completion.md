# 14 — Streamdown-style streaming Markdown

## Why

Streaming Markdown often reaches the UI before its closing emphasis or inline-code delimiter. Streamdown addresses incomplete Markdown during token delivery; Sara adapts that idea in its current renderer so a partial answer stays readable while it arrives.

Reference: [Streamdown](https://github.com/vercel/streamdown) and its [incomplete Markdown handling](https://github.com/vercel/streamdown/tree/main/packages/remend).

## Boundary

Only the live display gets a synthetic closing marker for one unambiguous unfinished bold, italic, strikethrough, or inline-code span. The message content remains untouched, so the final response, history, copy, and reopen behavior are unchanged. Ambiguous nested, malformed, escaped, or unsupported delimiter patterns are left alone.

Sara continues to own block parsing, tables, syntax-highlighted code, KaTeX, Mermaid, links, visual fences, and component styling. This slice adds no Markdown runtime or plugin package.

## Ownership

The streaming-only normalizer lives beside the chat renderer at `frontend/src/features/chat/components/streamingMarkdown.ts`; the real render and browser coverage live with `AssistantResponse` and the Intelligent UI chat preview.
