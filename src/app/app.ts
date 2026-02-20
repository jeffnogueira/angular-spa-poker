import { ChangeDetectorRef, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, take, takeUntil } from 'rxjs';
import { CardComponent } from './components/card-component';
import { CardTypeModel } from './models/card-type';
import { BlindEnum, PlayerModel } from './models/player';
import { StagesEnum } from './models/stages';
import { HandRankEnum } from './models/hands';
import { CommonModule } from '@angular/common';
import { PokerService } from './services/poker.service';

@Component({
  selector: 'app-root',
  imports: [
    CommonModule,
    CardComponent,
    FormsModule
],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('CASINÃO DE POKER');

  numberOfcards = signal(2);
  numberOfPlayers = signal(6);

  blindEnum = BlindEnum;
  stagesEnum = StagesEnum;

  mainPlayer: PlayerModel = { id: '', name: '', folded: false, cards: [], hand: { rank: HandRankEnum.None, tiebreakers: [] }, blind: this.blindEnum.None, money: 0 };

  players: Array<PlayerModel> = [];
  tableCards: Array<CardTypeModel> = [];

  currentStage: StagesEnum = StagesEnum.PreFlop;
  currentPot = signal(0);

  valueBet = null;
  
  private _destroy$ = new Subject<boolean>();

  constructor(
    private readonly _pokerService: PokerService,
    private readonly _changeDetectorRef: ChangeDetectorRef
  ) {
    // Subscribing to stage and pot updates, change to socketet in the future
    this._pokerService.getCurrentStage().pipe(takeUntil(this._destroy$)).subscribe(stage => this.currentStage = stage);
    this._pokerService.getCurrentPot().pipe(takeUntil(this._destroy$)).subscribe(pot => this.currentPot.set(pot));
  }

  ngOnInit(): void {
    this.initGame();
  }

  initGame(): void {
    this._pokerService.getPlayersAndCards(this.numberOfPlayers(), this.numberOfcards()).pipe(take(1)).subscribe(({ players, tableCards }) => {
      this.tableCards = tableCards;
      this._pokerService.getMainPlayer().pipe(take(1)).subscribe(res => {
        this.mainPlayer = res;
        this.players = players.filter(player => player.id !== this.mainPlayer.id);

        this._changeDetectorRef.detectChanges();
      });
    });
  }

  resetGame(): void {
    this._pokerService.postResetGame().pipe(take(1)).subscribe(() => {
      this.currentStage = StagesEnum.PreFlop;
      this.players = [];
      this.tableCards = [];
      this.valueBet = null;
      this.currentPot.set(0);
      this.initGame();
    });
  }

  bet(): void {
    this._pokerService.postBet(this.valueBet || 0).pipe(take(1)).subscribe((res) => {
      if ('tableCards' in res) {
        this.tableCards = res.tableCards;
      }
      if ('players' in res) {
        this.players = res.players.filter(player => player.id !== this.mainPlayer.id);
      }
      if ('winners' in res) {
        alert('Winners: ' + res.winners.map(w => w.name).join(', '));
      }
      this.valueBet = null;
      this._changeDetectorRef.detectChanges();
    });
  }

  fold(idPlayer: string): void {
    const playerFolded = this.players.find(p => p.id === idPlayer)?.folded || (this.mainPlayer.id === idPlayer ? this.mainPlayer.folded : false);

    if (playerFolded) {
      return;
    }

    this._pokerService.postFoldPlayer(idPlayer).pipe(take(1)).subscribe((res) => {
      if ('tableCards' in res) {
        this.tableCards = res.tableCards;
      }
      if ('players' in res) {
        this.players = res.players.filter(player => player.id !== this.mainPlayer.id);
      }
      if ('winners' in res) {
        alert('Winners: ' + res.winners.map(w => w.name).join(', '));
      }
      if ('player' in res) {
        this.players = this.players.map(player => player.id === res.player.id && player.id === idPlayer ? res.player : player);
      }
      if (idPlayer === this.mainPlayer.id) {
        this.mainPlayer.folded = true;
        this.mainPlayer.cards = this.mainPlayer.cards.map(card => ({ ...card, show: true }));
      }
      this._changeDetectorRef.detectChanges();
    });
  }

  ngOnDestroy(): void {
    this._destroy$.next(true);
    this._destroy$.complete();
  }

}
