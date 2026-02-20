import { Component, model } from '@angular/core';
import { NgStyle } from '@angular/common';
import { CardTypeModel } from '../../models/card-type';

@Component({
  selector: 'app-card-component',
  imports: [NgStyle],
  template: `
    @if (card()?.show) {
      <div class="w-20 h-30 bg-white rounded-xl border border-gray-300 shadow-lg flex flex-col justify-between p-1 select-none">
      
        <span [ngStyle]="{'color': card()?.color}" class="text-lg font-bold">
          {{ card()?.value }}
        </span>

        <div class="flex items-center justify-center">
          <div [ngStyle]="{'border-color': card()?.color}" class="p-2 rounded-xl border-2 flex items-center justify-center">
            <span class="text-3xl font-bold" [ngStyle]="{'color': card()?.color}" [innerHTML]="card()?.suit"></span>
          </div>
        </div>

        <span [ngStyle]="{'color': card()?.color}" class="text-lg font-bold self-end rotate-180">
          {{ card()?.value }}
        </span>

      </div>
    } @else {
      <div class="w-20 h-30 rounded-xl border border-gray-300 shadow-lg bg-gradient-to-br from-red-700 to-red-900 flex items-center justify-center select-none">
        <div class="w-[85%] h-[85%] rounded-lg border-2 border-white"></div>
      </div>
    }
  `,
  styles: ``,
})
export class CardComponent {
  card = model<CardTypeModel>();

  toggleCard(): void {
    this.card.update(card => card ? ({ ...card, show: !card.show }) : card);
  }
}