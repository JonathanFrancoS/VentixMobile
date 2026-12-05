import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { Preferences } from '@capacitor/preferences';

import { SalesCatalogComponent } from './sales-catalog.component';
import { SalesStateService } from './sales-state.service';

describe('SalesCatalogComponent', () => {
  let fixture: ComponentFixture<SalesCatalogComponent>;

  beforeEach(async () => {
    await Preferences.remove({ key: 'ventix.sales.v1' });
    await TestBed.configureTestingModule({
      imports: [SalesCatalogComponent],
    }).compileComponents();

    await TestBed.inject(SalesStateService).initialize();
    fixture = TestBed.createComponent(SalesCatalogComponent);
    fixture.detectChanges();
  });

  it('shows every family on its own page with the requested presentations', () => {
    const app = fixture.nativeElement as HTMLElement;
    const next = app.querySelectorAll<HTMLElement>('.category-arrow')[1];
    const pages = [
      {
        category: 'Aguardiente',
        family: 'Antioqueño 24° Sin Azúcar (Verde)',
        volumes: ['1750 ml', '1000 ml', '1050 ml', '750 ml', '375 ml', '260 ml'],
      },
      {
        category: 'Aguardiente',
        family: 'Antioqueño Sin Azúcar (Azul)',
        volumes: ['2000 ml', '1000 ml', '1050 ml', '750 ml', '375 ml', '260 ml'],
      },
      {
        category: 'Aguardiente',
        family: 'Antioqueño Tradicional (Rojo)',
        volumes: ['2000 ml', '1000 ml', '1050 ml', '750 ml', '375 ml', '260 ml'],
      },
      {
        category: 'Aguardiente',
        family: 'Antioqueño Real Sin Azúcar (Premium)',
        volumes: ['750 ml'],
      },
      {
        category: 'Ron',
        family: 'Ron Medellín Dorado',
        volumes: ['750 ml', '375 ml'],
      },
      {
        category: 'Ron',
        family: 'Ron Medellín Añejo 3 Años',
        volumes: ['2000 ml', '1000 ml', '1050 ml', '750 ml', '375 ml', '260 ml'],
      },
      {
        category: 'Ron de especialidad',
        family: 'Ron Medellín Especializado',
        volumes: ['750 ml', '375 ml', '750 ml', '375 ml', '750 ml', '750 ml'],
      },
    ];

    for (const [index, page] of pages.entries()) {
      expect(app.querySelector('.slide-heading p')?.textContent?.trim()).toBe(page.category);
      expect(app.querySelector('.slide-heading h1')?.textContent?.trim()).toBe(page.family);
      expect(app.querySelector('.category-page')?.classList.contains('category-page--single-product')).toBe(
        index === 3,
      );
      expect(Array.from(app.querySelectorAll('.product-volume')).map((element) => element.textContent?.trim())).toEqual(
        page.volumes,
      );

      if (index < pages.length - 1) {
        next.click();
        fixture.detectChanges();
      }
    }

    expect(fixture.componentInstance.activeSlideIndex()).toBe(pages.length - 1);
    expect(Array.from(app.querySelectorAll('.product-name')).map((element) => element.textContent?.trim())).toEqual([
      'Ron Medellín 5 años Extra Añejo',
      'Ron Medellín 5 años Extra Añejo',
      'Ron Medellín 8 años Extra Añejo Reserva Especial',
      'Ron Medellín 8 años Extra Añejo Reserva Especial',
      'Ron Medellín 12 años Gran Reserva',
      'Ron Medellín 19 años Gran Solera',
    ]);
    next.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.activeSlideIndex()).toBe(0);
    expect(app.querySelector('.slide-heading h1')?.textContent?.trim()).toBe('Antioqueño 24° Sin Azúcar (Verde)');
  });

  it('wraps between the first and last references using the navigation arrows', () => {
    const app = fixture.nativeElement as HTMLElement;
    const [previous, next] = app.querySelectorAll<HTMLElement>('.category-arrow');

    previous.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.activeSlideIndex()).toBe(fixture.componentInstance.slides.length - 1);
    expect(app.querySelector('.slide-heading h1')?.textContent?.trim()).toBe('Ron Medellín Especializado');

    next.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.activeSlideIndex()).toBe(0);
    expect(app.querySelector('.slide-heading h1')?.textContent?.trim()).toBe('Antioqueño 24° Sin Azúcar (Verde)');
  });

  it('filters reference suggestions and navigates to the selected product family', () => {
    const app = fixture.nativeElement as HTMLElement;
    const search = app.querySelector<HTMLInputElement>('#reference-search-input');

    search?.focus();
    fixture.detectChanges();
    expect(app.querySelectorAll('.reference-suggestion')).toHaveLength(33);
    expect(app.querySelector('.reference-search-icon')?.getAttribute('name')).toBe('search-outline');

    if (!search) {
      throw new Error('Reference search input was not rendered');
    }
    search.value = 'antioqueno tradicional rojo 1050';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    let suggestions = app.querySelectorAll<HTMLElement>('.reference-suggestion');
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0].textContent?.trim()).toBe('Antioqueño Tradicional (Rojo) Tetrapack 1050 ml');

    search.value = '750';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    suggestions = app.querySelectorAll<HTMLElement>('.reference-suggestion');
    expect(suggestions.length).toBeGreaterThan(0);
    expect(Array.from(suggestions).every((suggestion) => suggestion.textContent?.trim().endsWith('750 ml'))).toBe(true);

    search.value = 'antioqueno tradicional rojo 1050';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    app.querySelector<HTMLElement>('.reference-suggestion')?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.activeSlideIndex()).toBe(2);
    expect(app.querySelector('.slide-heading h1')?.textContent?.trim()).toBe('Antioqueño Tradicional (Rojo)');

    app.querySelector<HTMLButtonElement>('.reference-search-clear')?.click();
    fixture.detectChanges();
    expect(search.value).toBe('');
    expect(app.querySelectorAll('.reference-suggestion')).toHaveLength(33);
  });

  it('moves between family pages with a horizontal swipe in either direction', () => {
    const app = fixture.nativeElement as HTMLElement;
    const salesPage = app.querySelector('.sales-page') as HTMLElement;
    const dispatchTouch = (type: 'touchstart' | 'touchend', clientX: number, clientY: number) => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, 'changedTouches', {
        value: { item: () => ({ clientX, clientY }) },
      });
      salesPage.dispatchEvent(event);
    };

    dispatchTouch('touchstart', 240, 100);
    dispatchTouch('touchend', 150, 104);
    fixture.detectChanges();
    expect(app.querySelector('.slide-heading h1')?.textContent?.trim()).toBe('Antioqueño Sin Azúcar (Azul)');

    dispatchTouch('touchstart', 150, 104);
    dispatchTouch('touchend', 240, 100);
    fixture.detectChanges();
    expect(app.querySelector('.slide-heading h1')?.textContent?.trim()).toBe('Antioqueño 24° Sin Azúcar (Verde)');
  });

  it('uses the matching product photo and identifies Tetrapack presentations', () => {
    const products = fixture.componentInstance.slides.flatMap((slide) => slide.products);
    const firstCardImage = (fixture.nativeElement as HTMLElement).querySelector('.product-image img');

    expect(
      products.every((product) => product.image.startsWith('/assets/products/') && product.image.endsWith('.webp')),
    ).toBe(true);
    expect(new Set(products.map((product) => product.image)).size).toBe(products.length);
    expect(firstCardImage?.getAttribute('src')).toBe(
      '/assets/products/Aguardiente Antioqueño/Antioqueño 24° Sin Azúcar (Verde) 1750 ml.webp',
    );
    expect(
      products
        .filter((product) => product.name.endsWith(' Tetrapack'))
        .map((product) => `${product.name} ${product.volume}`),
    ).toEqual([
      'Antioqueño 24° Sin Azúcar (Verde) Tetrapack 1050 ml',
      'Antioqueño 24° Sin Azúcar (Verde) Tetrapack 260 ml',
      'Antioqueño Sin Azúcar (Azul) Tetrapack 1050 ml',
      'Antioqueño Sin Azúcar (Azul) Tetrapack 260 ml',
      'Antioqueño Tradicional (Rojo) Tetrapack 1050 ml',
      'Antioqueño Tradicional (Rojo) Tetrapack 260 ml',
      'Ron Medellín Añejo 3 años Tetrapack 1050 ml',
      'Ron Medellín Añejo 3 años Tetrapack 260 ml',
    ]);
    expect(
      products.find(
        (product) => product.name === 'Antioqueño Tradicional (Rojo) Tetrapack' && product.volume === '1050 ml',
      )?.image,
    ).toBe('/assets/products/Aguardiente Antioqueño/Antioqueño Tradicional (Rojo)Tetrapack 1050 ml.webp');
  });

  it('adds from the image and quantity controls without allowing a negative quantity', () => {
    const app = fixture.nativeElement as HTMLElement;
    const firstCard = app.querySelector('.product-card') as HTMLElement;
    const imageButton = firstCard.querySelector('.product-image') as HTMLButtonElement;
    const [decreaseButton, increaseButton] = Array.from(firstCard.querySelectorAll<HTMLElement>('.quantity-button'));
    const quantity = firstCard.querySelector('.quantity-value');

    expect(quantity?.textContent?.trim()).toBe('0');
    expect(decreaseButton.hasAttribute('disabled')).toBe(true);

    imageButton.click();
    fixture.detectChanges();
    expect(quantity?.textContent?.trim()).toBe('1');

    increaseButton.click();
    fixture.detectChanges();
    expect(quantity?.textContent?.trim()).toBe('2');
    decreaseButton.click();
    fixture.detectChanges();
    expect(quantity?.textContent?.trim()).toBe('1');
    decreaseButton.click();
    fixture.detectChanges();
    expect(quantity?.textContent?.trim()).toBe('0');
    expect(decreaseButton.hasAttribute('disabled')).toBe(true);
  });
});
