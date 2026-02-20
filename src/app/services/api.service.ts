import { Injectable, signal } from "@angular/core";
import { BehaviorSubject, delay, Observable, of } from "rxjs";
import { CardTypeModel, CardSuit, CardValue, CardColor } from "../models/card-type";
import { BlindEnum, PlayerModel } from "../models/player";
import { HandRankEnum, HandResult, POKER_HANDS } from "../models/hands";
import { StagesEnum } from "../models/stages";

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

  constructor() { }

  // CODE RELATED TO POKER LOGIC BELOW (INTERN API METHODS)

  protected getPlayersAndCards(numberOfPlayers: number, numberOfcards: number): Observable<{ players: Array<PlayerModel>, tableCards: Array<CardTypeModel> }> {
    let playersArray: Array<PlayerModel> = [];
    this.cards = this.getCards();
  
    if (this.players.length === 0) {
      playersArray = this.createPlayers(numberOfPlayers);
    } else {
      playersArray = this.players.map((item, index) => ({ 
        id: item.id, name: item.name, 
        folded: false, 
        blind: index === this.playerSmallBlind() ? BlindEnum.SmallBlind : (index === (this.playerSmallBlind() + 1) % numberOfPlayers ? BlindEnum.BigBlind : BlindEnum.None),
        cards: [ new CardTypeModel(), new CardTypeModel() ],
        hand: { rank: HandRankEnum.None, tiebreakers: [] },
        money: item.money
      }));
    }

    return of(this.distributeCards(numberOfcards, playersArray)).pipe(delay(100));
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

  protected postBet(valueBet: number): Observable<{ tableCards: Array<CardTypeModel> } | { players: Array<PlayerModel>, winners: Array<PlayerModel> }> {
    let tableCardsShowed: Array<CardTypeModel> = [];
    this.currentPot.next(this.currentPot.value + (valueBet || 0));
    switch (this.currentStage.value) {
      case StagesEnum.PreFlop:
        tableCardsShowed = this.tableCards.slice(0, 3).map(card => ({ ...card, show: true }));
        this.setCurrentStage(StagesEnum.Flop);
        return of({tableCards: [ ...tableCardsShowed, new CardTypeModel(), new CardTypeModel() ]}).pipe(delay(100));
      case StagesEnum.Flop:
        tableCardsShowed = this.tableCards.slice(0, 4).map(card => ({ ...card, show: true }));
        this.setCurrentStage(StagesEnum.Turn);
        return of({tableCards: [ ...tableCardsShowed, new CardTypeModel() ]}).pipe(delay(100));
      case StagesEnum.Turn:
        tableCardsShowed = this.tableCards.slice(0, 5).map(card => ({ ...card, show: true }));
        this.setCurrentStage(StagesEnum.River);
        return of({tableCards: [ ...tableCardsShowed ]}).pipe(delay(100));
      case StagesEnum.River:
        this.setCurrentStage(StagesEnum.End);
        return of(this.checkWinner()).pipe(delay(100));
      default:
        return of({tableCards: []}).pipe(delay(100));
    }
  }

  protected postFoldPlayer(playerId: string): Observable<{ tableCards: Array<CardTypeModel>, players: Array<PlayerModel>, winners: Array<PlayerModel> } | { player: PlayerModel }> {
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