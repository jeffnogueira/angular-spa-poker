import { CardTypeModel } from './card-type';
import { HandResult } from './hands';

export interface PlayerModel {
    id: string;
    name: string;
    folded: boolean;
    cards: Array<CardTypeModel>;
    hand: HandResult;
    blind: BlindEnum;
    money: number;
}

export enum BlindEnum {
    None = '',
    SmallBlind = 'Small Blind',
    BigBlind = 'Big Blind',
}