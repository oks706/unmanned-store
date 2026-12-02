import { describe, expect, it } from 'vitest';
import { BLOCKS } from '../shared/layout.ts';
import { PROP_FOOTPRINTS } from '../shared/props.ts';
import { createRobot, LEFT_DOOR, RIGHT_DOOR, ROBOTS, stepRobot, type RobotEnv, type RobotId } from '../shared/robots.ts';
import { CALL_LINES, CALL_SECONDS, callLineAt } from '../shared/call.ts';
import {
  cctvStamp, clockLabel, intruderLine, LURK_DELAY, POWER_OUT_GRACE, powerUsage, withSubjectParticle,
} from '../shared/rules.ts';
import { blockRect, cameraSees, segmentHitsRect } from '../shared/visibility.ts';
import { CCTV_CAMERAS, LAMPS, MORNING_INTENSITY, TUBE_LIT_INTENSITY } from '../shared/layout.ts';

const robotDef = (id: RobotId) => ROBOTS.find((def) => def.id === id)!;
const env = (overrides: Partial<RobotEnv> = {}): RobotEnv => ({
  hours: 0,
  watched: () => false,
  shutterClosed: () => false,
  random: () => 0.5,
  ...overrides,
});

describe('CCTV visibility', () => {
  const at = (x: number, z: number, y: number) => [x, y, z] as const;
  it('shows each robot at its starting point on that room camera', () => {
    expect(cameraSees(CCTV_CAMERAS[0]!, at(0.6, -10.2, 1.45))).toBe(true); // A at the entrance, CAM 1
    expect(cameraSees(CCTV_CAMERAS[4]!, at(6.2, 4.4, 0.8))).toBe(true); // B in the warehouse, CAM 5
    expect(cameraSees(CCTV_CAMERAS[1]!, at(-4.0, -8.7, 1.25))).toBe(true); // D at the counter, CAM 2
  });
  it('shows both office doors from the corridor and warehouse cameras', () => {
    expect(cameraSees(CCTV_CAMERAS[5]!, at(LEFT_DOOR.x, LEFT_DOOR.z, 1.4))).toBe(true);
    expect(cameraSees(CCTV_CAMERAS[4]!, at(RIGHT_DOOR.x, RIGHT_DOOR.z, 0.8))).toBe(true);
  });
  it('does not see through walls', () => {
    expect(cameraSees(CCTV_CAMERAS[2]!, at(-4.0, 3.2, 1.2))).toBe(false); // corridor from the fridge camera
    expect(cameraSees(CCTV_CAMERAS[5]!, at(6.2, 4.4, 1.0))).toBe(false); // warehouse from the corridor camera
  });
});

describe('robot routes', () => {
  // Anything at robot body height blocks a route, padded by the robot's radius.
  const obstacles = [...BLOCKS, ...PROP_FOOTPRINTS]
    .filter((block) => block.center[1] - block.size[1] / 2 < 1.0 && block.center[1] + block.size[1] / 2 > 0.2)
    .map((block) => ({ key: block.key, rect: blockRect(block, 0.25) }));

  for (const def of ROBOTS) {
    def.routes.forEach((route, routeIndex) => {
      it(`robot ${def.id} route ${routeIndex} stays clear of walls and fittings`, () => {
        for (let index = 0; index + 1 < route.length; index += 1) {
          const from = route[index]!;
          const to = route[index + 1]!;
          const hit = obstacles.find((obstacle) => segmentHitsRect(from.x, from.z, to.x, to.z, obstacle.rect));
          expect(hit?.key, `segment ${index} (${from.x},${from.z}) -> (${to.x},${to.z})`).toBeUndefined();
        }
      });
    });
  }
});

