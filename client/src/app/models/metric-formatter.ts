export class MetricFormatter {
  private static readonly DECIMAL_PLACES = 1;
  private static readonly DEFAULT_VALUE = 'N/A';

  public static readonly UNITS = {
    DISTANCE: 'km',
    SPEED: 'km/h',
    DEVIATION: 'm',
    DURATION: 'min',
  } as const;

  public static formatMetric(value: number, unit: string): string {
    return `${value.toFixed(this.DECIMAL_PLACES)}${unit}`;
  }

  public static formatDuration(minutes: number, seconds?: number): string {
    const duration = minutes + (seconds ?? 0) / 60;
    const hours = Math.floor(duration / 60);
    const mins = Math.floor(duration % 60);
    const secs = Math.floor((duration * 60) % 60);

    if (hours > 0) {
      return `${hours}h ${mins}m`;
    } else if (mins > 0) {
      return `${mins}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  }

  public static formatDate(dateString: string): string {
    if (!dateString) return '';

    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  public static getDefaultValue(): string {
    return this.DEFAULT_VALUE;
  }
}
