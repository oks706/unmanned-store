/** Audio clip GUIDs, from the .wav.meta.json sidecars in assets/audio. */
export const SOUND_GUIDS = {
  // Store PA voice (assets/audio/voice): the natural greeting, then the robotic and broken versions.
  'welcome-natural': '01a231d8-9aca-7263-b662-5c377558b951',
  'welcome-mech1': '01a231d8-a399-7635-92d5-dca8554d6695',
  'welcome-mech2': '01a231d8-ac57-7a12-9446-58bfb2e5cf64',
  'hello-mech1': '01a231d8-b522-721f-a009-1397573fbd1d',
  'hello-mech2': '01a231d8-bdce-7ff7-ba22-d9597ba5fd74',
  'goodbye-mech1': '01a2320f-32ff-7829-9594-97fb2e8f2348',
  'goodbye-mech2': '01a2320f-49aa-738e-9d88-6e3e52bea318',
  // A robot on its last power, from the dark doorway in a power cut; the 6 AM opening announcement.
  'hello-dying': '01a234dc-d95d-706c-9d18-856ece9c68b3',
  'morning-natural': '01a234e1-93ad-750d-87ef-671e660e6333',
  // The store owner's phone call (telephone-line filtered).
  'owner-call': '01a2320f-1c12-7cdd-bf02-0d9932eb3aea',
  // Effects and loops (assets/audio/sfx).
  button: '01a231fb-c0f6-7d5f-88f4-51e6d044b600',
  'cctv-switch': '01a231fb-d60c-7a58-bf8f-2a318118b260',
  jumpscare: '01a231fb-ea54-7619-a2e8-bb9a9040b7d3',
  'monitor-up': '01a231fb-fe8f-7d7d-ab57-8e553e57a7db',
  'power-down': '01a231fc-121a-70ce-b764-aae214061e1e',
  printer: '01a231fc-263c-7798-a1d7-7822dfe28a9c',
  'robot-motor': '01a231fc-3bb3-777b-b4a4-d0ebd4b82e1a',
  'shutter-close': '01a231fc-4f33-7647-be4e-3f318d8701cc',
  'shutter-open': '01a231fc-6258-7fb3-bddd-ae2954580201',
  'six-am': '01a231fc-7734-7bee-be99-bebfcd66e7f5',
  'store-hum': '01a231fc-8b97-7869-bcdf-beafd9d61d16',
  'phone-ring': '01a2320f-6006-7909-90a9-d3c5480746f6',
  'phone-pickup': '01a2320f-7473-74ae-887b-45077e199bc1',
  'phone-hangup': '01a2320f-89b6-7d62-bacf-acd08b778ea7',
  'door-chime': '01a2320f-9fc5-7132-aa86-ab8cba01e739',
  'shutter-bang': '01a2320f-b60f-72c1-a37f-22287232576d',
} as const;

export type SoundName = keyof typeof SOUND_GUIDS;
export const SOUND_NAMES = Object.keys(SOUND_GUIDS) as SoundName[];
