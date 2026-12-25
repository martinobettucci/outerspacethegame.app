-- @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §6 | docs/SCHEMA.md §104 | docs/DAT.md §14
-- Completion now checks who signed the claim. Every change of title already
-- released a claim, so the current owner of a claiming hull is its signatory.
UPDATE events e SET payload = e.payload || jsonb_build_object('ownerId', s.owner_id)
  FROM ships s
 WHERE e.kind = 'salvage_claimed' AND e.processed_at IS NULL
   AND NOT e.payload ? 'ownerId' AND s.owner_id IS NOT NULL
   AND lower(e.payload->>'shipId') = s.id::text
   AND lower(e.payload->>'targetId') = s.claiming_target_id::text;
