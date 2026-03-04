import { Component } from '@angular/core';
import { UtilsService } from '../../services/utils.service';

@Component({
  selector: 'app-loading-component',
  imports: [],
  template: `
    @if (showLoading) {
        <div class="fixed flex items-center justify-center align-center top-0 z-[4] h-full w-full bg-[#00000080] dark">
            <svg width="24" height="24" class="animate-spin" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path fill="#fff" d="M10.14,1.16a11,11,0,0,0-9,8.92A1.59,1.59,0,0,0,2.46,12,1.52,1.52,0,0,0,4.11,10.7a8,8,0,0,1,6.66-6.61A1.42,1.42,0,0,0,12,2.69h0A1.57,1.57,0,0,0,10.14,1.16Z" />
            </svg>
        </div>
    }
  `
})
export class LoadingComponent {
    protected showLoading = false;

    constructor (
        private readonly _utilsService: UtilsService
    ) {
        this._utilsService.getShowLoading().subscribe((value: boolean) =>  this.showLoading = value);
    }
}