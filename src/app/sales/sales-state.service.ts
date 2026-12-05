import { computed, Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

import { salesFamilies } from './sales-catalog.data';

const aguardienteFamilies = salesFamilies.filter((family) => family.category === 'Aguardiente');
const ronYoungFamilies = salesFamilies.filter((family) => family.category === 'Ron');
const ronSpecializedFamilies = salesFamilies.filter((family) => family.category === 'Ron especializado');
const STORAGE_KEY = 'ventix.sales.v1';

type SalesSnapshot = {
  version: 1;
  quantities: Record<string, number>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isQuantityRecord(value: unknown): value is Record<string, number> {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (quantity) => typeof quantity === 'number' && Number.isSafeInteger(quantity) && quantity >= 0,
    )
  );
}

export type ProductSalesTotals = {
  physicalUnits: number;
  milliliters: number;
  equivalentBottles: number;
};

@Injectable({ providedIn: 'root' })
export class SalesStateService {
  readonly initialized = signal(false);
  readonly persistenceError = signal<string | null>(null);
  readonly quantities = signal<Record<string, number>>({});
  readonly productTotals = computed<Record<string, ProductSalesTotals>>(() => {
    const quantities = this.quantities();
    return Object.fromEntries(
      salesFamilies.flatMap((family) =>
        family.products.map((product) => {
          const physicalUnits = quantities[product.id] ?? 0;
          const milliliters = physicalUnits * product.volumeMl;
          return [
            product.id,
            {
              physicalUnits,
              milliliters,
              equivalentBottles: milliliters / 750,
            },
          ];
        }),
      ),
    );
  });
  readonly totals = computed(() => {
    const productTotals = this.productTotals();
    const sumFamilies = (families: typeof salesFamilies): number =>
      families.reduce(
        (sum, family) =>
          sum +
          family.products.reduce(
            (familyTotal, product) => familyTotal + productTotals[product.id].equivalentBottles,
            0,
          ),
        0,
      );
    const sumPhysicalUnits = (): number =>
      Object.values(productTotals).reduce((sum, product) => sum + product.physicalUnits, 0);
    const sumMilliliters = (): number =>
      Object.values(productTotals).reduce((sum, product) => sum + product.milliliters, 0);
    const aguardiente = sumFamilies(aguardienteFamilies);
    const ronYoung = sumFamilies(ronYoungFamilies);
    const ronSpecialized = sumFamilies(ronSpecializedFamilies);
    const total = aguardiente + ronYoung + ronSpecialized;

    return {
      aguardiente,
      ronYoung,
      ronSpecialized,
      ron: ronYoung + ronSpecialized,
      total,
      physicalUnits: sumPhysicalUnits(),
      milliliters: sumMilliliters(),
    };
  });

  private initializationPromise: Promise<void> | undefined;
  private pendingWrite: Promise<void> = Promise.resolve();

  initialize(): Promise<void> {
    if (!this.initializationPromise) {
      this.initializationPromise = this.loadSales().catch((error: unknown) => {
        this.initializationPromise = undefined;
        throw error;
      });
    }
    return this.initializationPromise;
  }

  adjustQuantity(productId: string, change: -1 | 1): Promise<void> {
    this.quantities.update((quantities) => ({
      ...quantities,
      [productId]: Math.max(0, (quantities[productId] ?? 0) + change),
    }));
    return this.persistCurrentState();
  }

  async reset(): Promise<void> {
    const snapshot: SalesSnapshot = { version: 1, quantities: {} };
    try {
      await this.writeSnapshot(snapshot);
      this.quantities.set({});
      this.persistenceError.set(null);
    } catch (error) {
      this.reportPersistenceError(error);
      throw error;
    }
  }

  private async loadSales(): Promise<void> {
    const { value } = await Preferences.get({ key: STORAGE_KEY });
    if (value === null) {
      this.initialized.set(true);
      return;
    }

    const snapshot = this.parseSnapshot(value);
    const validProductIds = new Set(salesFamilies.flatMap((family) => family.products.map((product) => product.id)));
    this.quantities.set(
      Object.fromEntries(
        Object.entries(snapshot.quantities).filter(([productId]) => validProductIds.has(productId)),
      ),
    );
    this.initialized.set(true);
  }

  private parseSnapshot(value: string): SalesSnapshot {
    let parsed: unknown;
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new Error('Las ventas guardadas no tienen un formato válido.');
    }

    if (!isRecord(parsed) || parsed['version'] !== 1 || !isQuantityRecord(parsed['quantities'])) {
      throw new Error('Las ventas guardadas están incompletas o dañadas.');
    }

    return { version: 1, quantities: parsed['quantities'] };
  }

  private persistCurrentState(): Promise<void> {
    const snapshot: SalesSnapshot = {
      version: 1,
      quantities: { ...this.quantities() },
    };
    return this.writeSnapshot(snapshot).then(
      () => this.persistenceError.set(null),
      (error: unknown) => this.reportPersistenceError(error),
    );
  }

  private writeSnapshot(snapshot: SalesSnapshot): Promise<void> {
    const serializedSnapshot = JSON.stringify(snapshot);
    const write = this.pendingWrite.then(
      () => Preferences.set({ key: STORAGE_KEY, value: serializedSnapshot }),
      () => Preferences.set({ key: STORAGE_KEY, value: serializedSnapshot }),
    );
    this.pendingWrite = write;
    return write;
  }

  private reportPersistenceError(error: unknown): void {
    this.persistenceError.set('No se pudieron guardar las ventas. Inténtalo nuevamente.');
    console.error('No se pudieron guardar las ventas de la jornada.', error);
  }
}
