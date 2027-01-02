-- @spec docs/BACKLOG.md#O5-6e | docs/OPTIONAL_SERVICES.md §3/4/7.5 | docs/GAME_BOOK.md §7/10/16 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24
-- At an equal deadline, the still-pending event with the higher id
-- follows the seal. Preserve its zero remainder and original identity.
ALTER TABLE custody_paused
 DROP CONSTRAINT custody_paused_check,
 ADD CONSTRAINT custody_paused_phase CHECK (EXTRACT(epoch FROM due_at)*1000 >= frozen_ms);

-- One active subject is enforced by custody_current. No secondary
-- flag can outlive a conquered or returned deed.
CREATE VIEW sleeping_worlds AS
 SELECT id AS receipt_id, subject_id AS body_id, owner_id, sealed_ms
   FROM custody_receipts WHERE kind='world' AND phase='sealed';
