export interface HandResult {
  rank: HandRankEnum;
  tiebreakers: number[];
}

export enum HandRankEnum {
    None = '',
    HighCard = 'high_card',
    OnePair = 'one_pair',
    TwoPair = 'two_pair',
    ThreeOfAKind = 'three_of_a_kind',
    Straight = 'straight',
    Flush = 'flush',
    FullHouse = 'full_house',
    FourOfAKind = 'four_of_a_kind',
    StraightFlush = 'straight_flush',
    RoyalStraightFlush = 'royal_straight_flush'
}

export const POKER_HANDS = [
    {
        rank: 10,
        key: HandRankEnum.RoyalStraightFlush,
        name: 'Royal Straight Flush',
        description: 'A, K, Q, J, 10 do mesmo naipe',
        cards: 5
    },
    {
        rank: 9,
        key: HandRankEnum.StraightFlush,
        name: 'Straight Flush',
        description: 'Cinco cartas em sequência do mesmo naipe',
        cards: 5
    },
    {
        rank: 8,
        key: HandRankEnum.FourOfAKind,
        name: 'Four of a Kind',
        description: 'Quatro cartas do mesmo valor',
        cards: 4
    },
    {
        rank: 7,
        key: HandRankEnum.FullHouse,
        name: 'Full House',
        description: 'Trinca + um par',
        cards: 5
    },
    {
        rank: 6,
        key: HandRankEnum.Flush,
        name: 'Flush',
        description: 'Cinco cartas do mesmo naipe, não sequenciais',
        cards: 5
    },
    {
        rank: 5,
        key: HandRankEnum.Straight,
        name: 'Straight',
        description: 'Cinco cartas em sequência, naipes diferentes',
        cards: 5
    },
    {
        rank: 4,
        key: HandRankEnum.ThreeOfAKind,
        name: 'Three of a Kind',
        description: 'Três cartas do mesmo valor',
        cards: 3
    },
    {
        rank: 3,
        key: HandRankEnum.TwoPair,
        name: 'Two Pair',
        description: 'Dois pares diferentes',
        cards: 4
    },
    {
        rank: 2,
        key: HandRankEnum.OnePair,
        name: 'One Pair',
        description: 'Um par',
        cards: 2
    },
    {
        rank: 1,
        key: HandRankEnum.HighCard,
        name: 'High Card',
        description: 'Nenhuma combinação válida',
        cards: 1
    }
];