describe('robot behaviour', () => {
  it('sleeps until its wake hour', () => {
    const robot = createRobot(robotDef('b'));
    expect(stepRobot(robot, 1, env({ hours: 2.5 }))).toEqual([]);
    expect(robot.phase).toBe('asleep');
    expect(stepRobot(robot, 1, env({ hours: 3 }))).toEqual([{ kind: 'woke' }]);
    expect(robot.phase).toBe('holding');
  });

  it('moves along its route and freezes while watched', () => {
    const robot = createRobot(robotDef('a'));
    stepRobot(robot, 0, env({ hours: 1 }));
    robot.timer = 0;
    expect(stepRobot(robot, 0.01, env())).toEqual([{ kind: 'departed' }]);
    const start = { x: robot.x, z: robot.z };
    stepRobot(robot, 1, env({ watched: () => true }));
    expect({ x: robot.x, z: robot.z }).toEqual(start);
    stepRobot(robot, 1, env());
    expect(Math.hypot(robot.x - start.x, robot.z - start.z)).toBeCloseTo(robotDef('a').speed, 5);
  });

  const atDoor = (id: RobotId) => {
    const robot = createRobot(robotDef(id));
    const route = robot.def.routes[0]!;
    robot.phase = 'at-door';
    robot.index = route.length - 1;
    robot.x = route[robot.index]!.x;
    robot.z = route[robot.index]!.z;
    return robot;
  };

  it('gives up and retreats after lingering at a closed shutter', () => {
    const robot = atDoor('a');
    expect(stepRobot(robot, 5, env({ shutterClosed: () => true }))).toEqual([]);
    expect(stepRobot(robot, 2, env({ shutterClosed: () => true }))).toEqual([{ kind: 'retreated', side: 'left' }]);
    expect(robot.phase).toBe('holding');
    expect(robot.index).toBe(robot.def.retreatTo);
    expect(robot.attempts).toBe(1);
  });

  it('comes in through an open door', () => {
    const robot = atDoor('b');
    expect(stepRobot(robot, 2, env())).toEqual([]);
    expect(stepRobot(robot, 1, env())).toEqual([{ kind: 'attack', side: 'right' }]);
    expect(robot.phase).toBe('entering');
  });
});

describe("owner's call subtitles", () => {
  it('starts on the first line, ends on the last and never goes backwards', () => {
    expect(callLineAt(0)).toBe(0);
    expect(callLineAt(CALL_SECONDS - 0.1)).toBe(CALL_LINES.length - 1);
    expect(callLineAt(CALL_SECONDS + 10)).toBe(CALL_LINES.length - 1);
    let previous = 0;
    for (let second = 0; second <= CALL_SECONDS; second += 0.5) {
      const line = callLineAt(second);
      expect(line).toBeGreaterThanOrEqual(previous);
      previous = line;
    }
    expect(previous).toBe(CALL_LINES.length - 1);
  });
  it('keeps each line on screen long enough to read', () => {
    CALL_LINES.forEach((line, index) => {
      const next = CALL_LINES[index + 1]?.at ?? CALL_SECONDS;
      expect(next - line.at, line.text).toBeGreaterThanOrEqual(2.5);
      expect(line.text.length, line.text).toBeLessThanOrEqual(50);
    });
  });
});

describe('night rules', () => {
  it('formats the clock from midnight to 6 AM', () => {
    expect(clockLabel(0)).toBe('AM 12:00');
    expect(clockLabel(70)).toBe('AM 1:00');
    expect(clockLabel(105)).toBe('AM 1:30');
    expect(clockLabel(420)).toBe('AM 6:00');
    expect(cctvStamp(70)).toBe('2026-12-01 01:00:00');
  });
  it('names who came in on the game-over line with the right subject particle', () => {
    expect(intruderLine(230, '안내봇')).toBe('AM 3:10, 안내봇이 관리실에 들어왔습니다.');
    expect(intruderLine(230)).toBe('AM 3:10, 무언가가 관리실에 들어왔습니다.');
    expect(withSubjectParticle('로보')).toBe('로보가');
    for (const robot of ROBOTS) expect(intruderLine(0, robot.name)).not.toContain('(가)');
  });
  it('shows the power-cut robot in its doorway well before it comes in', () => {
    expect(POWER_OUT_GRACE[0] - LURK_DELAY).toBeGreaterThanOrEqual(3);
    expect(POWER_OUT_GRACE[1]).toBeGreaterThanOrEqual(POWER_OUT_GRACE[0]);
  });
  it('turns every store lamp on at 6 AM, the dead ones too', () => {
    const store = LAMPS.filter((lamp) => lamp.key.startsWith('lamp/store-'));
    expect(store.length).toBe(6);
    for (const lamp of store) expect(MORNING_INTENSITY[lamp.key], lamp.key).toBeGreaterThanOrEqual(TUBE_LIT_INTENSITY);
    expect(store.some((lamp) => lamp.intensity < TUBE_LIT_INTENSITY)).toBe(true);
  });
  it('counts every device in use', () => {
    expect(powerUsage({ monitorUp: false, shutters: { left: false, right: false }, lights: { left: false, right: false } })).toBe(1);
    expect(powerUsage({ monitorUp: true, shutters: { left: true, right: false }, lights: { left: false, right: true } })).toBe(4);
  });
});
