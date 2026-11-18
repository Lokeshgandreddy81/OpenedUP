# 05 — New-turn follow

## Contract

Submitting a question moves the conversation view to that new turn even if the
learner was reading earlier messages. After that transition, manual scrolling
away from the latest response opts out of automatic follow until the learner
returns to the bottom.

## API seam and owner

`ChatMessages` owns scroll anchoring. It detects a newly appended user-message
identity because `ChatWindow` adds the user message and assistant placeholder
as one update. The scroll effect re-arms follow for that transition, then
continues to respect manual scroll changes during streaming and content resize.

## Review surface

Observe a send while near the bottom, a send after scrolling up, assistant
stream growth after the new turn, and a deliberate manual scroll during that
growth. The new user question and response should be reachable immediately;
streaming should not pull the learner back after they choose to read earlier
content.

## Decision budget

Keep the existing “jump to latest” control and container ownership. The
implementation may choose the smallest ref/effect arrangement that distinguishes
a new user turn from ordinary assistant updates.
