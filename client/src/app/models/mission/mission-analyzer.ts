import * as turf from '@turf/turf';
import { SLMPointDTO } from './mission.model';

export class MissionAnalyzer {
  private static gaussianWeight(x: number, sigma: number): number {
    return Math.exp(-(x * x) / (2 * sigma * sigma));
  }

  private static calculateSmoothSpeed(points: SLMPointDTO[]) {
    // Apply Gaussian smoothing to speeds
    const sigma = 36; // Standard deviation for Gaussian kernel
    const windowSize = Math.ceil(3 * sigma) * 2 + 1; // Window size is 6σ + 1 to capture 99.7% of the Gaussian distribution

    for (let i = 0; i < points.length; i++) {
      let weightedSum = 0;
      let weightSum = 0;

      const halfWindow = Math.floor(windowSize / 2);
      for (let j = -halfWindow; j <= halfWindow; j++) {
        const idx = i + j;
        if (idx >= 0 && idx < points.length && points[idx].speed !== undefined) {
          const weight = MissionAnalyzer.gaussianWeight(j, sigma);
          weightedSum += (points[idx].speed || 0) * weight;
          weightSum += weight;
        }
      }

      points[i].smoothSpeed = weightSum > 0 ? Math.round((weightedSum / weightSum) * 10) / 10 : undefined;
    }
  }

  private static calculateSlopesAndSpeed = (points: SLMPointDTO[]) => {
    for (let i = 0; i < points.length - 1; i++) {
      const current = points[i];
      const next = points[i + 1];

      const distance =
        turf.distance(turf.point([current.longitude, current.latitude]), turf.point([next.longitude, next.latitude])) *
        1000;

      if (current.elevation !== undefined && next.elevation !== undefined) {
        const elevationChange = next.elevation - current.elevation; // meters

        if (distance > 0 && elevationChange !== 0) {
          current.slope = Math.round((elevationChange / distance) * 1000) / 10; // slope in percent
        }
      }

      if (current.timestamp !== undefined && next.timestamp !== undefined) {
        const timeDiffMs = new Date(next.timestamp).getTime() - new Date(current.timestamp).getTime();
        if (timeDiffMs > 0) {
          current.speed = Math.round((distance / (timeDiffMs / 1000)) * 3.6 * 10) / 10;
        }
      }
    }

    // Handle last point's slope (use same as previous point)
    if (points.length > 0) {
      const lastPoint = points[points.length - 1];
      const prevPoint = points[points.length - 2];
      if (prevPoint) {
        lastPoint.slope = prevPoint.slope;
        lastPoint.speed = prevPoint.speed;
      }
    }
  };
}
