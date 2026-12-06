import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { AlertController, MenuController, provideIonicAngular, ToastController } from '@ionic/angular';
import type { jsPDF } from 'jspdf';
import { afterEach, vi } from 'vitest';

import { AppComponent } from './app.component';
import { JourneyDataService } from './journey-data/journey-data.service';
import { ObservationsService } from './observations/observations.service';
import { QuotaStateService } from './quotas/quota-state.service';
import { ReportPdfService } from './reports/report-pdf.service';
import { SalesStateService } from './sales/sales-state.service';

vi.mock('@capacitor/splash-screen', () => ({
  SplashScreen: { hide: vi.fn().mockResolvedValue(undefined) },
}));

@Component({ standalone: true, template: '' })
class HomeRouteStubComponent {}

describe('AppComponent', () => {
  let createAlert: ReturnType<typeof vi.fn>;
  let createToast: ReturnType<typeof vi.fn>;
  let closeMenu: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    await Preferences.remove({ key: 'ventix.sales.v1' });
    await Preferences.remove({ key: 'ventix.observations.v1' });
    vi.mocked(SplashScreen.hide).mockClear();
    const alert = {
      present: vi.fn().mockResolvedValue(undefined),
    };
    createAlert = vi.fn().mockResolvedValue(alert);
    createToast = vi.fn().mockResolvedValue({ present: vi.fn().mockResolvedValue(undefined) });
    closeMenu = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([
          { path: '', component: HomeRouteStubComponent },
          { path: 'folder', children: [{ path: 'Inicio', component: HomeRouteStubComponent }] },
        ]),
        provideIonicAngular({ mode: 'md' }),
        { provide: AlertController, useValue: { create: createAlert } },
        { provide: MenuController, useValue: { close: closeMenu } },
        { provide: ToastController, useValue: { create: createToast } },
      ],
    }).compileComponents();
    vi.spyOn(TestBed.inject(ReportPdfService), 'createPdf').mockResolvedValue({} as jsPDF);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    document.getElementById('startup-splash-fallback')?.remove();
    await Preferences.remove({ key: 'ventix.sales.v1' });
    await Preferences.remove({ key: 'ventix.observations.v1' });
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should show the Ventix Mobile splash while the initial route loads', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const splash = fixture.nativeElement.querySelector('.startup-splash') as HTMLElement | null;
    expect(splash?.querySelector('.splash-symbol')?.getAttribute('src')).toBe('/assets/splash1.png');
    expect(splash?.querySelector('.splash-branding')?.getAttribute('src')).toBe('/assets/splash-branding1.png');
  });

  it('keeps the HTML splash visible while the native splash transitions away', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    const fallback = document.createElement('div');
    fallback.id = 'startup-splash-fallback';
    fallback.className = 'startup-splash';
    fallback.innerHTML = '<img src="/assets/splash1.png" alt=""><img src="/assets/splash-branding1.png" alt="">';
    document.body.append(fallback);
    const hideNativeSplash = vi.spyOn(SplashScreen, 'hide').mockImplementation(async () => {
      expect(document.getElementById('startup-splash-fallback')).toBe(fallback);
    });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    await vi.waitFor(() => expect(hideNativeSplash).toHaveBeenCalled());
    expect(fallback.isConnected).toBe(true);
    expect(fixture.nativeElement.querySelector('.startup-splash')).not.toBeNull();
    await new Promise<void>((resolve) => setTimeout(resolve, 275));
    expect(fallback.isConnected).toBe(false);
  });

  it('keeps the splash visible until initial journey data is ready', async () => {
    let finishJourneyInitialization: (() => void) | undefined;
    const journeyData = TestBed.inject(JourneyDataService);
    vi.spyOn(TestBed.inject(JourneyDataService), 'initialize').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishJourneyInitialization = resolve;
        }),
    );
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/folder/Inicio');
    await new Promise<void>((resolve) => setTimeout(resolve, 1900));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.startup-splash')).not.toBeNull();

    finishJourneyInitialization?.();
    journeyData.initialized.set(true);
    await Promise.resolve();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.startup-splash')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-journey-onboarding')).toBeNull();

    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.startup-splash')).toBeNull();
      },
      { timeout: 2500 },
    );
    expect(fixture.nativeElement.querySelector('app-journey-onboarding')).not.toBeNull();
  });

  it('should show navigation items without labels and place the close-shift button at the bottom', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.nativeElement;
    expect(app.querySelector('#labels-list')).toBeNull();
    expect(app.querySelectorAll('#inbox-list ion-item').length).toEqual(6);
    expect(app.querySelector('.menu-branding img')?.getAttribute('src')).toBe('/assets/splash-branding1.png');
    expect(app.querySelector('.menu-branding span')?.textContent?.trim()).toBe('v1.0.0');
    const closeShiftButton = app.querySelector('ion-menu > ion-footer ion-button');
    expect(closeShiftButton?.textContent).toContain('Cerrar jornada');
    expect(closeShiftButton?.getAttribute('mode')).toBeNull();
  });

  it('should have urls', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const app = fixture.nativeElement;
    expect(app.querySelectorAll('ion-item').length).toEqual(6);
    // Ionic applies the rendered href through its own async write queue, so
    // reading the DOM attribute is flaky (FW-6264). Assert the routerLink
    // binding directly, which resolves synchronously.
    const router = TestBed.inject(Router);
    const links = fixture.debugElement.queryAll(By.directive(RouterLink)).map((el) => el.injector.get(RouterLink));
    expect(links.length).toEqual(6);
    expect(router.serializeUrl(links[0].urlTree!)).toEqual('/folder/Inicio');
    expect(router.serializeUrl(links[1].urlTree!)).toEqual('/folder/Registro%20de%20ventas');
  });

  it('confirms closing the journey and clears sales, quotas, observations, and journey data', async () => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android');
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const journeyData = TestBed.inject(JourneyDataService);
    await journeyData.initialize();
    await journeyData.startJourney({
      advisorName: 'Brian Tracy',
      advisorCode: 'AS-12',
      salesPointName: 'Tienda Central',
      salesPointCode: '',
      city: '',
    });

    const salesState = TestBed.inject(SalesStateService);
    await salesState.initialize();
    await salesState.adjustQuantity('antioqueno-verde-4', 1);
    await salesState.adjustQuantity('antioqueno-verde-4', 1);
    const quotaState = TestBed.inject(QuotaStateService);
    await quotaState.initialize();
    await quotaState.configureTotals(25, 10, 0);
    quotaState.setProductQuota('test-product', 10);
    quotaState.setManualTotal('aguardiente', 25);
    const observations = TestBed.inject(ObservationsService);
    await observations.initialize();
    await observations.addObservation('Novedad de prueba');
    const downloadPdf = vi
      .spyOn(TestBed.inject(ReportPdfService), 'downloadPdf')
      .mockImplementation(async () => undefined);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.menu-footer ion-button') as HTMLElement).click();
    await vi.waitFor(() => expect(document.querySelector('.close-journey-confirm')).not.toBeNull());
    const confirmCloseButton = document.querySelector('.close-journey-confirm') as HTMLElement;
    expect(confirmCloseButton.textContent).toContain('Cerrar jornada');
    confirmCloseButton.click();
    await vi.waitFor(() => expect(closeMenu).toHaveBeenCalledOnce());
    fixture.detectChanges();

    await vi.waitFor(() => expect(createToast).toHaveBeenCalledOnce(), { timeout: 2000 });
    expect(downloadPdf).toHaveBeenCalledOnce();
    expect(downloadPdf.mock.calls[0][1]).toContain('Cierre-Final');
    expect(createToast).toHaveBeenCalledWith({
      message: 'PDF de cierre descargado. La jornada se reinició correctamente.',
      duration: 3500,
      position: 'bottom',
      color: 'success',
    });
    expect(salesState.quantities()).toEqual({});
    expect(quotaState.totals()['aguardiente']).toBe(0);
    expect(observations.observations()).toEqual([]);
    expect(journeyData.hasData()).toBe(false);
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('app-journey-onboarding')).not.toBeNull();
      },
      { timeout: 3000 },
    );
    expect(TestBed.inject(Router).url).toBe('/folder/Inicio');
  });

  it('keeps the active journey intact when close is canceled', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const journeyData = TestBed.inject(JourneyDataService);
    await journeyData.initialize();
    await journeyData.startJourney({
      advisorName: 'Brian Tracy',
      advisorCode: 'AS-12',
      salesPointName: 'Tienda Central',
      salesPointCode: '',
      city: '',
    });
    const salesState = TestBed.inject(SalesStateService);
    await salesState.initialize();
    await salesState.adjustQuantity('antioqueno-verde-4', 1);
    const quotaState = TestBed.inject(QuotaStateService);
    await quotaState.initialize();
    await quotaState.configureTotals(25, 10, 0);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.menu-footer ion-button') as HTMLElement).click();
    await vi.waitFor(() => expect(document.querySelector('.close-journey-dialog')).not.toBeNull());
    const dialog = document.querySelector('.close-journey-dialog') as HTMLElement;
    expect(dialog.querySelector('h2')?.textContent).toBe('¿Cerrar jornada?');
    expect(dialog.textContent).toContain('Antes de cerrar, se descargará el PDF de cierre final.');
    expect(dialog.textContent).toContain('Se eliminarán los siguientes datos:');
    expect(dialog.textContent).toContain('Ventas y cuotas');
    expect(dialog.textContent).toContain('Observaciones');
    expect(dialog.textContent).toContain('Información de la jornada');
    expect(dialog.querySelector('ion-icon[name="cart-outline"]')).not.toBeNull();
    expect(dialog.querySelector('ion-icon[name="chatbubble-outline"]')).not.toBeNull();
    expect(dialog.querySelector('ion-icon[name="server-outline"]')).not.toBeNull();
    (dialog.querySelector('ion-button:not(.close-journey-confirm)') as HTMLElement).click();

    await vi.waitFor(() => expect(document.querySelector('.close-journey-dialog')).toBeNull());
    expect(journeyData.hasData()).toBe(true);
    expect(salesState.quantities()).toEqual({ 'antioqueno-verde-4': 1 });
    expect(closeMenu).not.toHaveBeenCalled();
  });

  it('continues to quota setup after journey data are saved', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const journeyData = TestBed.inject(JourneyDataService);
    const quotaState = TestBed.inject(QuotaStateService);
    await Promise.all([journeyData.initialize(), quotaState.initialize()]);
    await quotaState.reset();
    await journeyData.startJourney({
      advisorName: 'Brian Tracy',
      advisorCode: 'AS-12',
      salesPointName: 'Tienda Central',
      salesPointCode: '',
      city: '',
    });
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/folder/Inicio');

    expect(fixture.nativeElement.querySelector('app-journey-onboarding')).toBeNull();
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('app-quota-onboarding')).not.toBeNull();
      },
      { timeout: 2500 },
    );
  });

  it('shows an automatically dismissed toast after closing on iOS', async () => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios');
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const journeyData = TestBed.inject(JourneyDataService);
    await journeyData.initialize();
    await journeyData.startJourney({
      advisorName: 'Brian Tracy',
      advisorCode: 'AS-12',
      salesPointName: 'Tienda Central',
      salesPointCode: '',
      city: '',
    });
    await TestBed.inject(QuotaStateService).initialize();
    vi.spyOn(TestBed.inject(ReportPdfService), 'downloadPdf').mockResolvedValue(undefined);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.menu-footer ion-button') as HTMLElement).click();
    await vi.waitFor(() => expect(document.querySelector('.close-journey-confirm')).not.toBeNull());
    (document.querySelector('.close-journey-confirm') as HTMLElement).click();
    await vi.waitFor(() => expect(createToast).toHaveBeenCalledOnce(), { timeout: 2000 });

    expect(createToast).toHaveBeenCalledWith({
      message: 'PDF de cierre descargado. La jornada se reinició correctamente.',
      duration: 3500,
      position: 'bottom',
      color: 'success',
    });
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('app-journey-onboarding')).not.toBeNull();
      },
      { timeout: 3000 },
    );
    expect(TestBed.inject(Router).url).toBe('/folder/Inicio');
  });
});
