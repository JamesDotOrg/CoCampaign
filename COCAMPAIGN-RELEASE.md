# CoCampaign preview 0.2.0

- Existing upstream world encyclopedia, maps, calendar/timeline, manuscripts, sessions, quests, relationships and character sheets remain available.
- New campaign-scoped statblock library and custom template editor, with generic starter templates, typed fields, sections, columns, calculated sums, duplication, search, JSON package transfer, and GM-only multi-article attachments and a generic dice roller.
- Existing campaign storage adapter and backup paths are retained. Docker builds with Node 22 and places new local campaign data in the persistent /app/data volume. Existing campaign folders are not moved.
- Community publishing and optional integrations remain upstream functionality; the public gallery login link is removed, and Docker binds only to localhost. This is not a full removal or redesign of those systems. Private campaign pages are no longer cached by the service worker.
- No system-specific rule engine, arbitrary formula execution, drag-and-drop layout or public/player-visible statblocks in this preview.
- Automated tests added; run npm run typecheck, npm test, and docker compose up -d --build before using real campaign data.
