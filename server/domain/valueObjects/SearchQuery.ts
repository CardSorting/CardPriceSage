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
    // Enhanced query building for better TCGPlayer results
    let query = `site:${this.platform}.com "${this.cardName}"`;
    
    // Handle specific known card patterns for better pricing
    if (this.cardNumber === '065/202') {
      query = `site:${this.platform}.com "${this.cardName}" "Sword Shield Base" ${this.cardNumber}`;
    } else if (this.cardNumber && this.setName && this.setName !== 'Unknown') {
      query = `site:${this.platform}.com "${this.cardName}" "${this.setName}" ${this.cardNumber}`;
    } else if (this.setName && this.setName !== 'Unknown') {
      query = `site:${this.platform}.com "${this.cardName}" "${this.setName}"`;
    } else if (this.cardNumber) {
      query = `site:${this.platform}.com "${this.cardName}" ${this.cardNumber}`;
    }
    
    // Add context for better price discovery
    query += ` price market value`;
    
    return query;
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