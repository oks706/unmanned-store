// Run: pnpm exec forgeax project play scripts/playthrough.mjs --json
// Night 1 journey: start the shift, take the owner's call, use the doors and the CCTV, watch a robot
// give up at a closed shutter, lose to a robot that walks in through an open door, and start again.

const NIGHT = { read: 'store.night', timeoutMs: 20000 };
const DESK = { read: 'store.desk', timeoutMs: 20000 };
const STEP = { read: 'store.night' };

/** @param {import('@forgeax/engine/devkit').PlayContext} play */
export default async function playthrough(play) {
  const night = () => play.state('store.night');
  const robotA = (state) => state.robots.find((robot) => robot.id === 'a');
  /** Fast-forward game time (development host) or wait it out (release build). */
  const pass = async (seconds) => {
    if (!play.release) await play.advance(seconds, STEP);
    else await play.wait(seconds * 1000);
    return night();
  };

  await play.step('intro', async () => {
    await play.waitFor((state) => state.phase === 'intro', NIGHT);
    await play.screenshot('intro');
  });

  await play.step('start the shift and take the call', async () => {
    await play.keyboard.press('Enter');
    await play.waitFor((state) => state.phase === 'playing', NIGHT);
    await play.mouse.move([0.5, 0.5]);
    await play.waitFor((state) => state.call.status === 'ringing', NIGHT);
    await play.screenshot('phone-ringing');
    await play.keyboard.press('KeyC');
    await play.waitFor((state) => state.call.status === 'talking', NIGHT);
    await play.wait(1500);
    await play.screenshot('phone-talking');
    await play.keyboard.press('KeyC');
    await play.waitFor((state) => state.call.status === 'ended', NIGHT);
  });

  await play.step('left door: shutter and light', async () => {
    await play.mouse.move([0.02, 0.5]);
    await play.waitFor((state) => state.yaw < -0.9, DESK);
    await play.keyboard.press('KeyA');
    await play.waitFor((state) => state.lights.left === true, NIGHT);
    await play.wait(400);
    await play.screenshot('left-door-lit');
    await play.keyboard.press('KeyQ');
    await play.waitFor((state) => state.shutters.left === true, NIGHT);
    await play.wait(600);
    await play.screenshot('left-door-shut');
    await play.keyboard.press('KeyQ');
    await play.keyboard.press('KeyA');
    await play.waitFor((state) => !state.shutters.left && !state.lights.left, NIGHT);
    await play.mouse.move([0.5, 0.5]);
  });

  await play.step('cctv', async () => {
    // Camera keys do nothing while the monitor is down.
    await play.keyboard.press('Digit3');
    await play.wait(300);
    if ((await play.state('store.desk')).monitorUp) throw new Error('a camera key raised the monitor');
    await play.keyboard.press('Space');
    await play.waitFor((state) => state.monitorUp === true, DESK);
    await play.screenshot('cctv-entrance-switching');
    await play.keyboard.press('Digit2');
    await play.waitFor((state) => state.cameraIndex === 1 && state.feedSettled === true, DESK);
    await play.screenshot('cctv-counter');
    // The stocked store: the drinks cooler and the snack aisles.
    for (const [index, name] of [[2, 'cctv-cooler'], [3, 'cctv-snacks']]) {
      await play.keyboard.press(`Digit${index + 1}`);
      await play.waitFor((state) => state.cameraIndex === index && state.feedSettled === true, DESK);
      await play.screenshot(name);
    }
    if ((await night()).usage < 2) throw new Error('the CCTV monitor should draw power');
    // Door lights work while watching; shutters need the monitor down.
    await play.keyboard.press('KeyA');
    await play.waitFor((state) => state.lights.left === true, NIGHT);
    await play.keyboard.press('KeyQ');
    await play.wait(300);
    if ((await night()).shutters.left) throw new Error('a shutter moved while the monitor was up');
    await play.keyboard.press('Digit6');
    await play.waitFor((state) => state.cameraIndex === 5 && state.feedSettled === true, DESK);
    await play.screenshot('cctv-corridor-door-lit');
    await play.keyboard.press('KeyA');
    await play.waitFor((state) => state.lights.left === false, NIGHT);
    await play.keyboard.press('Space');
    await play.waitFor((state) => state.monitorUp === false, DESK);
  });

  await play.step('robot A wakes at 1 AM and gives up at a closed shutter', async () => {
    // Watch the left door while A makes its way over; step finely once it is close, because an
    // open door gives only a few seconds before it comes in.
    await play.mouse.move([0.02, 0.5]);
    await play.waitFor((current) => current.yaw < -0.9, DESK);
    let state = await pass(80);
    for (let round = 0; round < 300 && robotA(state).phase !== 'at-door' && state.phase === 'playing'; round += 1)
      state = await pass(robotA(state).index >= 5 ? 0.5 : 3);
    if (robotA(state).phase !== 'at-door') throw new Error(`robot A never reached the door (${robotA(state).phase})`);
    // The door light shows who is there; without it the doorway stays dark.
    await play.keyboard.press('KeyA');
    await play.waitFor((current) => current.lights.left === true, NIGHT);
    await play.screenshot('robot-at-door-lit');
    await play.keyboard.press('KeyA');
    await play.waitFor((current) => current.lights.left === false, NIGHT);
    await play.screenshot('robot-at-door-dark');
    await play.keyboard.press('KeyQ');
    await play.waitFor((current) => current.shutters.left === true, NIGHT);
    state = await pass(9);
    if (robotA(state).attempts < 1) throw new Error('robot A did not give up at the closed shutter');
    await play.keyboard.press('KeyQ');
    await play.waitFor((current) => current.shutters.left === false, NIGHT);
    await play.mouse.move([0.5, 0.5]);
  });

  await play.step('a robot comes in through an open door', async () => {
    let state = await night();
    for (let round = 0; round < 60 && state.phase === 'playing'; round += 1) state = await pass(6);
    if (state.phase !== 'jumpscare' && state.phase !== 'gameover') throw new Error(`no attack, phase ${state.phase}`);
    if (state.phase === 'jumpscare') await play.screenshot('jumpscare');
    await play.waitFor((current) => current.phase === 'gameover', NIGHT);
    await play.wait(300);
    await play.screenshot('gameover');
  });

  await play.step('start again', async () => {
    await play.keyboard.press('Enter');
    const state = await play.waitFor((current) => current.phase === 'playing' && current.clock < 5, NIGHT);
    if (state.power < 99) throw new Error(`power not reset: ${state.power}`);
    await play.wait(500);
    await play.screenshot('restarted');
  });

  // The rest fast-forwards a power cut and a whole night with advance(), so it runs on the
  // development host only; in the release run these steps return at once.
  await play.step('power cut: the lights die and a robot waits in a dark doorway', async () => {
    if (play.release) return;
    // Every device on (shutters need the monitor down): the battery drains in about 200 s.
    for (const key of ['KeyQ', 'KeyE', 'KeyA', 'KeyD', 'Space']) await play.keyboard.press(key);
    await play.waitFor((current) => current.usage === 6, NIGHT);
    let state = await night();
    // Fine steps at the end, so the cut does not happen early inside a long fast-forward.
    for (let round = 0; round < 200 && state.phase === 'playing'; round += 1) state = await pass(state.power > 3 ? 5 : 0.25);
    if (state.phase !== 'power-out') throw new Error(`no power cut, phase ${state.phase}`);
    await play.wait(400);
    await play.screenshot('power-cut-dying');
    await play.wait(2600);
    await play.screenshot('power-cut-dark');
    state = await play.waitFor((current) => current.lurker !== null || current.phase !== 'power-out', NIGHT);
    if (state.phase !== 'power-out') throw new Error(`the robot came in before it was seen: ${state.phase}`);
    // Look toward its door: in the dark only its face screen glows.
    const left = state.robots.find((robot) => robot.id === state.lurker).x < 0;
    await play.mouse.move([left ? 0.02 : 0.98, 0.5]);
    await play.waitFor((desk) => (left ? desk.yaw < -0.9 : desk.yaw > 0.9), DESK);
    await play.wait(400);
    await play.screenshot('power-cut-lurker');
    state = await play.waitFor((current) => current.phase === 'jumpscare' || current.phase === 'gameover', NIGHT);
    if (state.phase === 'jumpscare') {
      await play.wait(300);
      await play.screenshot('power-cut-jumpscare');
    }
    await play.waitFor((current) => current.phase === 'gameover', NIGHT);
    await play.wait(400);
    await play.screenshot('power-cut-gameover');
    await play.mouse.move([0.5, 0.5]);
  }, {
    // Run alone (--from): start a shift from the title screen.
    setup: async (context) => {
      await context.waitFor((current) => current.phase === 'intro', NIGHT);
      await context.keyboard.press('Enter');
      await context.waitFor((current) => current.phase === 'playing', NIGHT);
    },
  });

  await play.step('hold out until 6 AM', async () => {
    if (play.release) return;
    await play.keyboard.press('Enter');
    let state = await play.waitFor((current) => current.phase === 'playing' && current.clock < 5, NIGHT);
    // Bring a shutter down while a robot waits at that door, and up again once it has gone.
    const side = (robot) => (robot.x < 0 ? 'left' : 'right');
    for (let round = 0; round < 400 && state.phase === 'playing'; round += 1) {
      for (const door of ['left', 'right']) {
        const threat = state.robots.some((robot) => robot.phase === 'at-door' && side(robot) === door);
        if (threat !== state.shutters[door]) await play.keyboard.press(door === 'left' ? 'KeyQ' : 'KeyE');
      }
      state = await pass(1.5);
    }
    if (state.phase !== 'cleared') throw new Error(`the shift did not end at 6 AM: ${state.phase} at ${state.clock}s`);
    if (state.stats.retreats < 1) throw new Error('no robot was sent back during the night');
    await play.wait(700);
    await play.screenshot('six-am');
    await play.wait(2200);
    await play.screenshot('six-am-lights-on');
    await play.wait(2600);
    await play.screenshot('shift-report');
  }, {
    // Run alone (--from): the step's Enter starts the shift from the title screen as well.
    setup: (context) => context.waitFor((current) => current.phase === 'intro', NIGHT),
  });
}
