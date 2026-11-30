# Slice 2: manual compact workflow

Add an authenticated compact operation for saved conversations. Reuse the selected conversation model and existing credential resolution. Generate a structured continuation checkpoint, persist it through slice 1, and return a compact result for transcript UI. Handle empty history, concurrent requests, provider errors, and cancellation without corrupting existing checkpoint state.

UI exposes a manual compact action for saved chats, busy/error/completed states, and a visible transcript checkpoint. Temporary chats are excluded. Verify via endpoint tests and a browser interaction.
