import { Component, computed, inject, signal } from '@angular/core';
import { IonButton, IonCard, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { searchOutline } from 'ionicons/icons';

import { salesSlides } from './sales-catalog.data';
import { SalesStateService, type ProductSalesTotals } from './sales-state.service';

type ReferenceSuggestion = {
  id: string;
  label: string;
  slideIndex: number;
};

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function searchTokens(value: string): string[] {
  return normalizeSearch(value)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

@Component({
  selector: 'app-sales-catalog',
  templateUrl: './sales-catalog.component.html',
  styleUrls: ['./sales-catalog.component.scss'],
  imports: [IonButton, IonCard, IonIcon],
})
export class SalesCatalogComponent {
  readonly slides = salesSlides;
  readonly referenceSuggestions: ReferenceSuggestion[] = this.slides.flatMap((slide, slideIndex) =>
    slide.products.map((product) => ({
      id: product.id,
      label: `${product.name} ${product.volume}`,
      slideIndex,
    })),
  );

  readonly activeSlideIndex = signal(0);
  readonly navigationDirection = signal<-1 | 1>(1);
  readonly currentSlide = computed(() => this.slides[this.activeSlideIndex()]);
  readonly searchQuery = signal('');
  readonly suggestionsVisible = signal(false);
  readonly filteredSuggestions = computed(() => {
    if (!this.suggestionsVisible()) {
      return [];
    }

    const queryTerms = searchTokens(this.searchQuery());
    return this.referenceSuggestions.filter((suggestion) => {
      const labelTokens = searchTokens(suggestion.label);
      return queryTerms.every((term) => labelTokens.some((labelToken) => labelToken.startsWith(term)));
    });
  });
  private readonly salesState = inject(SalesStateService);
  readonly totals = this.salesState.totals;

  private touchStart: { x: number; y: number } | null = null;

  constructor() {
    addIcons({ searchOutline });
  }

  protected quantity(productId: string): number {
    return this.salesState.quantities()[productId] ?? 0;
  }

  protected productTotals(productId: string): ProductSalesTotals {
    return this.salesState.productTotals()[productId];
  }

  protected formatNumber(value: number, maximumFractionDigits = 0): string {
    return new Intl.NumberFormat('es-CO', { maximumFractionDigits }).format(value);
  }

  protected adjustQuantity(productId: string, change: -1 | 1): void {
    this.salesState.adjustQuantity(productId, change);
  }

  protected moveSlide(direction: -1 | 1): void {
    const nextIndex = (this.activeSlideIndex() + direction + this.slides.length) % this.slides.length;
    this.navigationDirection.set(direction);
    this.activeSlideIndex.set(nextIndex);
  }

  protected updateSearch(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.searchQuery.set(event.target.value);
      this.suggestionsVisible.set(true);
    }
  }

  protected onSearchFocusOut(event: FocusEvent): void {
    const container = event.currentTarget;
    const nextTarget = event.relatedTarget;
    if (container instanceof HTMLElement && (!(nextTarget instanceof Node) || !container.contains(nextTarget))) {
      this.suggestionsVisible.set(false);
    }
  }

  protected closeSuggestions(): void {
    this.suggestionsVisible.set(false);
  }

  protected clearSearch(input: HTMLInputElement): void {
    this.searchQuery.set('');
    this.suggestionsVisible.set(true);
    input.focus();
  }

  protected selectSuggestion(suggestion: ReferenceSuggestion): void {
    const currentIndex = this.activeSlideIndex();
    if (suggestion.slideIndex !== currentIndex) {
      this.navigationDirection.set(suggestion.slideIndex > currentIndex ? 1 : -1);
    }

    this.activeSlideIndex.set(suggestion.slideIndex);
    this.searchQuery.set(suggestion.label);
    this.suggestionsVisible.set(false);
  }

  protected onCarouselTouchStart(event: TouchEvent): void {
    const touch = event.changedTouches.item(0);
    if (touch) {
      this.touchStart = { x: touch.clientX, y: touch.clientY };
    }
  }

  protected onCarouselTouchEnd(event: TouchEvent): void {
    const touch = event.changedTouches.item(0);
    const start = this.touchStart;
    this.touchStart = null;

    if (!touch || !start) {
      return;
    }

    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY)) {
      return;
    }

    this.moveSlide(deltaX < 0 ? 1 : -1);
  }

  protected onCarouselTouchCancel(): void {
    this.touchStart = null;
  }
}
