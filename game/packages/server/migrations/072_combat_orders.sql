-- @spec docs/BACKLOG.md#O4 | docs/SCHEMA.md §072 | docs/COMBAT.md §9/9.1
-- Keep the event clock independent of a commander's fire orders.
ALTER TABLE combat_participants
  ADD COLUMN automatic_order boolean NOT NULL DEFAULT false;

CREATE TABLE combat_screen_orders (
  engagement_id uuid NOT NULL REFERENCES combat_engagements(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES ground_units(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES ships(id) ON DELETE CASCADE,
  PRIMARY KEY (engagement_id,unit_id)
);
CREATE INDEX combat_screen_target ON combat_screen_orders(target_id);
CREATE INDEX combat_screen_battery ON combat_screen_orders(unit_id);

-- A battery on hold or response could only have opened a screen manually.
-- For an ambiguous origin keep the current restrictive posture instead.
INSERT INTO combat_screen_orders(engagement_id,unit_id,target_id)
 SELECT b.id,u.id,p.ship_id
   FROM combat_engagements b
   JOIN events e ON e.kind='combat_round' AND e.processed_at IS NULL
      AND e.payload->>'id'=b.id::text AND e.due_at=b.next_at
      AND e.payload->>'round'=(b.round_no+1)::text
   JOIN ground_units u ON u.id::text=e.payload->>'unitId' AND u.body_id=b.body_id
      AND u.owner_id=b.initiator_id AND u.posture IN ('hold','respond')
   JOIN combat_participants p ON p.engagement_id=b.id AND p.side='defense'
      AND p.ship_id::text=e.payload->>'unitTarget'
   WHERE b.mode='screen'
   ON CONFLICT DO NOTHING;

UPDATE combat_participants p SET automatic_order=true
 FROM combat_engagements e, ships s
 WHERE p.engagement_id=e.id AND p.ship_id=s.id AND e.mode='duel'
   AND p.side='attack' AND s.combat_posture IN ('all','unknown');
