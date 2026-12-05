import { Preferences } from '@capacitor/preferences';
import { afterEach, beforeEach } from 'vitest';

import { SalesStateService } from './sales-state.service';

describe('SalesStateService', () => {
  beforeEach(async () => {
    await Preferences.remove({ key: 'ventix.sales.v1' });
  });

  afterEach(async () => {
    await Preferences.remove({ key: 'ventix.sales.v1' });
  });

  it('converts whole physical units into milliliters and 750 ml bottle equivalents by commercial group', async () => {
    const sales = new SalesStateService();
    await sales.adjustQuantity('antioqueno-verde-4', 1);
    await sales.adjustQuantity('antioqueno-verde-4', 1);
    await sales.adjustQuantity('ron-dorado-1', 1);
    await sales.adjustQuantity('ron-dorado-1', 1);
    await sales.adjustQuantity('ron-5-anos-0', 1);

    expect(sales.productTotals()['antioqueno-verde-4']).toEqual({
      physicalUnits: 2,
      milliliters: 750,
      equivalentBottles: 1,
    });
    expect(sales.totals()).toMatchObject({
      aguardiente: 1,
      ronYoung: 1,
      ronSpecialized: 1,
      ron: 2,
      total: 3,
      physicalUnits: 5,
      milliliters: 2250,
    });
  });

  it('keeps physical quantities as nonnegative integers', async () => {
    const sales = new SalesStateService();
    await sales.adjustQuantity('antioqueno-verde-4', -1);
    await sales.adjustQuantity('antioqueno-verde-4', 1);
    await sales.adjustQuantity('antioqueno-verde-4', -1);

    expect(sales.quantities()['antioqueno-verde-4']).toBe(0);
  });

  it('restores sales after an app restart and clears persisted quantities only on reset', async () => {
    const firstSession = new SalesStateService();
    await firstSession.initialize();
    await firstSession.adjustQuantity('antioqueno-verde-4', 1);
    await firstSession.adjustQuantity('antioqueno-verde-4', 1);
    await firstSession.adjustQuantity('ron-dorado-1', 1);

    const stored = await Preferences.get({ key: 'ventix.sales.v1' });
    expect(stored.value).not.toBeNull();

    const restartedSession = new SalesStateService();
    await restartedSession.initialize();
    expect(restartedSession.quantities()).toEqual({
      'antioqueno-verde-4': 2,
      'ron-dorado-1': 1,
    });

    await restartedSession.reset();
    const nextSession = new SalesStateService();
    await nextSession.initialize();
    expect(nextSession.quantities()).toEqual({});
  });
});
