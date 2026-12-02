// Run: pnpm exec forgeax project play scripts/cctv-tour.mjs --session --json
// Look-dev tour: start the shift, then screenshot the office view, both doors and every CCTV feed
// as the player sees them (lens effects, HUD). No game time is skipped.

const DESK = { read: 'store.desk', timeoutMs: 20000 };
const NIGHT = { read: 'store.night', timeoutMs: 20000 };

/** @param {import('@forgeax/engine/devkit').PlayContext} play */
export default async function cctvTour(play) {
  await play.step('start the shift', async () => {
    await play.waitFor((state) => state.phase === 'intro', NIGHT);
    await play.keyboard.press('Enter');
    await play.waitFor((state) => state.phase === 'playing', NIGHT);
    await play.mouse.move([0.5, 0.5]);
    await play.wait(800);
    await play.screenshot('office');
  });

  await play.step('doors', async () => {
    await play.mouse.move([0.02, 0.5]);
    await play.waitFor((state) => state.yaw < -0.9, DESK);
    await play.screenshot('office-left');
    await play.mouse.move([0.98, 0.5]);
    await play.waitFor((state) => state.yaw > 0.9, DESK);
    await play.screenshot('office-right');
    await play.mouse.move([0.5, 0.5]);
    await play.waitFor((state) => Math.abs(state.yaw) < 0.05, DESK);
  });

  await play.step('cctv feeds', async () => {
    await play.keyboard.press('Space');
    await play.waitFor((state) => state.monitorUp === true, DESK);
    for (let index = 0; index < 6; index += 1) {
      await play.keyboard.press(`Digit${index + 1}`);
      await play.waitFor((state) => state.cameraIndex === index && state.feedSettled === true, DESK);
      await play.wait(300);
      await play.screenshot(`cctv-${index + 1}`);
    }
    await play.keyboard.press('Space');
    await play.waitFor((state) => state.monitorUp === false, DESK);
  });
}
