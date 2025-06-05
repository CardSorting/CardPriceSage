// Value Objects - Immutable objects that represent concepts
export class SearchQuery {
  readonly value: string;
  readonly platform: string;
  readonly cardName: string;
  readonly setName?: string;
  readonly cardNumber?: string;

  constructor(
    cardName: string,
    setName?: string,
    cardNumber?: string,
    platform: string = 'tcgplayer'
  ) {
    this.cardName = cardName;
    this.setName = setName;
    this.cardNumber = cardNumber;
    this.platform = platform;
    this.value = this.buildQuery();
  }

  private buildQuery(): string {
    if (this.cardNumber && this.setName) {
      return `site:${this.platform}.com "${this.cardName}" "${this.setName}" ${this.cardNumber}`;
    } else if (this.setName) {
      return `site:${this.platform}.com "${this.cardName}" "${this.setName}"`;
    } else {
      return `site:${this.platform}.com "${this.cardName}"`;
    }
  }
}

export class PriceRange {
  readonly low: number;
  readonly high: number;

  constructor(low: number, high: number) {
    if (low < 0 || high < 0) {
      throw new Error('Price values must be positive');
    }
    if (low > high) {
      throw new Error('Low price cannot be greater than high price');
    }
    this.low = low;
    this.high = high;
  }

  get average(): number {
    return (this.low + this.high) / 2;
  }
}