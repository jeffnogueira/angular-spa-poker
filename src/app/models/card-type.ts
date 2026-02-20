export class CardTypeModel {
    id?: string;
    suit?: CardSuit;
    value?: CardValue;
    name?: string;
    color?: CardColor;
    show?: boolean;

    constructor(id?: string, suit?: CardSuit, value?: CardValue, name?: string, color?: CardColor, show?: boolean) {
        this.id = id ? id : crypto.randomUUID();
        this.suit = suit ? suit : undefined;
        this.value = value ? value : undefined;
        this.name = name ? name : '';
        this.color = color ? color : undefined;
        this.show = show ? show : false;
    }
}

export enum CardSuit {
    Hearts = '&hearts;',
    Diamonds = '&diams;',
    Clubs = '&clubs;',
    Spades = '&spades;'
}

export enum CardColor {
    Red = '#FF0000',
    Black = '#000000'
}

export enum CardValue {
    Two = '2',
    Three = '3',
    Four = '4',
    Five = '5',
    Six = '6',
    Seven = '7',
    Eight = '8',
    Nine = '9',
    Ten = '10',
    Jack = 'J',
    Queen = 'Q',
    King = 'K',
    Ace = 'A'
}