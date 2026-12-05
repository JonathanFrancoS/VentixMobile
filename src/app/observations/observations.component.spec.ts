import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';
import { afterEach, beforeEach, vi } from 'vitest';

import { ObservationsComponent } from './observations.component';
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

describe('ObservationsComponent', () => {
  let fixture: ComponentFixture<ObservationsComponent>;

  beforeEach(async () => {
    await Preferences.remove({ key: 'ventix.observations.v1' });
    photoFiles.clear();
    await TestBed.configureTestingModule({
      imports: [ObservationsComponent],
    }).compileComponents();

    await TestBed.inject(ObservationsService).initialize();
    fixture = TestBed.createComponent(ObservationsComponent);
    fixture.detectChanges();
  });

  afterEach(async () => {
    await Preferences.remove({ key: 'ventix.observations.v1' });
    photoFiles.clear();
  });

  it('creates, edits, and deletes an observation', async () => {
    const app = fixture.nativeElement as HTMLElement;
    const newText = app.querySelector('.new-observation textarea') as HTMLTextAreaElement;
    newText.value = 'Se reportó una novedad en el punto de venta.';
    newText.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    (app.querySelector('.primary-action') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(app.querySelector('.observation-card')).not.toBeNull();
    });
    const card = app.querySelector('.observation-card') as HTMLElement;
    expect(card.querySelector('.observation-text')?.textContent?.trim()).toBe(
      'Se reportó una novedad en el punto de venta.',
    );

    (card.querySelector('.observation-header .edit-action') as HTMLButtonElement).click();
    fixture.detectChanges();
    const editText = card.querySelector('textarea') as HTMLTextAreaElement;
    editText.value = 'Se actualizó el reporte.';
    editText.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    (card.querySelector('.observation-header .edit-action') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(card.querySelector('.observation-text')?.textContent?.trim()).toBe('Se actualizó el reporte.');
    });

    (card.querySelector('.observation-header .delete-action') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(app.querySelector('.observation-card')).toBeNull();
    });
    await vi.waitFor(async () => {
      const saved = await Preferences.get({ key: 'ventix.observations.v1' });
      expect(saved.value).not.toBeNull();
      expect(JSON.parse(saved.value ?? '').observations).toHaveLength(0);
    });
  });

  it('shows photo evidence with edit and delete controls', async () => {
    const service = TestBed.inject(ObservationsService);
    await service.addObservation('Revisión del estante');
    const observation = service.observations()[0];
    await service.addPhoto(observation.id, 'evidencia.png', 'data:image/png;base64,ZmFrZQ==');
    fixture.detectChanges();

    const app = fixture.nativeElement as HTMLElement;
    const photo = app.querySelector('.photo-card') as HTMLElement;
    expect(photo.querySelector('img')?.getAttribute('src')).toBe('data:image/png;base64,ZmFrZQ==');
    expect(photo.querySelector('.edit-action')).not.toBeNull();
    expect(photo.querySelector('.delete-action')).not.toBeNull();
    expect(app.querySelector('[capture="environment"]')).not.toBeNull();

    (photo.querySelector('.delete-action') as HTMLButtonElement).click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(app.querySelector('.photo-card')).toBeNull();
    });
    await vi.waitFor(async () => {
      const saved = await Preferences.get({ key: 'ventix.observations.v1' });
      expect(JSON.parse(saved.value ?? '').observations[0].photos).toHaveLength(0);
    });
  });
});
