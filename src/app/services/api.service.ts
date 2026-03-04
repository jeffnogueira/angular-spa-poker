import { Injectable, signal } from "@angular/core";
import { BehaviorSubject, delay, from, Observable, of, switchMap } from "rxjs";
import { CardTypeModel, CardSuit, CardValue, CardColor } from "../models/card-type";
import { BlindEnum, PlayerModel } from "../models/player";
import { HandRankEnum, HandResult, POKER_HANDS } from "../models/hands";
import { StagesEnum } from "../models/stages";

enum BotActionEnum {
  Fold = 'fold',
  Call = 'call',
  Raise = 'raise',
  Check = 'check'
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {

  private idMainPlayer = crypto.randomUUID();
  private cards: Array<CardTypeModel> = [];
  private tableCards: Array<CardTypeModel> = [];
  private players: Array<PlayerModel> = [];
  private playerSmallBlind = signal(Math.floor(Math.random() * this.players.length));
  private currentStage = new BehaviorSubject<StagesEnum>(StagesEnum.PreFlop);
  private currentPot = new BehaviorSubject<number>(0);
  private minimumBet = new BehaviorSubject<number>(50);

  private currentBetValue = new BehaviorSubject<number>(0);
  private playersActed = new Set<string>();

  constructor() { }

  // CODE RELATED TO POKER LOGIC BELOW (INTERN API METHODS)

  protected getPlayersAndCards(numberOfPlayers: number, numberOfcards: number): Observable<{ players: Array<PlayerModel>, tableCards: Array<CardTypeModel> }> {
    let playersArray: Array<PlayerModel> = [];
    this.cards = this.getCards();

    return from(playersArray = this.players.length === 0 ? this.createPlayers(numberOfPlayers) : this.resetPlayers(numberOfPlayers))
      .pipe(
        switchMap(() => this.mandatoryBetBlinds()),
        delay(100),
        switchMap(async () => this.distributeCards(numberOfcards, playersArray))
      );
  }

  protected getMainPlayer(): Observable<PlayerModel> {
    const player = this.players.find(item => item.id === this.idMainPlayer)!;
    return of({...player, cards: player?.cards.map(card => ({ ...card, show: true }))}).pipe(delay(100));
  }
  
  protected postResetGame(): Observable<any> {
    this.playerSmallBlind.set(this.playerSmallBlind() >= this.players.length - 1 ? 0 : this.playerSmallBlind() + 1);
    this.setCurrentStage(StagesEnum.PreFlop);
    this.setCurrentPot(0);
    this.players = [];
    this.tableCards = [];
    this.cards = [];
    return of({}).pipe(delay(100));
  }

  protected postBet(valueBet: number): Observable<{ tableCards: Array<CardTypeModel>, players: Array<PlayerModel>, winners: Array<PlayerModel> }> {
    let tableCardsShowed: Array<CardTypeModel> = [];

    return this.calculateBet(valueBet).pipe(
      switchMap(() => this.botsPlayRound(valueBet)),
      // switchMap(() => this.bettingLoop(valueBet)),
      switchMap(() => {
        if (this.currentStage.value === StagesEnum.PreFlop) {
          this.setCurrentStage(StagesEnum.Flop);
          tableCardsShowed = [...this.tableCards.slice(0, 3).map(card => ({ ...card, show: true })), new CardTypeModel(), new CardTypeModel()];
        } else if (this.currentStage.value === StagesEnum.Flop) {
          this.setCurrentStage(StagesEnum.Turn);
          tableCardsShowed = [...this.tableCards.slice(0, 4).map(card => ({ ...card, show: true })), new CardTypeModel()];
        } else if (this.currentStage.value === StagesEnum.Turn) {
          this.setCurrentStage(StagesEnum.River);
          tableCardsShowed = [...this.tableCards.slice(0, 5).map(card => ({ ...card, show: true }))];
        } else if (this.currentStage.value === StagesEnum.River) {
          this.setCurrentStage(StagesEnum.End);
          return of({tableCards: tableCardsShowed, ...this.checkWinner()}).pipe(delay(100));
        }

        return of({
          tableCards: tableCardsShowed, 
          players: this.players.map(player => ({ ...player, cards: player.cards.map(card => (  { ...card, show: player.id === this.idMainPlayer } )) })), 
          winners: []}).pipe(delay(100));
      })
    );
  }

  private calculateBet(valueBet: number, playerId: string = this.idMainPlayer): Observable<boolean> {
    this.currentPot.next(this.currentPot.value + valueBet);
    this.players.forEach(player => player.id === playerId && !player.folded ? player.money -= valueBet : null);

    return of(true);
  }

  private botsPlayRound(currentBet: number): Observable<boolean> {
    const bettingOrder = this.getBettingOrder();

    bettingOrder.forEach(player => {
      if (player.id === this.idMainPlayer || player.folded) return;

      const action = this.botDecision(player, currentBet);

      switch (action) {
        case BotActionEnum.Fold:
          player.folded = true;
          break;

        case BotActionEnum.Call:
          this.calculateBet(currentBet, player.id).subscribe();
          break;

        case BotActionEnum.Raise:
          // VERIFY IF HAS MONEY TO Raise
          const raiseValue = Math.floor(currentBet * 1.5);
          this.calculateBet(player.money >= raiseValue ? raiseValue : player.money, player.id).subscribe();
          break;

        case BotActionEnum.Check:
        default:
          break;
      }
    });

    return of(true).pipe(delay(300));
  }
  
  private getBettingOrder(): PlayerModel[] {
    const activePlayers = this.players.filter(p => !p.folded);

    const bigBlindIndex = activePlayers.findIndex(p => p.blind === BlindEnum.BigBlind);

    if (bigBlindIndex === -1) 
      return activePlayers;

    return [
      ...activePlayers.slice(bigBlindIndex + 1),
      ...activePlayers.slice(0, bigBlindIndex + 1)
    ];
  }

  private botDecision(bot: PlayerModel, currentBet: number): BotActionEnum {
    const hand = this.verifyHand(bot);
    const rank = hand.rank;

    // 💀 Pouca grana
    if (bot.money < currentBet) {
      return BotActionEnum.Fold;
    }

    // 🎯 Pré-flop simples
    if (this.currentStage.value === StagesEnum.PreFlop) {
      return rank >= HandRankEnum.OnePair
        ? BotActionEnum.Call
        : BotActionEnum.Fold;
    }

    if (this.currentStage.value === StagesEnum.Flop) {
      if (rank >= HandRankEnum.TwoPair) return BotActionEnum.Raise;
      if (rank >= HandRankEnum.OnePair) return BotActionEnum.Call;
      return BotActionEnum.Fold;
    }

    if (this.currentStage.value === StagesEnum.Turn) {
      if (rank >= HandRankEnum.ThreeOfAKind) return BotActionEnum.Raise;
      if (rank >= HandRankEnum.OnePair) return BotActionEnum.Call;
      return BotActionEnum.Fold;
    }

    if (this.currentStage.value === StagesEnum.River) {
      if (rank >= HandRankEnum.Straight) return BotActionEnum.Raise;
      if (rank >= HandRankEnum.TwoPair) return BotActionEnum.Call;
      return BotActionEnum.Fold;
    }

    if (this.currentStage.value === StagesEnum.End) {
      if (rank >= HandRankEnum.Flush) return BotActionEnum.Raise;
      if (rank >= HandRankEnum.TwoPair) return BotActionEnum.Call;
      return BotActionEnum.Fold;
    }

    return BotActionEnum.Check;
  }

  protected bettingLoop(startingBet: number): Observable<boolean> {
    this.setCurrentBetValue(startingBet);
    this.playersActed.clear();

    return new Observable<boolean>(observer => {
      const bettingOrder = this.getBettingOrder();
      let index = 0;

      const nextTurn = () => {
        // 🔁 Todos jogaram e igualaram
        if (this.isBettingRoundComplete()) {
          observer.next(true);
          observer.complete();
          return;
        }

        const player = bettingOrder[index % bettingOrder.length];
        index++;

        if (player.folded) {
          nextTurn();
          return;
        }

        // 🧍 Jogador principal (front decide)
        if (player.id === this.idMainPlayer) {
          // aguarda ação do front
          return;
        }

        // 🤖 Bot decide
        const action = this.botDecision(player, this.currentBetValue.value);

        this.executeBotAction(player, action);

        // Delay só para simulação
        setTimeout(nextTurn, 100);
      };

      nextTurn();
    });
  }

  private executeBotAction(
    player: PlayerModel,
    action: BotActionEnum
  ): void {
    switch (action) {
      case BotActionEnum.Fold:
        player.folded = true;
        this.playersActed.add(player.id);
        break;

      case BotActionEnum.Call:
        this.calculateBet(this.currentBetValue.value, player.id).subscribe();
        this.playersActed.add(player.id);
        break;

      case BotActionEnum.Raise:
        const raiseValue = this.currentBetValue.value + this.minimumBet.value;
        this.setCurrentBetValue(raiseValue);
        this.playersActed.clear(); // 🔥 resetou — novo loop
        this.calculateBet(raiseValue, player.id).subscribe();
        this.playersActed.add(player.id);
        break;

      case BotActionEnum.Check:
        if (this.currentBetValue.value === 0) {
          this.playersActed.add(player.id);
        }
        break;
    }
  }

  private isBettingRoundComplete(): boolean {
    const activePlayers = this.players.filter(p => !p.folded);

    return activePlayers.every(player =>
      this.playersActed.has(player.id)
    );
  }

  

  protected mainPlayerAction(
    action: BotActionEnum,
    value?: number
  ): void {
    const player = this.players.find(p => p.id === this.idMainPlayer);
    if (!player) return;

    switch (action) {
      case BotActionEnum.Fold:
        player.folded = true;
        break;

      case BotActionEnum.Call:
        this.calculateBet(this.currentBetValue.value, player.id).subscribe();
        break;

      case BotActionEnum.Raise:
        this.setCurrentBetValue(value ?? this.currentBetValue.value + this.minimumBet.value);
        this.playersActed.clear(); // 🔥 reset loop
        this.calculateBet(this.currentBetValue.value, player.id).subscribe();
        break;

      case BotActionEnum.Check:
        break;
    }

    this.playersActed.add(player.id);
  }

  protected postFoldPlayer(playerId: string = this.idMainPlayer): Observable<{ tableCards: Array<CardTypeModel>, players: Array<PlayerModel>, winners: Array<PlayerModel> } | { player: PlayerModel }> {
    const player = this.players.find(p => p.id === playerId)!;
    const index = this.players.indexOf(player);
    this.players[index] = { ...player, folded: true, cards: player.cards.map(card => ({ ...card, show: true })) };

    if (playerId === this.idMainPlayer || this.players.filter(p => !p.folded).length === 1) {
      const tableCardsShowed = this.tableCards.slice(0, 5).map(card => ({ ...card, show: true }));
      
      do {
        this.postBet(0);
      } while (this.currentStage.value !== StagesEnum.End);

      return of({tableCards: [ ...tableCardsShowed ], ...this.checkWinner()}).pipe(delay(100));
    }

    return of({player: this.players[index]}).pipe(delay(100));
  }

  protected getCurrentStage(): BehaviorSubject<StagesEnum> {
    return this.currentStage;
  }

  private setCurrentStage(value: StagesEnum): void {
    this.currentStage.next(value);
  }

  protected getCurrentPot(): BehaviorSubject<number> {
    return this.currentPot;
  }

  private setCurrentPot(value: number): void {
    this.currentPot.next(value);
  }

  protected getCurrentBetValue(): BehaviorSubject<number> {
    return this.currentBetValue;
  }

  private setCurrentBetValue(value: number): void {
    this.currentBetValue.next(value);
  }

  private getCards(): Array<CardTypeModel> {
    return ([
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Two, name: '2 of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Three, name: '3 of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Four, name: '4 of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Five, name: '5 of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Six, name: '6 of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Seven, name: '7 of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Eight, name: '8 of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Nine, name: '9 of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Ten, name: '10 of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Jack, name: 'Jack of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Queen, name: 'Queen of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.King, name: 'King of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Hearts, value: CardValue.Ace, name: 'Ace of Hearts', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Two, name: '2 of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Three, name: '3 of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Four, name:'4 of Diamonds', color: CardColor.Red , show: false},
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Five, name: '5 of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Six, name: '6 of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Seven, name: '7 of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Eight, name: '8 of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Nine, name: '9 of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Ten, name: '10 of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Jack, name: 'Jack of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Queen, name: 'Queen of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.King, name: 'King of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Diamonds, value: CardValue.Ace, name: 'Ace of Diamonds', color: CardColor.Red, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Two, name: '2 of Clubs', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Three, name: '3 of Clubs', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Four, name: '4 of Clubs', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Five, name:'5 of Clubs', color: CardColor.Black, show: false},
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Six , name:'6 of Clubs', color: CardColor.Black, show: false},
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Seven, name: '7 of Clubs', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Eight, name: '8 of Clubs', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Nine, name: '9 of Clubs', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Ten, name: '10 of Clubs', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Jack, name: 'Jack of Clubs', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Queen, name: 'Queen of Clubs', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.King, name: 'King of Clubs', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Clubs, value: CardValue.Ace , name:'Ace of Clubs', color: CardColor.Black, show: false},
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Two , name:'2 of Spades', color: CardColor.Black, show: false},
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Three , name:'3 of Spades', color: CardColor.Black, show: false},
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Four, name: '4 of Spades', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Five, name: '5 of Spades', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Six, name: '6 of Spades', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Seven, name:'7 of Spades', color: CardColor.Black, show: false},
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Eight ,name: '8 of Spades' ,color: CardColor.Black, show: false},
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Nine, name: '9 of Spades', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Ten, name: '10 of Spades', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Jack, name: 'Jack of Spades', color: CardColor.Black, show: false },
      { id: crypto.randomUUID(), suit: CardSuit.Spades, value: CardValue.Queen , name:'Queen of Spades', color: CardColor.Black, show: false},
      { id: crypto.randomUUID(), suit: CardSuit.Spades , value: CardValue.King , name:'King of Spades', color: CardColor.Black, show: false},
      { id: crypto.randomUUID(), suit: CardSuit.Spades , value: CardValue.Ace , name:'Ace of Spades', color: CardColor.Black, show: false},
    ].sort(() => Math.random() - Math.random()));
  }

  private createPlayers(numberOfPlayers: number): Array<PlayerModel> {
    const playersArray: Array<PlayerModel> = [];

    for (let i = 0; i < numberOfPlayers; i++) {
      playersArray.push({ 
        id: i === 0 ? this.idMainPlayer : crypto.randomUUID(), name: `Player ${i + 1}`, 
        folded: false, 
        blind: i === this.playerSmallBlind() ? BlindEnum.SmallBlind : (i === (this.playerSmallBlind() + 1) % numberOfPlayers ? BlindEnum.BigBlind : BlindEnum.None),
        cards: [ new CardTypeModel(), new CardTypeModel() ],
        hand: { rank: HandRankEnum.None, tiebreakers: [] },
        money: 1000
      });
    }

    return playersArray;
  }

  private resetPlayers(numberOfPlayers: number): Array<PlayerModel> {
    return this.players.map((item, index) => ({ 
      id: item.id, name: item.name, 
      folded: false, 
      blind: index === this.playerSmallBlind() ? BlindEnum.SmallBlind : (index === (this.playerSmallBlind() + 1) % numberOfPlayers ? BlindEnum.BigBlind : BlindEnum.None),
      cards: [ new CardTypeModel(), new CardTypeModel() ],
      hand: { rank: HandRankEnum.None, tiebreakers: [] },
      money: item.money
    }));
  }
  
  private mandatoryBetBlinds(): Observable<boolean> {
    const smallBlind = this.players.find(p => p.blind === BlindEnum.SmallBlind);
    const bigBlind = this.players.find(p => p.blind === BlindEnum.BigBlind);

    if (smallBlind) this.calculateBet(this.minimumBet.value, smallBlind.id).subscribe();
    if (bigBlind) this.calculateBet(this.minimumBet.value, bigBlind.id).subscribe();

    return of(true);
  }

  private distributeCards(numberOfcards: number, playersArray: Array<PlayerModel>): { players: Array<PlayerModel>, tableCards: Array<CardTypeModel> } {
    const newArrayPlayers = [...playersArray];

    for (let i = 0; i < numberOfcards; i++) {
      for (const item of newArrayPlayers) {
        item.cards[i] = this.cards.shift()!;
      }
    }

    this.players = newArrayPlayers;
    this.tableCards = [this.cards.shift(), this.cards.shift(), this.cards.shift(), this.cards.shift(), this.cards.shift()].filter(card => card) as Array<CardTypeModel>;

    return ({ 
      players: [...newArrayPlayers.map(player => ({ ...player, cards: player.cards.map(card => ( player.id === this.idMainPlayer ? { ...card, show: true } : new CardTypeModel() ))}))], 
      tableCards: [ new CardTypeModel(), new CardTypeModel(), new CardTypeModel(), new CardTypeModel(), new CardTypeModel() ]
    });
  }

  private checkWinner(): { players: Array<PlayerModel>, winners: Array<PlayerModel> } {
    const activePlayers = this.players.filter(player => !player.folded);
    activePlayers.forEach(player => player.hand = this.verifyHand(player));
    activePlayers.sort((a, b) => this.comparePlayers(a, b));

    return {players: this.players.map(player => ({ ...player, cards: player.cards.map(card => ({ ...card, show: true })) })), winners: this.verifyDraw(activePlayers)};
  }

  private verifyHand(player: PlayerModel): HandResult {
    const allCards = [...player.cards, ...this.tableCards];

    const values = allCards.map(c => this.transformCardValue(c.value!));

    const valuesCount: Record<number, number> = {};
    const suitsMap: Record<string, number[]> = {};

    values.forEach(v => valuesCount[v] = (valuesCount[v] || 0) + 1);

    allCards.forEach(c => {
      const v = this.transformCardValue(c.value!);
      if (!suitsMap[c.suit!])
        suitsMap[c.suit!] = [];
      suitsMap[c.suit!].push(v);
    });

    const uniqueValuesDesc = [...new Set(values)].sort((a, b) => b - a);

    // ---------- STRAIGHT ----------
    const getStraightHigh = (vals: number[]): number | null => {
      const unique = [...new Set(vals)].sort((a, b) => b - a);

      // A baixo (A-2-3-4-5)
      if (unique.includes(14) &&
          unique.includes(5) &&
          unique.includes(4) &&
          unique.includes(3) &&
          unique.includes(2)) {
        return 5;
      }

      for (let i = 0; i <= unique.length - 5; i++) {
        if (
          unique[i] - 1 === unique[i + 1] &&
          unique[i] - 2 === unique[i + 2] &&
          unique[i] - 3 === unique[i + 3] &&
          unique[i] - 4 === unique[i + 4]
        ) {
          return unique[i];
        }
      }

      return null;
    };

    const straightHigh = getStraightHigh(values);

    // ---------- FLUSH ----------
    let flushValues: number[] | null = null;
    Object.values(suitsMap).forEach(vals => {
      if (vals.length >= 5) {
        flushValues = vals.sort((a, b) => b - a).slice(0, 5);
      }
    });

    // ---------- STRAIGHT FLUSH ----------
    if (flushValues) {
      const sfHigh = getStraightHigh(flushValues);
      if (sfHigh) {
        return {
          rank: sfHigh === 14 ? HandRankEnum.RoyalStraightFlush : HandRankEnum.StraightFlush,
          tiebreakers: [sfHigh]
        };
      }
    }

    // ---------- FOUR OF A KIND ----------
    const fours = Object.keys(valuesCount).filter(v => valuesCount[+v] === 4).map(Number);
    if (fours.length) {
      const kicker = uniqueValuesDesc.find(v => v !== fours[0])!;
      return {
        rank: HandRankEnum.FourOfAKind,
        tiebreakers: [fours[0], kicker]
      };
    }

    // ---------- FULL HOUSE ----------
    const threes = Object.keys(valuesCount).filter(v => valuesCount[+v] === 3).map(Number).sort((a, b) => b - a);
    const pairs = Object.keys(valuesCount).filter(v => valuesCount[+v] === 2).map(Number).sort((a, b) => b - a);

    if (threes.length && (pairs.length || threes.length > 1)) {
      return {
        rank: HandRankEnum.FullHouse,
        tiebreakers: [threes[0], pairs[0] ?? threes[1]]
      };
    }

    // ---------- FLUSH ----------
    if (flushValues) {
      return {
        rank: HandRankEnum.Flush,
        tiebreakers: flushValues
      };
    }

    // ---------- STRAIGHT ----------
    if (straightHigh) {
      return {
        rank: HandRankEnum.Straight,
        tiebreakers: [straightHigh]
      };
    }

    // ---------- THREE OF A KIND ----------
    if (threes.length) {
      const kickers = uniqueValuesDesc.filter(v => v !== threes[0]).slice(0, 2);
      return {
        rank: HandRankEnum.ThreeOfAKind,
        tiebreakers: [threes[0], ...kickers]
      };
    }

    // ---------- TWO PAIR ----------
    if (pairs.length >= 2) {
      const kicker = uniqueValuesDesc.find(v => v !== pairs[0] && v !== pairs[1])!;
      return {
        rank: HandRankEnum.TwoPair,
        tiebreakers: [pairs[0], pairs[1], kicker]
      };
    }

    // ---------- ONE PAIR ----------
    if (pairs.length === 1) {
      const kickers = uniqueValuesDesc.filter(v => v !== pairs[0]).slice(0, 3);
      return {
        rank: HandRankEnum.OnePair,
        tiebreakers: [pairs[0], ...kickers]
      };
    }

    // ---------- HIGH CARD ----------
    return {
      rank: HandRankEnum.HighCard,
      tiebreakers: uniqueValuesDesc.slice(0, 5)
    };
  }

  private transformCardValue(value: string): number {
    switch (value) {
      case CardValue.Two: return 2;
      case CardValue.Three: return 3;
      case CardValue.Four: return 4;
      case CardValue.Five: return 5;
      case CardValue.Six: return 6;
      case CardValue.Seven: return 7;
      case CardValue.Eight: return 8;
      case CardValue.Nine: return 9;
      case CardValue.Ten: return 10;
      case CardValue.Jack: return 11;
      case CardValue.Queen: return 12;
      case CardValue.King: return 13;
      case CardValue.Ace: return 14;
      default: return 0;
    }
  }

  private comparePlayers(a: PlayerModel, b: PlayerModel): number {
    if (a.hand.rank !== b.hand.rank) {
      return POKER_HANDS.findIndex(hand => hand.key === a.hand.rank) - POKER_HANDS.findIndex(hand => hand.key === b.hand.rank);
    }

    for (let i = 0; i < a.hand.tiebreakers.length; i++) {
      if (a.hand.tiebreakers[i] !== b.hand.tiebreakers[i]) {
        return b.hand.tiebreakers[i] - a.hand.tiebreakers[i];
      }
    }

    return 0;
  }
  
  private verifyDraw(activePlayers: Array<PlayerModel>): Array<PlayerModel> {
    const bestHand = activePlayers[0].hand;
    const winners = activePlayers.filter(player => player.hand === bestHand);
    console.log('Players Active:', activePlayers);

    return winners;
  }

}