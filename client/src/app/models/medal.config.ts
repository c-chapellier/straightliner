export type MedalType = 'platinum' | 'gold' | 'silver' | 'bronze' | 'none';

export interface MedalConfig {
  name: string;
  description: string;
  maxDeviation: number; // in meters
  color: string; // Tailwind color class
  mapColor: string; // RGBA color for map overlay
  mapStrokeColor: string; // RGBA color for map stroke
  mapColorClass?: string; // Alternative color class for UI
}

export const MEDAL_CONFIGURATIONS: Record<MedalType, MedalConfig> = {
  platinum: {
    name: 'Platinum Medal',
    description: 'Awarded for exceptional precision in following the designated path.',
    maxDeviation: 25,
    color: 'text-cyan-500',
    mapColor: 'rgba(229, 228, 226, 0.6)',
    mapStrokeColor: 'rgba(192, 191, 189, 0.9)',
    mapColorClass: 'text-indigo-400',
  },
  gold: {
    name: 'Gold Medal',
    description: 'Awarded for excellent adherence to the mission path.',
    maxDeviation: 50,
    color: 'text-yellow-500',
    mapColor: 'rgba(255, 215, 0, 0.2)',
    mapStrokeColor: 'rgba(255, 215, 0, 0.6)',
    mapColorClass: 'text-yellow-500',
  },
  silver: {
    name: 'Silver Medal',
    description: 'Awarded for good performance in completing the mission.',
    maxDeviation: 75,
    color: 'text-gray-400',
    mapColor: 'rgba(192, 192, 192, 0.45)',
    mapStrokeColor: 'rgba(192, 192, 192, 0.95)',
    mapColorClass: 'text-gray-400',
  },
  bronze: {
    name: 'Bronze Medal',
    description: 'Awarded for successfully completing the mission.',
    maxDeviation: 100,
    color: 'text-orange-600',
    mapColor: 'rgba(205, 127, 50, 0.35)',
    mapStrokeColor: 'rgba(205, 127, 50, 0.6)',
    mapColorClass: 'text-amber-700',
  },
  none: {
    name: 'No Medal',
    description: 'The mission has been completed but with a deviation exceeding 100 meters.',
    maxDeviation: Infinity,
    color: 'text-gray-500',
    mapColor: 'transparent',
    mapStrokeColor: 'transparent',
    mapColorClass: 'text-black',
  },
};

export class MedalService {
  static getMedalConfig(medal: MedalType): MedalConfig {
    return MEDAL_CONFIGURATIONS[medal];
  }

  static getColorClass(medal: MedalType): string {
    return MEDAL_CONFIGURATIONS[medal].color;
  }

  static getMapColorClass(medal: MedalType): string {
    return MEDAL_CONFIGURATIONS[medal].mapColorClass || MEDAL_CONFIGURATIONS[medal].color;
  }

  static getMaxDeviationDisplay(medal: MedalType): string {
    const config = MEDAL_CONFIGURATIONS[medal];
    if (medal === 'platinum') {
      return `Maximum deviation < ${config.maxDeviation} meters`;
    } else if (medal === 'none') {
      return `Maximum deviation >= 100 meters`;
    } else {
      const prevMedal = this.getPreviousMedalMaxDeviation(medal);
      return `Maximum deviation between ${prevMedal} and ${config.maxDeviation} meters`;
    }
  }

  private static getPreviousMedalMaxDeviation(medal: MedalType): number {
    const order: MedalType[] = ['platinum', 'gold', 'silver', 'bronze'];
    const index = order.indexOf(medal);
    if (index <= 0) return 0;
    return MEDAL_CONFIGURATIONS[order[index - 1]].maxDeviation;
  }

  static getAllMedals(): MedalType[] {
    return ['platinum', 'gold', 'silver', 'bronze', 'none'];
  }

  static getOverlayMedals(): MedalType[] {
    return ['platinum', 'gold', 'silver', 'bronze'];
  }
}
