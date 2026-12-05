import { Component, input, output } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { IonButton, IonIcon, IonModal } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  cartOutline,
  chatbubbleOutline,
  informationCircleOutline,
  serverOutline,
  warningOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-close-journey-confirmation',
  templateUrl: './close-journey-confirmation.component.html',
  imports: [IonButton, IonIcon, IonModal],
})
export class CloseJourneyConfirmationComponent {
  readonly isOpen = input(false);
  readonly confirmLabel = input.required<string>();
  readonly title = input('¿Cerrar jornada?');
  readonly message = input(
    'Antes de cerrar, se descargará el PDF de cierre final. Después, se eliminarán los datos de la jornada.',
  );
  readonly question = input('');
  readonly showDataDetails = input(true);
  readonly tone = input<'warning' | 'info'>('warning');
  readonly cancelled = output<void>();
  readonly confirmed = output<void>();
  readonly dismissed = output<void>();

  constructor() {
    addIcons({ cartOutline, chatbubbleOutline, informationCircleOutline, serverOutline, warningOutline });
  }

  protected platformNote(): string {
    return Capacitor.getPlatform() === 'android'
      ? 'En Android, la aplicación se cerrará automáticamente al terminar.'
      : 'En iOS y navegadores, volverás a la pantalla de inicio. La aplicación no se cerrará automáticamente.';
  }
}
