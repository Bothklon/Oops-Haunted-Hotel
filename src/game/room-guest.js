// Pixi side of a hotel guest: one standing doll that walks through the building, one sleeping doll inside its room.
// src/logic/guest-routine.js decides what the guest does; src/art/guest-poses.js draws the poses.
import { Container } from '../../vendor/pixi.min.mjs';
import { createGuestActor, createSleeper } from '../art/guest-poses.js';
import { createGuestRoutine } from '../logic/guest-routine.js';

const FRIGHT_ON_THE_WAY = 1.4; // seconds a guest runs when something scares it outside its room

/** roomLayer: container whose 0,0 is the top-left of the room. habits: routine of the same guest before a rebuild. */
export function createRoomGuest({ id, variant, bed, seed, roomLayer, options, keep }) {
  const actor = createGuestActor(id, variant);
  const c = new Container();
  c.addChild(actor.c);
  const same = keep && keep.id === id && keep.variant === variant;
  const routine = same ? keep.routine : createGuestRoutine(seed, options);
  let sleeper = null, walkT = 0, fright = same ? keep.fright() : 0, sleepT = seed * 1.7, facing = 1;

  return {
    c, id, variant, routine,
    fright: () => fright,
    scare(inRoom) { if (inRoom) routine.scare(); else fright = FRIGHT_ON_THE_WAY; },
    leave() { routine.leave(); fright = 0; },
    /** inRoom: the guest has reached its room. moving/dir: only for the way there. seen: is any of it on screen. */
    step(dt, progress, { inRoom, moving, dir }) {
      if (inRoom) {
        fright = 0;
        routine.step(dt, progress);
        sleepT += dt;
        if ((routine.state === 'run' || routine.state === 'tobed' || routine.state === 'getup') && routine.dir) {
          facing = routine.dir < 0 ? -1 : 1;
        }
        return;
      }
      if (fright > 0) fright -= dt;
      if (moving) {
        walkT += dt;
        if (dir) facing = dir < 0 ? -1 : 1;
      }
      this.moving = moving;
      this.dir = facing;
    },
    draw(inRoom, time, reduced) {
      const lying = inRoom ? routine.lying : 0;
      actor.c.alpha = 1 - lying;
      actor.c.visible = lying < 1;
      if (lying > 0 && !sleeper) { // baked the first time this guest goes to bed
        sleeper = createSleeper(id, variant, bed);
        sleeper.c.eventMode = 'none';
        roomLayer.addChild(sleeper.c);
      }
      if (sleeper) {
        sleeper.c.visible = lying > 0;
        sleeper.c.alpha = lying;
        if (lying > 0) sleeper.pose(reduced ? 1.2 : sleepT);
      }
      if (lying >= 1) return;
      actor.c.scale.x = facing;
      if (!inRoom) {
        const run = fright > 0;
        if (this.moving) actor.pose(run ? 'run' : 'walk', walkT, 1);
        else if (run) actor.pose('scare', reduced ? 1 : 0.6 + fright);
        else actor.pose('idle', reduced ? 0 : time + seed);
        return;
      }
      const { state, t } = routine;
      if (state === 'scare' || (reduced && state === 'run')) actor.pose('scare', reduced ? 1 : t);
      else if (state === 'run') actor.pose('run', t, 1);
      else if ((state === 'tobed' || state === 'getup') && !lying) actor.pose('walk', t, 1);
      else if (state === 'pant') actor.pose('idle', reduced ? 0 : t * 4);
      else actor.pose('idle', reduced ? 0 : time + seed);
    },
  };
}
