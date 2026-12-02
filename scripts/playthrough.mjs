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
}
