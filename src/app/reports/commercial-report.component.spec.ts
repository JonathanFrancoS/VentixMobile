import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AlertController, MenuController, ToastController } from '@ionic/angular';
import { jsPDF } from 'jspdf';
import { afterEach, vi } from 'vitest';

import { JourneyLifecycleService } from '../journey-data/journey-lifecycle.service';

import { CommercialReportComponent } from './commercial-report.component';
import { CommercialReportService, type CommercialReportSnapshot, type ReportKind } from './commercial-report.service';
import { ReportPdfService } from './report-pdf.service';

describe('CommercialReportComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens only the selected report when preview buttons are tapped in quick succession', async () => {
    let finishDownload!: () => void;
    const createSnapshot = vi.fn((kind: ReportKind): CommercialReportSnapshot => ({
      kind,
      title: kind === 'final' ? 'CIERRE FINAL' : 'INFORME PARCIAL',
      generatedAt: '2026-12-05T16:00:00.000Z',
      finishedAt: kind === 'final' ? '2026-12-05T16:00:00.000Z' : null,
      dateTimeFormat: 'military',
      journey: {
        advisorName: '',
        advisorCode: '',
        salesPointName: '',
        salesPointCode: '',
        city: '',
        startedAt: '',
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
      observations: [],
    }));
    const createPdf = vi.fn(async () => new jsPDF());
    const createToast = vi.fn().mockResolvedValue({ present: vi.fn().mockResolvedValue(undefined) });

    await TestBed.configureTestingModule({
      imports: [CommercialReportComponent],
      providers: [
        provideRouter([]),
        { provide: AlertController, useValue: { create: vi.fn() } },
        { provide: MenuController, useValue: { close: vi.fn() } },
        { provide: ToastController, useValue: { create: createToast } },
        { provide: CommercialReportService, useValue: { createSnapshot } },
        {
          provide: ReportPdfService,
          useValue: {
            createPdf,
            downloadPdf: vi.fn(() => new Promise<void>((resolve) => (finishDownload = resolve))),
            filename: vi.fn(() => 'reporte.pdf'),
          },
        },
        { provide: JourneyLifecycleService, useValue: { closeJourney: vi.fn() } },
      ],
    })
      .overrideComponent(CommercialReportComponent, {
        set: {
          template: `
            <button
              id="final"
              type="button"
              [disabled]="isPreparingPreview() && previewSnapshot()?.kind === 'final'"
              (click)="openFinalPreview()"
            >
              Final
            </button>
            <button
              id="partial"
              type="button"
              [disabled]="isPreparingPreview() && previewSnapshot()?.kind === 'partial'"
              (click)="openPartialPreview()"
            >
              Partial
            </button>
            @if (previewSnapshot(); as preview) {
              <p id="preview">{{ preview.title }}</p>
              <button
                id="close"
                type="button"
                (click)="closePreview()"
              >
                Close
              </button>
              <button
                id="download"
                type="button"
                [disabled]="!previewPdfReady() || (isBusy() && activeDelivery() === 'download')"
                (click)="downloadPartialReport()"
              >
                Download
              </button>
              <button
                id="share"
                type="button"
                [disabled]="!previewPdfReady() || (isBusy() && activeDelivery() === 'share')"
                (click)="sharePartialReport()"
              >
                Share
              </button>
            }
          `,
        },
      })
      .compileComponents();

    const fixture = TestBed.createComponent(CommercialReportComponent);
    fixture.detectChanges();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    (fixture.nativeElement.querySelector('#final') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('#partial') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect((fixture.nativeElement.querySelector('#final') as HTMLButtonElement).disabled).toBe(true);
    expect((fixture.nativeElement.querySelector('#partial') as HTMLButtonElement).disabled).toBe(false);
    expect(createSnapshot).toHaveBeenCalledTimes(1);
    expect(createSnapshot).toHaveBeenCalledWith('final');
    expect(fixture.nativeElement.querySelector('#preview')?.textContent).toBe('CIERRE FINAL');
    await vi.waitFor(() => expect(createPdf).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(fixture.componentInstance.previewPdfReady()).toBe(true));

    (fixture.nativeElement.querySelector('#close') as HTMLButtonElement).click();
    (fixture.nativeElement.querySelector('#partial') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(createPdf).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(fixture.componentInstance.previewPdfReady()).toBe(true));

    (fixture.nativeElement.querySelector('#download') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('#download') as HTMLButtonElement).disabled).toBe(true);
    expect((fixture.nativeElement.querySelector('#share') as HTMLButtonElement).disabled).toBe(false);

    finishDownload();
    await vi.waitFor(() => expect(createToast).toHaveBeenCalledTimes(1));
    expect(createToast.mock.calls[0][0].message).toContain('PDF descargado');
  });
});
