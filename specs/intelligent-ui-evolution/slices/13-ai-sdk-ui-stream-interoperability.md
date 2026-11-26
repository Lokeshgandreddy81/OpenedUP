# 13 — AI SDK UI stream interoperability

## Why

Vercel AI SDK's UI message stream provides a standard SSE boundary for chat text and typed data parts. Sara can accept that transport shape without replacing its message store, response renderer, or backend.

Reference: [AI SDK UI stream protocol](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol) and [generative user interfaces](https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces).

## Boundary

Sara selects this parser only when the response declares `x-vercel-ai-ui-message-stream: v1`. Text chunks remain ordinary chat text. The only custom data part rendered as a visual is `data-sara-presentation`, and its payload must pass Sara's shared composite schema before it is turned into the existing visual fence format. Unknown, reasoning, source, and tool parts are ignored; no tool is executed, no URL is trusted, and the AI SDK runtime is not installed. Invalid presentation data becomes a readable inline note while surrounding text is retained.

Step reset replaces the current streamed draft in each existing chat surface. The existing Sara and AG-UI stream paths remain unchanged.

## Ownership

The bounded protocol reader lives in `frontend/src/app/api/aiSdkUiMessageStream.ts`; the existing stream boundary dispatches to it from `chatApi.ts`. Sara's `AssistantResponse` remains the renderer for validated content.
