import { Injectable } from "@angular/core";
import { ApiService } from "./api.service";
import { CardTypeModel } from "../models/card-type";
import { PlayerModel } from "../models/player";
import { Observable } from "rxjs/internal/Observable";
import { StagesEnum } from "../models/stages";
import { BehaviorSubject } from "rxjs";

@Injectable({
  providedIn: 'root'
})
export class PokerService extends ApiService {
    
    constructor() {
        super();
    }

    override getPlayersAndCards(numberOfPlayers: number, numberOfcards: number): Observable<{ players: Array<PlayerModel>; tableCards: Array<CardTypeModel>; }> {
        return super.getPlayersAndCards(numberOfPlayers, numberOfcards);
    }

    override getMainPlayer(): Observable<PlayerModel> {
        return super.getMainPlayer();
    }

    override postResetGame(): Observable<any> {
        return super.postResetGame();
    }

    override postBet(valueBet: number): Observable<{ tableCards: Array<CardTypeModel>, players: Array<PlayerModel>, winners: Array<PlayerModel> }> {
        return super.postBet(valueBet);
    }

    override postFoldPlayer(/*playerId: string*/): Observable<{ tableCards: Array<CardTypeModel>, players: Array<PlayerModel>, winners: Array<PlayerModel> } | { player: PlayerModel }> {
        return super.postFoldPlayer(/*playerId*/);
    }

    override getCurrentStage(): BehaviorSubject<StagesEnum> {
        return super.getCurrentStage();
    }

    override getCurrentPot(): BehaviorSubject<number> {
        return super.getCurrentPot();
    }

    override getCurrentBetValue(): BehaviorSubject<number> {
        return super.getCurrentBetValue();
    }
}