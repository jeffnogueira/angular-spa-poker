import { Injectable } from "@angular/core";
import { BehaviorSubject } from "rxjs/internal/BehaviorSubject";

@Injectable({
  providedIn: 'root'
})
export class UtilsService {
    
    private showLoading = new BehaviorSubject<boolean>(false);
    
    constructor() { }
    
    getShowLoading(): BehaviorSubject<boolean> {
        return this.showLoading;
    }
    
    setShowLoading(value: boolean): void {
        this.showLoading.next(value);
    }
}