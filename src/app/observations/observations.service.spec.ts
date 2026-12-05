import { Preferences } from '@capacitor/preferences';
import { afterEach, beforeEach, vi } from 'vitest';

import { ObservationsService } from './observations.service';

const photoFiles = vi.hoisted(() => new Map<string, string>());

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Data: 'DATA' },
  Filesystem: {
    writeFile: vi.fn(async ({ path, data }: { path: string; data: string }) => {
      photoFiles.set(path, data);
      return { uri: path };
    }),
    readFile: vi.fn(async ({ path }: { path: string }) => {
      const data = photoFiles.get(path);
      if (data === undefined) {
        throw new Error('File does not exist.');
      }
      return { data };
    }),
    deleteFile: vi.fn(async ({ path }: { path: string }) => {
      photoFiles.delete(path);
    }),
  },
}));

describe('ObservationsService persistence', () => {
  beforeEach(async () => {
    await Preferences.remove({ key: 'ventix.observations.v1' });
    photoFiles.clear();
  });

  afterEach(async () => {
    await Preferences.remove({ key: 'ventix.observations.v1' });
    photoFiles.clear();
  });

  it('restores observation text and photo evidence after an app restart until the journey is closed', async () => {
    const firstSession = new ObservationsService();
    await firstSession.initialize();
    await firstSession.addObservation('Se encontró un producto agotado.');
    const firstObservation = firstSession.observations()[0];
    await firstSession.addPhoto(firstObservation.id, 'estante.png', 'data:image/png;base64,ZmFrZQ==');
    await firstSession.updateObservation(firstObservation.id, 'Se encontró un producto agotado en el estante.');

    const restartedSession = new ObservationsService();
    await restartedSession.initialize();

    expect(restartedSession.observations()).toMatchObject([
      {
        id: firstObservation.id,
        text: 'Se encontró un producto agotado en el estante.',
        photos: [{ name: 'estante.png', dataUrl: 'data:image/png;base64,ZmFrZQ==' }],
      },
    ]);

    await restartedSession.reset();
    const nextSession = new ObservationsService();
    await nextSession.initialize();

    expect(nextSession.observations()).toEqual([]);
    expect(photoFiles.size).toBe(0);
  });
});
