import { Component, computed, inject, signal, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import {
  IonButton,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  ToastController,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  checkmarkCircleOutline,
  download,
  downloadOutline,
  shareSocial,
  shareSocialOutline,
  trendingUpOutline,
} from 'ionicons/icons';
import type { jsPDF } from 'jspdf';

import { CloseJourneyConfirmationComponent } from '../journey-data/close-journey-confirmation.component';
import { formatJourneyDateTime, type JourneyDateTimeFormat } from '../journey-data/journey-data.service';
import { JourneyLifecycleService } from '../journey-data/journey-lifecycle.service';

import {
  CommercialReportService,
  type CommercialReportCategory,
  type ReportKind,
  type CommercialReportSnapshot,
} from './commercial-report.service';
import { ReportPdfService } from './report-pdf.service';

@Component({
  selector: 'app-commercial-report',
  templateUrl: './commercial-report.component.html',
  imports: [
    CloseJourneyConfirmationComponent,
    IonButton,
    IonContent,
    IonFooter,
    IonHeader,
    IonIcon,
    IonModal,
    IonTitle,
    IonToolbar,
  ],
})
export class CommercialReportComponent {
  readonly report = computed(() => this.reportService.createSnapshot('partial'));
  readonly previewSnapshot = signal<CommercialReportSnapshot | null>(null);
  readonly previewPdfReady = signal(false);
  readonly isPreparingPreview = signal(false);
  readonly isBusy = signal(false);
  readonly activeDelivery = signal<'download' | 'share' | null>(null);
  readonly errorMessage = signal('');
  readonly closeJourneyConfirmationOpen = signal(false);
  readonly pendingFinalDelivery = signal<'download' | 'share' | null>(null);

  @ViewChild('reportPreviewModal') private reportPreviewModal?: IonModal;

  private readonly reportService = inject(CommercialReportService);
  private readonly pdfService = inject(ReportPdfService);
  private readonly journeyLifecycle = inject(JourneyLifecycleService);
  private readonly router = inject(Router);
  private readonly toastController = inject(ToastController);
  private previewPdf: jsPDF | null = null;
  private previewGeneration = 0;

  constructor() {
    addIcons({
      alertCircleOutline,
      checkmarkCircleOutline,
      download,
      downloadOutline,
      shareSocial,
      shareSocialOutline,
      trendingUpOutline,
    });
  }

  protected formatNumber(value: number, maximumFractionDigits = 2): string {
    return new Intl.NumberFormat('es-CO', { maximumFractionDigits }).format(value);
  }

  protected formatPercentage(value: number | null): string {
    return value === null ? '—' : `${this.formatNumber(value)}%`;
  }

  protected formatDate(value: string, format: JourneyDateTimeFormat): string {
    return formatJourneyDateTime(new Date(value), format);
  }

  protected progress(value: number | null): number {
    return value === null ? 0 : Math.min(value, 100);
  }

  protected pendingEquivalent(report: CommercialReportSnapshot): number {
    return Math.max(0, report.totalQuota - report.totalEquivalentBottles);
  }

  protected formatGap(value: number): string {
    return `${value > 0 ? '+' : ''}${this.formatNumber(value)} bot. eq.`;
  }

  protected statusIcon(category: CommercialReportCategory): string {
    if (category.percentage === null) {
      return 'alert-circle-outline';
    }
    return category.percentage >= 100 ? 'checkmark-circle-outline' : 'trending-up-outline';
  }

  protected categoryTone(category: CommercialReportCategory): string {
    if (category.percentage === null) {
      return 'unconfigured';
    }
    return category.percentage >= 100 ? 'met' : 'pending';
  }

  protected openFinalPreview(): void {
    this.openPreview('final');
  }

  protected openPartialPreview(): void {
    this.openPreview('partial');
  }

  private openPreview(kind: ReportKind): void {
    if (this.isBusy() || this.previewSnapshot()) {
      return;
    }

    this.isBusy.set(true);
    this.isPreparingPreview.set(true);
    this.previewPdfReady.set(false);
    this.errorMessage.set('');
    this.previewPdf = null;
    try {
      const snapshot = this.reportService.createSnapshot(kind);
      const generation = ++this.previewGeneration;
      this.previewSnapshot.set(snapshot);
      setTimeout(() => void this.preparePreviewPdf(snapshot, generation), 0);
    } catch (error) {
      console.error(`No se pudo crear la vista previa del informe ${kind}.`, error);
      this.isPreparingPreview.set(false);
      this.isBusy.set(false);
      this.errorMessage.set('No se pudo crear la vista previa del informe. Inténtalo nuevamente.');
    }
  }

  private async preparePreviewPdf(snapshot: CommercialReportSnapshot, generation: number): Promise<void> {
    try {
      const pdf = await this.pdfService.createPdf(snapshot);
      if (generation === this.previewGeneration && this.previewSnapshot() === snapshot) {
        this.previewPdf = pdf;
        this.previewPdfReady.set(true);
      }
    } catch (error) {
      console.error(`No se pudo crear la vista previa del informe ${snapshot.kind}.`, error);
      if (generation === this.previewGeneration && this.previewSnapshot() === snapshot) {
        this.errorMessage.set('No se pudo preparar el PDF. Revisa las fotografías adjuntas e inténtalo nuevamente.');
      }
    } finally {
      if (generation === this.previewGeneration) {
        this.isPreparingPreview.set(false);
        this.isBusy.set(false);
      }
    }
  }

  protected closePreview(): void {
    this.previewGeneration += 1;
    this.previewSnapshot.set(null);
    this.previewPdf = null;
    this.previewPdfReady.set(false);
    if (this.isPreparingPreview()) {
      this.isPreparingPreview.set(false);
      this.isBusy.set(false);
    }
  }

  protected async downloadPartialReport(): Promise<void> {
    await this.deliverPartialReport('download');
  }

  protected async sharePartialReport(): Promise<void> {
    await this.deliverPartialReport('share');
  }

  private async deliverPartialReport(delivery: 'download' | 'share'): Promise<void> {
    if (this.isBusy()) {
      return;
    }

    this.activeDelivery.set(delivery);
    this.isBusy.set(true);
    this.errorMessage.set('');
    let reportDelivered = false;
    try {
      const snapshot = this.previewSnapshot();
      const pdf = this.previewPdf;
      if (!snapshot || snapshot.kind !== 'partial' || !pdf) {
        throw new Error('Vuelve a generar la vista previa del informe parcial.');
      }

      if (delivery === 'download') {
        await this.pdfService.downloadPdf(pdf, this.pdfService.filename(snapshot));
        await this.showDownloadSuccessToast();
      } else {
        await this.pdfService.sharePdf(pdf, this.pdfService.filename(snapshot), snapshot.title);
      }
      reportDelivered = true;
      await this.dismissPreviewModal();
      if (!(await this.router.navigateByUrl('/folder/Inicio'))) {
        throw new Error('El informe parcial se generó, pero no se pudo volver a Inicio.');
      }
    } catch (error) {
      console.error(`No se pudo ${delivery === 'download' ? 'descargar' : 'compartir'} el informe parcial.`, error);
      this.errorMessage.set(
        reportDelivered
          ? 'El PDF parcial se entregó, pero no se pudo cerrar la vista previa o volver a Inicio. La jornada sigue activa.'
          : `No se pudo ${delivery === 'download' ? 'descargar' : 'compartir'} el PDF parcial. La jornada sigue activa; inténtalo nuevamente.`,
      );
    } finally {
      this.isBusy.set(false);
      this.activeDelivery.set(null);
    }
  }

  private async dismissPreviewModal(): Promise<void> {
    const modal = this.reportPreviewModal;
    if (!modal) {
      throw new Error('No se pudo cerrar la vista previa del informe.');
    }

    const dismissed = await modal.dismiss();
    if (!dismissed) {
      throw new Error('No se pudo cerrar la vista previa del informe.');
    }
    this.closePreview();
  }

  private async showDownloadSuccessToast(): Promise<void> {
    const message =
      Capacitor.getPlatform() === 'android'
        ? 'PDF descargado en la memoria del dispositivo: Archivos > Documentos > Ventix Mobile.'
        : 'PDF descargado. Revisa la carpeta Descargas del navegador.';
    try {
      const toast = await this.toastController.create({
        message,
        duration: 4000,
        position: 'bottom',
        color: 'success',
      });
      await toast.present();
    } catch (error) {
      console.error('El PDF se descargó, pero no se pudo mostrar el aviso de confirmación.', error);
      this.errorMessage.set('El PDF se descargó, pero no se pudo mostrar el aviso de confirmación.');
    }
  }

  protected downloadFinalReport(): void {
    this.requestFinalReportConfirmation('download');
  }

  protected shareFinalReport(): void {
    this.requestFinalReportConfirmation('share');
  }

  private requestFinalReportConfirmation(delivery: 'download' | 'share'): void {
    if (this.isBusy()) {
      return;
    }

    this.errorMessage.set('');
    this.pendingFinalDelivery.set(delivery);
    this.closeJourneyConfirmationOpen.set(true);
  }

  protected dismissFinalReportConfirmation(): void {
    this.closeJourneyConfirmationOpen.set(false);
    this.pendingFinalDelivery.set(null);
  }

  protected cancelFinalReportConfirmation(): void {
    this.dismissFinalReportConfirmation();
    this.closePreview();
  }

  protected async confirmFinalReport(): Promise<void> {
    const delivery = this.pendingFinalDelivery();
    if (!delivery || this.isBusy()) {
      return;
    }

    this.dismissFinalReportConfirmation();
    this.activeDelivery.set(delivery);
    this.isBusy.set(true);
    let reportDelivered = false;
    try {
      const pdf = this.previewPdf;
      const snapshot = this.previewSnapshot();
      if (!pdf || !snapshot || snapshot.kind !== 'final') {
        this.errorMessage.set('Vuelve a generar la vista previa antes de cerrar la jornada.');
        return;
      }

      if (delivery === 'download') {
        await this.pdfService.downloadPdf(pdf, this.pdfService.filename(snapshot));
        await this.showDownloadSuccessToast();
      } else {
        await this.pdfService.sharePdf(pdf, this.pdfService.filename(snapshot), snapshot.title);
      }
      reportDelivered = true;
      await this.dismissPreviewModal();
      await this.journeyLifecycle.closeJourney();
    } catch (error) {
      console.error('No se pudo completar la entrega del cierre final.', error);
      this.errorMessage.set(
        reportDelivered
          ? 'El PDF se entregó, pero no se pudo completar el cierre de la jornada. Los datos pueden requerir revisión.'
          : `No se pudo ${delivery === 'download' ? 'descargar' : 'compartir'} el PDF; la jornada no se cerró. Inténtalo nuevamente.`,
      );
    } finally {
      this.isBusy.set(false);
      this.activeDelivery.set(null);
    }
  }
}
