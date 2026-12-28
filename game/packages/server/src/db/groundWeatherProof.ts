/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import type pg from 'pg';
import { config } from '../config.js';
import { combatBoard } from '../services/combatIntel.js';
import { planetDetail } from '../services/planets.js';
import { registerPlayer, type RegisterResult } from '../services/players.js';
import { bulletinFor } from '../services/weather.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { rebaseShipDrain } from '../sim/shipDrain.js';
import { groundChoices } from './groundChoices.js';
import { LOCAL_CAREER_PASSWORD } from './proofIndustry.js';

/** The same working street on each buildable shore. No change to a draw,
 * to the number of plots or to the clock. Only for a fresh local visit. */
async function street(c: pg.PoolClient, body: string, home: string) {
  await c.query(`UPDATE bodies b SET owner_id=h.owner_id, population=h.population,
    pop_children=h.pop_children, pop_seniors=h.pop_seniors, peoples=h.peoples,
    pop_as_of=now(), colonized_at=now() FROM bodies h WHERE b.id=$1 AND h.id=$2`, [body, home]);
  await c.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,run_pct,recipe,lines,staffed_at)
    SELECT $1,kind,tier,plot,'active',crew,100,product,foods::jsonb,now()-interval '400 days'
    FROM (VALUES
      ('residential',1,0,0,NULL,NULL),
      ('smelter',1,1,25,'steel_l',NULL),
      ('depot',2,2,14,NULL,NULL),
      ('farm',2,4,30,'food_1','[{"recipe":"food_1","on":true},{"recipe":"food_2","on":true}]')
    ) AS sites(kind,tier,plot,crew,product,foods)`, [body]);
  await c.query(`INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
    SELECT $1,item,24,0,now() FROM unnest(ARRAY['water','oxygen','ore','carbon','phosphor',
      'sulfur','silicon','food_1','food_2','fuel_cells']) AS store(item)`, [body]);
}

/** A poison world stays wild. The telescope licenses its bulletin. The
 * monitor looks down from a freighter on station before the first round.
 * There is no order or scheduled shot during the visit. */
async function hover(c: pg.PoolClient, body: string, { playerId, spawn }: RegisterResult, other: string) {
  await c.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,run_pct,staffed_at)
    VALUES($1,'telescope',2,0,'active',20,100,now()-interval '400 days')`, [spawn.starterPlanetId]);
  const { rows } = await c.query(`UPDATE ships s SET status='hovering',x=b.x,y=b.y,
    docked_body_id=NULL,docked_at=NULL,hover_body_id=b.id,engine_type='hot',
    fuel='{"hot":20}',fuel_as_of=now() FROM bodies b WHERE s.id=$1 AND b.id=$2 RETURNING s.*`,
  [spawn.cargoShipId, body]);
  await rebaseShipDrain(c, rows[0], Date.now(), 'tank');
  const { rows: [watch] } = await c.query(`INSERT INTO combat_engagements
    (body_id,initiator_id,defender_id,mode,started_at,next_at)
    VALUES($1,$2,$3,'screen',now(),now()+interval '2 hours') RETURNING id`, [body, other, playerId]);
  await c.query(`INSERT INTO combat_participants(ship_id,engagement_id,side,joined_round)
    VALUES($1,$2,'defense',0)`, [spawn.cargoShipId, watch.id]);
}

/** prepareCareer has already checked the loopback connection and migrated
 * an isolated database. Check every view through the ordinary read services. */
export async function seedGround(pool: pg.Pool) {
  const { rows: [db] } = await pool.query(
    'SELECT current_database() AS name, EXISTS(SELECT 1 FROM players) AS occupied');
  if (config.TIME_SCALE !== 1 || db.occupied || !/^atg_dev_proof_[a-z0-9_]+$/.test(db.name))
    throw Error('Ground weather needs a fresh local proof at real time.');
  const choices = groundChoices(config.UNIVERSE_SEED, Date.now(), config.TIME_SCALE);
  let other: string | undefined;
  for (const [i, { email, climate, weather }] of choices.entries()) {
    const owner = await registerPlayer(pool, {
      email, password: LOCAL_CAREER_PASSWORD, displayName: 'Shore ' + (i + 1), politics: 'civic',
      universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
    });
    const { playerId, spawn } = owner;
    const body = spawn.wildPlanetIds[0]!, home = spawn.starterPlanetId;
    const wild = climate === 'poison';
    const login = 'ground-' + climate + '-' + weather + '@atg.local';
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('UPDATE players SET email=$2 WHERE id=$1', [playerId, login]);
      const { rowCount } = await c.query(`UPDATE bodies SET name=$2 WHERE id=$1 AND owner_id IS NULL
        AND seed=$3 AND climate=$4 AND (CASE WHEN climate='poison' THEN tiles=0 ELSE tiles>=6 END)`,
      [body, 'Maris ' + (i + 1), config.UNIVERSE_SEED + ':wild:' + email + ':0', climate]);
      if (!rowCount) throw Error('Unexpected shore at registration.');
      if (wild) {
        if (!other) throw Error('The local screen needs a second crew.');
        await hover(c, body, owner, other);
      } else {
        other ??= playerId;
        await street(c, body, home);
      }
      const town = wild ? home : body;
      await c.query(`INSERT INTO tech_unlocks(body_id,node_key)
        SELECT body_id,key FROM buildings WHERE body_id=$1 ON CONFLICT DO NOTHING`, [town]);
      await recomputePlanetRates(c, town, Date.now());
      await c.query('COMMIT');
    } catch (error) {
      await c.query('ROLLBACK');
      throw error;
    } finally {
      c.release();
    }
    const report = await bulletinFor(pool, playerId, body, config);
    if (report?.now.weather !== weather) throw Error('Unconfirmed weather over ' + climate + ' ' + weather);
    if (wild) {
      const { battles } = await combatBoard(pool, playerId);
      if (!battles?.some(({ world }) => world?.id === body && world.altitude === 'hover' &&
          world.terrain?.climate === 'poison' && !world.terrain.plan)) throw Error('No view of the wild shore.');
    } else {
      const { buildings } = await planetDetail(pool, playerId, body, Date.now());
      if (!['farm', 'smelter'].every(k => buildings.some(b => b.key === k && b.status === 'active')))
        throw Error('Missing work on the shore.');
    }
  }
}
