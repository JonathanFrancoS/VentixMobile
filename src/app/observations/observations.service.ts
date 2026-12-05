import { Injectable, signal } from '@angular/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';

const STORAGE_KEY = 'ventix.observations.v1';
const PHOTO_DIRECTORY = 'observation-evidence';

type StoredObservationPhoto = {
  id: string;
  name: string;
  createdAt: string;
  mimeType: string;
  storagePath: string;
};

type StoredObservationEntry = {
  id: string;
  text: string;
  createdAt: string;
  photos: StoredObservationPhoto[];
};

type ObservationSnapshot = {
  version: 1;
  observations: StoredObservationEntry[];
};

export type ObservationPhoto = StoredObservationPhoto & {
  dataUrl: string;
};

export type ObservationEntry = {
  id: string;
  text: string;
  createdAt: string;
  photos: ObservationPhoto[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStoredObservationPhoto(value: unknown): value is StoredObservationPhoto {
  if (!isRecord(value)) {
    return false;
  }

  const path = value['storagePath'];
  return (
    typeof value['id'] === 'string' &&
    typeof value['name'] === 'string' &&
    typeof value['createdAt'] === 'string' &&
    typeof value['mimeType'] === 'string' &&
    value['mimeType'].startsWith('image/') &&
    typeof path === 'string' &&
    path.startsWith(`${PHOTO_DIRECTORY}/`) &&
    !path.slice(PHOTO_DIRECTORY.length + 1).includes('/')
  );
}

function isStoredObservation(value: unknown): value is StoredObservationEntry {
  return (
    isRecord(value) &&
    typeof value['id'] === 'string' &&
    typeof value['text'] === 'string' &&
    typeof value['createdAt'] === 'string' &&
    Array.isArray(value['photos']) &&
    value['photos'].every(isStoredObservationPhoto)
  );
}

function parsePhotoDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = /^data:(image\/[A-Za-z0-9.+-]+);base64,([A-Za-z0-9+/]*={0,2})$/.exec(dataUrl);
  if (!match) {
    throw new Error('La fotografía no tiene un formato de imagen base64 válido.');
  }

  return { mimeType: match[1], base64: match[2] };
}

@Injectable({ providedIn: 'root' })
export class ObservationsService {
  readonly initialized = signal(false);
  readonly persistenceError = signal<string | null>(null);
  readonly observations = signal<ObservationEntry[]>([]);

  private nextId = 0;
  private initializationPromise: Promise<void> | undefined;
  private pendingWrite: Promise<void> = Promise.resolve();
  private pendingMutation: Promise<void> = Promise.resolve();

  initialize(): Promise<void> {
    if (!this.initializationPromise) {
      this.initializationPromise = this.loadObservations().catch((error: unknown) => {
        this.initializationPromise = undefined;
        this.reportPersistenceError(error);
        throw error;
      });
    }
    return this.initializationPromise;
  }

  addObservation(text: string): Promise<void> {
    return this.queueMutation(async () => {
      const observation: ObservationEntry = {
        id: this.createId(),
        text,
        createdAt: new Date().toISOString(),
        photos: [],
      };
      const next = [observation, ...this.observations()];
      await this.writeSnapshot(this.createSnapshot(next));
      this.observations.set(next);
    });
  }

  updateObservation(id: string, text: string): Promise<void> {
    return this.queueMutation(async () => {
      const next = this.observations().map((observation) =>
        observation.id === id ? { ...observation, text } : observation,
      );
      await this.writeSnapshot(this.createSnapshot(next));
      this.observations.set(next);
    });
  }

  deleteObservation(id: string): Promise<void> {
    return this.queueMutation(async () => {
      const previous = this.observations();
      const removed = previous.find((observation) => observation.id === id);
      if (!removed) {
        return;
      }

      const next = previous.filter((observation) => observation.id !== id);
      await this.writeSnapshot(this.createSnapshot(next));
      this.observations.set(next);
      await this.deletePhotoFiles(removed.photos.map((photo) => photo.storagePath));
    });
  }

  addPhoto(observationId: string, name: string, dataUrl: string): Promise<void> {
    return this.queueMutation(async () => {
      const { mimeType, base64 } = parsePhotoDataUrl(dataUrl);
      const observation = this.observations().find((entry) => entry.id === observationId);
      if (!observation) {
        throw new Error('No se encontró la observación a la que pertenece la fotografía.');
      }

      const id = this.createId();
      const storagePath = `${PHOTO_DIRECTORY}/${id}.bin`;
      await this.writePhotoFile(storagePath, base64);
      const photo: ObservationPhoto = {
        id,
        name,
        createdAt: new Date().toISOString(),
        mimeType,
        storagePath,
        dataUrl,
      };
      const next = this.observations().map((entry) =>
        entry.id === observationId ? { ...entry, photos: [...entry.photos, photo] } : entry,
      );

      try {
        await this.writeSnapshot(this.createSnapshot(next));
      } catch (error) {
        await this.deletePhotoFileAfterFailure(storagePath);
        throw error;
      }
      this.observations.set(next);
    });
  }

  replacePhoto(observationId: string, photoId: string, name: string, dataUrl: string): Promise<void> {
    return this.queueMutation(async () => {
      const { mimeType, base64 } = parsePhotoDataUrl(dataUrl);
      const observation = this.observations().find((entry) => entry.id === observationId);
      const previousPhoto = observation?.photos.find((photo) => photo.id === photoId);
      if (!observation || !previousPhoto) {
        throw new Error('No se encontró la fotografía que deseas reemplazar.');
      }

      const storagePath = `${PHOTO_DIRECTORY}/${this.createId()}.bin`;
      await this.writePhotoFile(storagePath, base64);
      const next = this.observations().map((entry) =>
        entry.id === observationId
          ? {
              ...entry,
              photos: entry.photos.map((photo) =>
                photo.id === photoId ? { ...photo, name, mimeType, storagePath, dataUrl } : photo,
              ),
            }
          : entry,
      );
      try {
        await this.writeSnapshot(this.createSnapshot(next));
      } catch (error) {
        await this.deletePhotoFileAfterFailure(storagePath);
        throw error;
      }
      this.observations.set(next);
      await this.deletePhotoFiles([previousPhoto.storagePath]);
    });
  }

  deletePhoto(observationId: string, photoId: string): Promise<void> {
    return this.queueMutation(async () => {
      const previous = this.observations();
      const observation = previous.find((entry) => entry.id === observationId);
      const removedPhoto = observation?.photos.find((photo) => photo.id === photoId);
      if (!observation || !removedPhoto) {
        return;
      }

      const next = previous.map((entry) =>
        entry.id === observationId ? { ...entry, photos: entry.photos.filter((photo) => photo.id !== photoId) } : entry,
      );
      await this.writeSnapshot(this.createSnapshot(next));
      this.observations.set(next);
      await this.deletePhotoFiles([removedPhoto.storagePath]);
    });
  }

  reset(): Promise<void> {
    return this.queueMutation(async () => {
      const previous = this.observations();
      await this.writeSnapshot({ version: 1, observations: [] });
      this.observations.set([]);
      this.nextId = 0;
      this.persistenceError.set(null);
      await this.deletePhotoFiles(
        previous.flatMap((observation) => observation.photos.map((photo) => photo.storagePath)),
      );
    });
  }

  private async loadObservations(): Promise<void> {
    const { value } = await Preferences.get({ key: STORAGE_KEY });
    if (value === null) {
      this.initialized.set(true);
      return;
    }

    const snapshot = this.parseSnapshot(value);
    const observations = await Promise.all(
      snapshot.observations.map(async (observation) => ({
        ...observation,
        photos: await Promise.all(
          observation.photos.map(async (photo) => {
            const { data } = await Filesystem.readFile({
              path: photo.storagePath,
              directory: Directory.Data,
            });
            if (typeof data !== 'string') {
              throw new Error(`No se pudo leer la fotografía ${photo.name}.`);
            }

            return { ...photo, dataUrl: `data:${photo.mimeType};base64,${data}` };
          }),
        ),
      })),
    );
    this.observations.set(observations);
    this.initialized.set(true);
    this.persistenceError.set(null);
  }

  private parseSnapshot(value: string): ObservationSnapshot {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new Error('Las observaciones guardadas no tienen un formato válido.');
    }

    if (
      !isRecord(parsed) ||
      parsed['version'] !== 1 ||
      !Array.isArray(parsed['observations']) ||
      !parsed['observations'].every(isStoredObservation)
    ) {
      throw new Error('Las observaciones guardadas están incompletas o dañadas.');
    }

    return { version: 1, observations: parsed['observations'] };
  }

  private createSnapshot(observations: ObservationEntry[]): ObservationSnapshot {
    return {
      version: 1,
      observations: observations.map(({ id, text, createdAt, photos }) => ({
        id,
        text,
        createdAt,
        photos: photos.map(({ id: photoId, name, createdAt: photoCreatedAt, mimeType, storagePath }) => ({
          id: photoId,
          name,
          createdAt: photoCreatedAt,
          mimeType,
          storagePath,
        })),
      })),
    };
  }

  private writeSnapshot(snapshot: ObservationSnapshot): Promise<void> {
    const write = this.pendingWrite.then(
      () => Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(snapshot) }),
      () => Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(snapshot) }),
    );
    this.pendingWrite = write;
    return write;
  }

  private async writePhotoFile(path: string, base64: string): Promise<void> {
    await Filesystem.writeFile({ path, data: base64, directory: Directory.Data, recursive: true });
  }

  private async deletePhotoFiles(paths: string[]): Promise<void> {
    await Promise.all(paths.map((path) => Filesystem.deleteFile({ path, directory: Directory.Data })));
  }

  private async deletePhotoFileAfterFailure(path: string): Promise<void> {
    try {
      await Filesystem.deleteFile({ path, directory: Directory.Data });
    } catch (error) {
      console.error('No se pudo eliminar una fotografía temporal de observación.', error);
    }
  }

  private createId(): string {
    let id: string;
    do {
      this.nextId += 1;
      id = `observation-${Date.now()}-${this.nextId}`;
    } while (
      this.observations().some(
        (observation) => observation.id === id || observation.photos.some((photo) => photo.id === id),
      )
    );
    return id;
  }

  private queueMutation<T>(operation: () => Promise<T>): Promise<T> {
    const queued = this.pendingMutation.then(operation, operation);
    this.pendingMutation = queued.then(
      () => undefined,
      () => undefined,
    );
    return queued.then(
      (result) => {
        this.persistenceError.set(null);
        return result;
      },
      (error: unknown) => {
        this.reportPersistenceError(error);
        throw error;
      },
    );
  }

  private reportPersistenceError(error: unknown): void {
    this.persistenceError.set('No se pudieron guardar o recuperar las observaciones y sus fotografías.');
    console.error('No se pudieron guardar los datos persistidos de las observaciones.', error);
  }
}
