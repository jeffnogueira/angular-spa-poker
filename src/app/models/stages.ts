export interface StageModel {
    currentStage: StagesEnum,
}

export enum StagesEnum {
    PreFlop = 'Pre-Flop',
    Flop = 'Flop',
    Turn = 'Turn',
    River = 'River',
    End = 'End',
}