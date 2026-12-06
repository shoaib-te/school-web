export class Decimal {
  private readonly cents: bigint;

  constructor(value: string | number | bigint | Decimal) {
    if (value instanceof Decimal) {
      this.cents = value.cents;
      return;
    }
    const text = String(value).trim();
    const match = /^([+-]?)(\d+)(?:\.(\d*))?$/.exec(text);
    if (!match) throw new TypeError(`Invalid decimal value: ${text}`);
    const sign = match[1] === "-" ? -1n : 1n;
    const fraction = match[3] ?? "";
    const firstTwo = (fraction + "00").slice(0, 2);
    const roundUp = Number(fraction[2] ?? "0") >= 5;
    this.cents = sign * (BigInt(match[2]!) * 100n + BigInt(firstTwo) + (roundUp ? 1n : 0n));
  }

  plus(value: string | number | bigint | Decimal): Decimal {
    return Decimal.fromCents(this.cents + new Decimal(value).cents);
  }
  minus(value: string | number | bigint | Decimal): Decimal {
    return Decimal.fromCents(this.cents - new Decimal(value).cents);
  }
  div(value: string | number | bigint | Decimal): Decimal {
    const divisor = new Decimal(value).cents;
    if (divisor === 0n) throw new RangeError("Division by zero");
    return Decimal.fromCents((this.cents * 100n) / divisor);
  }
  gte(value: string | number | bigint | Decimal): boolean {
    return this.cents >= new Decimal(value).cents;
  }
  gt(value: string | number | bigint | Decimal): boolean {
    return this.cents > new Decimal(value).cents;
  }
  isZero(): boolean {
    return this.cents === 0n;
  }
  decimalPlaces(): number {
    const cents = this.cents < 0n ? -this.cents : this.cents;
    return cents % 100n === 0n ? 0 : cents % 10n === 0n ? 1 : 2;
  }
  toFixed(places = 2): string {
    const negative = this.cents < 0n;
    const absolute = negative ? -this.cents : this.cents;
    const whole = absolute / 100n;
    const fraction = (absolute % 100n).toString().padStart(2, "0");
    const fixed = places === 0 ? whole.toString() : places === 1 ? `${whole}.${fraction[0]}` : `${whole}.${fraction}`;
    return `${negative ? "-" : ""}${fixed}`;
  }
  toString(): string {
    return this.toFixed(2);
  }
  static min(a: Decimal, b: Decimal): Decimal {
    return a.cents <= b.cents ? a : b;
  }
  private static fromCents(cents: bigint): Decimal {
    const value = Object.create(Decimal.prototype) as Decimal;
    Object.defineProperty(value, "cents", { value: cents });
    return value;
  }
}
