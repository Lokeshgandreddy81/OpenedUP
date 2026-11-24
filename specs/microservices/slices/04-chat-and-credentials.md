# Slice 04 — Chat orchestration and credentials

## Contract unlocked

Chat generation can deploy independently without changing streaming, provider selection, tools, saved conversations, or encrypted BYOK behavior.

## Hard boundary

This is a late slice. Chat currently coordinates provider dispatch, the encrypted credential vault, conversation/message writes, skills, artifacts, sandbox tools, and SSE. Credentials must remain owned by their service; conversation history and artifacts must remain owned by theirs. Chat cannot query their tables directly after extraction.

## Required contracts

Define versioned request/response/stream events, cancellation propagation, client disconnect behavior, provider timeouts, tool authorization, identity propagation, idempotent message persistence, credential resolution without exposing plaintext to logs, and partial-write recovery. Keep the existing BYOK key and encrypted rows unchanged.

## Verification gate

Exercise normal/temporary chats, refresh persistence, stop/cancel, provider error, tool invocation, attachment ownership, credential decrypt/read, connection limits, and event ordering in Preview. Compare old/new persistence outcomes; never double-run a paid model call. Canary by a controlled cohort and rollback to the monolith route on any mismatch.

## Implementer discretion

Keep browser-facing SSE at the gateway or proxy it transparently; choose only after verifying streaming behavior and timeout limits on the target Vercel projects.

## Human feedback that changes this slice

Changes to chat history semantics, credential ownership, or supported streaming event behavior require explicit product review.
