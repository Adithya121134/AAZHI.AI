import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MarineMapComponent } from '../marine-map/marine-map.component';
import { IntelligencePanelComponent } from '../intelligence-panel/intelligence-panel.component';
import { I18nService } from '../../core/services/i18n.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

@Component({
  selector: 'app-command-center',
  standalone: true,
  imports: [CommonModule, MarineMapComponent, IntelligencePanelComponent],
  templateUrl: './command-center.component.html',
  styleUrl: './command-center.component.css'
})
export class CommandCenterComponent {
  protected readonly i18n = inject(I18nService);

  readonly sidebarCollapsed = signal<boolean>(false);
  readonly intelligencePanelOpen = signal<boolean>(true);

  toggleIntelligence(): void {
    this.intelligencePanelOpen.update(v => !v);
  }
}
