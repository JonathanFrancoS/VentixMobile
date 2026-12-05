import { afterEach, beforeEach, vi } from 'vitest';

import { formatJourneyDateTime } from '../journey-data/journey-data.service';

import type { CommercialReportSnapshot } from './commercial-report.service';
import { ReportPdfService } from './report-pdf.service';

const logoBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==';
const logoDataUrl = `data:image/png;base64,${logoBase64}`;

describe('ReportPdfService', () => {
  beforeEach(() => {
    const binary = atob(logoBase64);
    const logoBytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const logoBuffer = new ArrayBuffer(logoBytes.byteLength);
    new Uint8Array(logoBuffer).set(logoBytes);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => logoBuffer,
      }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('creates a PDF document for an executive report snapshot', async () => {
    const drawImage = vi.fn();
    class TestImage {
      readonly naturalWidth = 300;
      readonly naturalHeight = 200;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', TestImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(logoDataUrl);

    const report: CommercialReportSnapshot = {
      kind: 'partial',
      title: 'INFORME PARCIAL',
      generatedAt: '2026-11-21T17:00:00.000Z',
      finishedAt: null,
      dateTimeFormat: 'military',
      journey: {
        advisorName: 'Brian Tracy',
        advisorCode: 'AS-12',
        salesPointName: 'Tienda Central',
        salesPointCode: 'PV-8',
        city: 'Medellín',
        startedAt: '21/11/2026 - 12:00 Hrs',
      },
      totalQuota: 2,
      totalPhysicalUnits: 3,
      totalMilliliters: 1125,
      totalEquivalentBottles: 1.5,
      totalPercentage: 75,
      gapEquivalentBottles: -0.5,
      missingMilliliters: 375,
      legacyCombinedRonQuota: null,
      categories: [
        {
          id: 'aguardiente',
          name: 'Aguardiente Antioqueño',
          quota: 2,
          physicalUnits: 3,
          milliliters: 1125,
          equivalentBottles: 1.5,
          percentage: 75,
        },
      ],
      references: [
        {
          family: 'Antioqueño Tradicional (Rojo)',
          reference: 'Antioqueño Tradicional (Rojo)',
          presentation: '375 ml',
          physicalUnits: 3,
          milliliters: 1125,
          equivalentBottles: 1.5,
        },
      ],
      observations: [
        {
          id: 'observation-1',
          text: 'Surtido final del turno',
          createdAt: '2026-11-21T17:00:00.000Z',
          photos: [
            {
              id: 'photo-1',
              name: 'evidencia.jpg',
              dataUrl: 'data:image/jpeg;base64,AA==',
            },
          ],
        },
      ],
    };

    const pdf = await new ReportPdfService().createPdf(report);
    const output = new TextDecoder().decode(pdf.output('arraybuffer'));

    expect(output.startsWith('%PDF-')).toBe(true);
    expect(pdf.getNumberOfPages()).toBeGreaterThan(0);
    expect(output).toContain('TOTALES');
    expect(output).toContain('evidencia.jpg');
    expect(output).toContain('Surtido final del turno');
    expect(output).toContain(formatJourneyDateTime(new Date(report.generatedAt), report.dateTimeFormat));
    expect(drawImage).toHaveBeenCalledOnce();
    expect(output).not.toContain('Finalizaci');
  });

  it('includes the journey finish time in the final PDF only', async () => {
    const report: CommercialReportSnapshot = {
      kind: 'final',
      title: 'CIERRE FINAL',
      generatedAt: '2026-11-21T17:00:00.000Z',
      finishedAt: '2026-11-21T17:00:00.000Z',
      dateTimeFormat: 'long',
      journey: {
        advisorName: 'Brian Tracy',
        advisorCode: 'AS-12',
        salesPointName: 'Tienda Central',
        salesPointCode: 'PV-8',
        city: 'Medellín',
        startedAt: '21/11/2026 - 12:00 Hrs',
      },
      totalQuota: 2,
      totalPhysicalUnits: 3,
      totalMilliliters: 1125,
      totalEquivalentBottles: 1.5,
      totalPercentage: 75,
      gapEquivalentBottles: -0.5,
      missingMilliliters: 375,
      legacyCombinedRonQuota: null,
      categories: [],
      references: [],
      observations: [],
    };

    const pdf = await new ReportPdfService().createPdf(report);
    const output = new TextDecoder().decode(pdf.output('arraybuffer'));

    expect(output).toContain('Finalizaci');
    expect(output).toContain(formatJourneyDateTime(new Date(report.generatedAt), report.dateTimeFormat));
    expect(output).toContain('No se registraron observaciones para esta jornada.');
  });

  it('creates enough pages to preserve long observations with and without photos', async () => {
    const text = `${'Información importante de la observación. '.repeat(240)}FIN_OBSERVACION`;
    const report: CommercialReportSnapshot = {
      kind: 'partial',
      title: 'INFORME PARCIAL',
      generatedAt: '2026-11-21T17:00:00.000Z',
      finishedAt: null,
      dateTimeFormat: 'military',
      journey: {
        advisorName: 'Brian Tracy',
        advisorCode: 'AS-12',
        salesPointName: 'Tienda Central',
        salesPointCode: 'PV-8',
        city: 'Medellín',
        startedAt: '21/11/2026 - 12:00 Hrs',
      },
      totalQuota: 0,
      totalPhysicalUnits: 0,
      totalMilliliters: 0,
      totalEquivalentBottles: 0,
      totalPercentage: null,
      gapEquivalentBottles: 0,
      missingMilliliters: 0,
      legacyCombinedRonQuota: null,
      categories: [],
      references: [],
      observations: [
        {
          id: 'observation-long',
          text,
          createdAt: '2026-11-21T17:00:00.000Z',
          photos: [{ id: 'photo-long', name: 'evidencia.png', dataUrl: logoDataUrl }],
        },
      ],
    };
    const service = new ReportPdfService();

    const withPhoto = await service.createPdf(report);
    const withPhotoOutput = new TextDecoder().decode(withPhoto.output('arraybuffer'));
    expect(withPhoto.getNumberOfPages()).toBeGreaterThan(2);
    expect(withPhotoOutput).toContain('FIN_OBSERVACION');
    expect(withPhotoOutput.split('Observaciones y evidencias').length).toBeGreaterThan(2);

    const withoutPhoto = await service.createPdf({
      ...report,
      observations: [{ ...report.observations[0], photos: [] }],
    });
    const withoutPhotoOutput = new TextDecoder().decode(withoutPhoto.output('arraybuffer'));
    expect(withoutPhoto.getNumberOfPages()).toBeGreaterThan(2);
    expect(withoutPhotoOutput).toContain('FIN_OBSERVACION');
  });
});
