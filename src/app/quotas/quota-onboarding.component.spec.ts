import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';
import { afterEach, vi } from 'vitest';

import { QuotaOnboardingComponent } from './quota-onboarding.component';
import { quotaSections } from './quota-sections';
import { QuotaStateService } from './quota-state.service';

describe('QuotaOnboardingComponent', () => {
  let fixture: ComponentFixture<QuotaOnboardingComponent>;
  let quotaState: QuotaStateService;

  beforeEach(async () => {
    await Preferences.remove({ key: 'ventix.quotas.v1' });
    await TestBed.configureTestingModule({
      imports: [QuotaOnboardingComponent],
    }).compileComponents();

    quotaState = TestBed.inject(QuotaStateService);
    fixture = TestBed.createComponent(QuotaOnboardingComponent);
    fixture.detectChanges();
  });

  afterEach(async () => {
    await Preferences.remove({ key: 'ventix.quotas.v1' });
  });

  it('saves independent general quotas for aguardiente, young rum, and specialized rum', async () => {
    const app = fixture.nativeElement as HTMLElement;
    (app.querySelector('.quota-mode-card') as HTMLButtonElement).click();
    fixture.detectChanges();

    const aguardientes = app.querySelector('#quota-total-aguardientes') as HTMLInputElement;
    const ronesJovenes = app.querySelector('#quota-total-ron-joven') as HTMLInputElement;
    const ronesEspecializados = app.querySelector('#quota-total-ron-especializado') as HTMLInputElement;
    aguardientes.value = '40';
    aguardientes.dispatchEvent(new Event('input', { bubbles: true }));
    ronesJovenes.value = '15';
    ronesJovenes.dispatchEvent(new Event('input', { bubbles: true }));
    ronesEspecializados.value = '5';
    ronesEspecializados.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    (app.querySelector('.quota-setup-submit') as HTMLElement).click();

    await vi.waitFor(() => expect(quotaState.configured()).toBe(true));
    expect(quotaState.totals()['aguardiente']).toBe(40);
    expect(quotaState.totals()['ron-young']).toBe(15);
    expect(quotaState.totals()['ron-specialized']).toBe(5);
    expect(quotaState.totals()['ron-combined']).toBe(20);
    expect(quotaState.totals()['total']).toBe(60);
    const stored = await Preferences.get({ key: 'ventix.quotas.v1' });
    expect(stored.value).toContain('"configured":true');
  });

  it('requires all three general quotas to be at least one', async () => {
    const app = fixture.nativeElement as HTMLElement;
    (app.querySelector('.quota-mode-card') as HTMLButtonElement).click();
    fixture.detectChanges();

    const aguardientes = app.querySelector('#quota-total-aguardientes') as HTMLInputElement;
    const ronesJovenes = app.querySelector('#quota-total-ron-joven') as HTMLInputElement;
    const ronesEspecializados = app.querySelector('#quota-total-ron-especializado') as HTMLInputElement;
    expect(aguardientes.labels?.[0]?.textContent?.trim()).toBe('Aguardiente Antioqueño');
    expect([aguardientes.min, ronesJovenes.min, ronesEspecializados.min]).toEqual(['1', '1', '1']);

    aguardientes.value = '1';
    aguardientes.dispatchEvent(new Event('input', { bubbles: true }));
    ronesJovenes.value = '1';
    ronesJovenes.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    (app.querySelector('.quota-setup-submit') as HTMLElement).click();
    fixture.detectChanges();

    expect(quotaState.configured()).toBe(false);
    expect(app.querySelector('.quota-setup-error')?.textContent?.trim()).toBe(
      'Ingresa un número entero mayor o igual que 1 en los tres campos.',
    );

    ronesEspecializados.value = '0';
    ronesEspecializados.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    (app.querySelector('.quota-setup-submit') as HTMLElement).click();
    fixture.detectChanges();

    expect(quotaState.configured()).toBe(false);
    expect(app.querySelector('.quota-setup-error')?.textContent?.trim()).toBe(
      'Ingresa un número entero mayor o igual que 1 en los tres campos.',
    );

    ronesEspecializados.value = '1';
    ronesEspecializados.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    (app.querySelector('.quota-setup-submit') as HTMLElement).click();

    await vi.waitFor(() => expect(quotaState.configured()).toBe(true));
    expect(quotaState.totals()['aguardiente']).toBe(1);
    expect(quotaState.totals()['ron-young']).toBe(1);
    expect(quotaState.totals()['ron-specialized']).toBe(1);
  });

  it('restores the configured quota mode after restarting the app', async () => {
    await Preferences.set({
      key: 'ventix.quotas.v1',
      value: JSON.stringify({
        version: 1,
        productQuotas: {},
        manualTotals: { aguardiente: 40, 'ron-combined': 20 },
        configured: true,
      }),
    });

    await quotaState.initialize();

    expect(quotaState.configured()).toBe(true);
    expect(quotaState.totals()['aguardiente']).toBe(40);
    expect(quotaState.totals()['ron-combined']).toBe(20);
  });

  it('returns to quota choices with an accessible arrow button', () => {
    const app = fixture.nativeElement as HTMLElement;
    (app.querySelector('.quota-mode-card') as HTMLButtonElement).click();
    fixture.detectChanges();

    const backButton = app.querySelector('.quota-back') as HTMLButtonElement;
    expect(backButton.getAttribute('aria-label')).toBe('Volver a las opciones');
    expect(backButton.querySelector('ion-icon')?.getAttribute('name')).toBe('arrow-back-outline');
    expect(backButton.parentElement?.classList.contains('quota-title-row')).toBe(true);
    expect(backButton.parentElement?.firstElementChild).toBe(backButton);
    expect(backButton.parentElement?.querySelector('h1')?.textContent).toContain('Define tus cuotas');

    backButton.click();
    fixture.detectChanges();
    expect(app.querySelectorAll('.quota-mode-card').length).toBe(2);
  });

  it('saves quotas by product reference across aguardiente and ron sections', async () => {
    const app = fixture.nativeElement as HTMLElement;
    (app.querySelectorAll('.quota-mode-card')[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    const aguardiente = quotaSections[0].families[0].products[0];
    const ron = quotaSections[1].families[0].products[0];
    const inputs = Array.from(app.querySelectorAll('input'));
    const aguardienteInput = inputs.find((input) => input.id === `setup-${aguardiente.id}`)!;
    const ronInput = inputs.find((input) => input.id === `setup-${ron.id}`)!;
    aguardienteInput.value = '9';
    aguardienteInput.dispatchEvent(new Event('input', { bubbles: true }));
    ronInput.value = '3';
    ronInput.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    (app.querySelector('.quota-setup-submit') as HTMLElement).click();

    await vi.waitFor(() => expect(quotaState.configured()).toBe(true));
    expect(quotaState.productQuotas()[aguardiente.id]).toBe(9);
    expect(quotaState.productQuotas()[ron.id]).toBe(3);
    expect(quotaState.totals()['aguardiente']).toBe(9);
    expect(quotaState.totals()['ron-young']).toBe(3);
    expect(quotaState.totals()['ron-combined']).toBe(3);
  });

  it('requires a positive quota in at least one product reference', async () => {
    const app = fixture.nativeElement as HTMLElement;
    (app.querySelectorAll('.quota-mode-card')[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    (app.querySelector('.quota-setup-submit') as HTMLElement).click();
    fixture.detectChanges();

    expect(quotaState.configured()).toBe(false);
    expect(app.querySelector('.quota-setup-error')?.textContent?.trim()).toBe(
      'Ingresa una cuota mayor que cero en al menos una referencia.',
    );
    expect((await Preferences.get({ key: 'ventix.quotas.v1' })).value).toBeNull();

    const onlyQuota = quotaSections[1].families[0].products[0];
    const onlyInput = app.querySelector(`#setup-${onlyQuota.id}`) as HTMLInputElement;
    onlyInput.value = '0';
    onlyInput.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    (app.querySelector('.quota-setup-submit') as HTMLElement).click();
    fixture.detectChanges();

    expect(quotaState.configured()).toBe(false);
    expect(app.querySelector('.quota-setup-error')?.textContent?.trim()).toBe(
      'Ingresa una cuota mayor que cero en al menos una referencia.',
    );

    onlyInput.value = '7';
    onlyInput.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    (app.querySelector('.quota-setup-submit') as HTMLElement).click();

    await vi.waitFor(() => expect(quotaState.configured()).toBe(true));
    expect(quotaState.productQuotas()[onlyQuota.id]).toBe(7);
    expect(quotaState.totals()['aguardiente']).toBe(0);
    expect(quotaState.totals()['ron-young']).toBe(7);
  });
});
