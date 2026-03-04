import { ChangeDetectorRef, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, take, takeUntil } from 'rxjs';
import { CardComponent } from './components/card-component';
import { LoadingComponent } from './components/loading-component';
import { CardTypeModel } from './models/card-type';
import { BlindEnum, PlayerModel } from './models/player';
import { StagesEnum } from './models/stages';
import { HandRankEnum } from './models/hands';
import { CommonModule } from '@angular/common';
import { PokerService } from './services/poker.service';
import { UtilsService } from './services/utils.service';

@Component({
  selector: 'app-root',
  imports: [
    CommonModule,
    CardComponent,
    LoadingComponent,
    FormsModule
],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('AngularSpaPoker');

  protected numberOfcards = signal(2);
  protected numberOfPlayers = signal(6);

  protected blindEnum = BlindEnum;
  protected stagesEnum = StagesEnum;

  protected mainPlayer: PlayerModel = { id: '', name: '', folded: false, cards: [], hand: { rank: HandRankEnum.None, tiebreakers: [] }, blind: this.blindEnum.None, money: 0 };

  protected players: Array<PlayerModel> = [];
  protected tableCards: Array<CardTypeModel> = [];

  protected currentStage: StagesEnum = StagesEnum.PreFlop;
  protected currentPot = signal(0);
  protected currentBetValue = signal(0);

  protected valueBet = 0;
  
  private _destroy$ = new Subject<boolean>();

  constructor(
    private readonly _pokerService: PokerService,
    private readonly _utilsService: UtilsService,
    private readonly _changeDetectorRef: ChangeDetectorRef
  ) {
    // Subscribing to stage and pot updates, change to socketet in the future
    this._pokerService.getCurrentStage().pipe(takeUntil(this._destroy$)).subscribe(stage => this.currentStage = stage);
    this._pokerService.getCurrentPot().pipe(takeUntil(this._destroy$)).subscribe(pot => this.currentPot.set(pot));
    this._pokerService.getCurrentBetValue().pipe(takeUntil(this._destroy$)).subscribe(betValue => this.currentBetValue.set(betValue));
  }

  ngOnInit(): void {
    this.initGame();
  }

  initGame(): void {
    this._utilsService.setShowLoading(true);
    this._pokerService.getPlayersAndCards(this.numberOfPlayers(), this.numberOfcards()).pipe(take(1)).subscribe(({ players, tableCards }) => {
      this.tableCards = tableCards;
      this._pokerService.getMainPlayer().pipe(take(1)).subscribe(res => {
        this.mainPlayer = res;
        this.players = players.filter(player => player.id !== this.mainPlayer.id);

        this._utilsService.setShowLoading(false);

        this._changeDetectorRef.detectChanges();
      });
    });
  }

  resetGame(): void {
    this._pokerService.postResetGame().pipe(take(1)).subscribe(() => {
      this.currentStage = StagesEnum.PreFlop;
      this.players = [];
      this.tableCards = [];
      this.valueBet = 0;
      this.currentPot.set(0);
      this.currentBetValue.set(0);
      this.initGame();
    });
  }

  bet(): void {
    if (this.valueBet < 0 || this.valueBet > this.mainPlayer.money) {
      alert('Bet value must be greater than 0 and less than or equal to your available money');
      return;
    }
    this._utilsService.setShowLoading(true);
    this._pokerService.postBet(this.valueBet).pipe(take(1)).subscribe((res) => {
      if ('tableCards' in res && res.tableCards.length > 0) {
        this.tableCards = res.tableCards;
      }
      if ('players' in res && res.players.length > 0) {
        this.mainPlayer = res.players.find(player => player.id === this.mainPlayer.id)!;
        this.players = res.players.filter(player => player.id !== this.mainPlayer.id);
      }
      if ('winners' in res && res.winners.length > 0) {
        alert('Winners: ' + res.winners.map(w => w.name).join(', '));
      }
      this.valueBet = 0;
      this._utilsService.setShowLoading(false);
      this._changeDetectorRef.detectChanges();
    });
  }

  fold(idPlayer: string): void {
    const playerFolded = this.players.find(p => p.id === idPlayer)?.folded || (this.mainPlayer.id === idPlayer ? this.mainPlayer.folded : false);

    if (playerFolded) {
      return;
    }

    this._utilsService.setShowLoading(true);
    this._pokerService.postFoldPlayer(/*idPlayer*/).pipe(take(1)).subscribe((res) => {
      if ('tableCards' in res && res.tableCards.length > 0) {
        this.tableCards = res.tableCards;
      }
      if ('players' in res && res.players.length > 0) {
        this.players = res.players.filter(player => player.id !== this.mainPlayer.id);
      }
      if ('winners' in res && res.winners.length > 0) {
        alert('Winners: ' + res.winners.map(w => w.name).join(', '));
      }
      if ('player' in res) {
        this.players = this.players.map(player => player.id === res.player.id && player.id === idPlayer ? res.player : player);
      }
      if (idPlayer === this.mainPlayer.id) {
        this.mainPlayer.folded = true;
        this.mainPlayer.cards = this.mainPlayer.cards.map(card => ({ ...card, show: true }));
      }
        this._utilsService.setShowLoading(false);
      this._changeDetectorRef.detectChanges();
    });
  }

  ngOnDestroy(): void {
    this._destroy$.next(true);
    this._destroy$.complete();
  }

}
