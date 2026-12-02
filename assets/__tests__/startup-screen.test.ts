import { describe, expect, it } from 'vitest';
import { AUDIO_LISTENER_SHIM, STARTUP_UI } from '../ui/startup-screen.ts';

type PoseFields = Record<'positionX' | 'positionZ' | 'forwardX' | 'upY', { value: number }>;

/** A Firefox-style AudioListener: setPosition() and setOrientation() only. */
class OldListener {
  readonly calls: string[] = [];
  setPosition(...values: number[]): void {
    this.calls.push(`position ${values.join(' ')}`);
  }
  setOrientation(...values: number[]): void {
    this.calls.push(`orientation ${values.join(' ')}`);
  }
}

const runShim = (listenerClass: unknown) => new Function('AudioListener', AUDIO_LISTENER_SHIM)(listenerClass);

describe('startup screen', () => {
  it('gives a Firefox-style AudioListener pose fields that write through to the old methods', () => {
    class Listener extends OldListener {}
    runShim(Listener);
    const listener = new Listener() as Listener & PoseFields;
    listener.positionX.value = 1;
    listener.positionZ.value = 3;
    listener.forwardX.value = 1;
    // Already the default (0, 1, 0) and unchanged: nothing more to send.
    listener.upY.value = 1;
    listener.positionX.value = 1;
    expect(listener.positionX.value).toBe(1);
    expect(listener.calls).toEqual(['position 1 0 0', 'position 1 0 3', 'orientation 1 0 -1 0 1 0']);
    // Each listener keeps its own pose.
    expect((new Listener() as Listener & PoseFields).positionX.value).toBe(0);
  });

  it('leaves an AudioListener that has the real fields alone', () => {
    class Listener {
      get positionX() {
        return { value: 0 };
      }
    }
    runShim(Listener);
    expect(Object.getOwnPropertyDescriptor(Listener.prototype, 'forwardX')).toBeUndefined();
  });

  it('runs the shim first in the loading screen script', () => {
    const loading = STARTUP_UI.loading;
    expect(typeof loading === 'object' && loading.script?.startsWith(AUDIO_LISTENER_SHIM)).toBe(true);
  });
});
