import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectionStrategy, Component, OnDestroy, effect, input, output } from '@angular/core';
import { RouterModule } from '@angular/router';
import * as turf from '@turf/turf';
import * as echarts from 'echarts';
import { MissionFull } from '../../../models/mission/mission-full.model';
import { OverlayVisibility } from '../mission-details.component';

@Component({
  selector: 'app-mission-chart',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './mission-chart.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MissionChartComponent implements AfterViewInit, OnDestroy {
  public mission = input.required<MissionFull>();
  public overlayVisibility = input.required<OverlayVisibility>();

  protected showHighlightedPoint = output<number>();
  protected clearHighlightedPoint = output<void>();

  private chart: echarts.ECharts | undefined;

  // Chart configuration constants
  private readonly ELEVATION_BUFFER_PERCENTAGE = 0.1;
  private readonly DEVIATION_BUFFER_PERCENTAGE = 0.1;
  private readonly SPEED_BUFFER_PERCENTAGE = 0.1;
  private readonly X_AXIS_INTERVAL_COUNT = 5;
  private readonly CHART_LINE_WIDTH = 2;
  private readonly CHART_SYMBOL_SIZE = 6;
  private readonly GRID_LEFT_PERCENTAGE = '5%';
  private readonly GRID_RIGHT_PERCENTAGE = '3%';
  private readonly GRID_BOTTOM_PERCENTAGE = '10%';
  private readonly GRID_TOP_PERCENTAGE = '10%';

  // Distance thresholds in meters, matching the map thresholds
  private readonly DISTANCES = {
    platinum: 25,
    gold: 50,
    silver: 75,
    bronze: 100,
  };

  private readonly OVERLAY_COLORS = {
    platinum: {
      fill: 'rgba(229, 228, 226, 0.45)',
      line: 'rgba(192, 191, 189, 1)',
    },
    gold: {
      fill: 'rgba(255, 215, 0, 0.15)',
      line: 'rgba(255, 215, 0, 0.6)',
    },
    silver: {
      fill: 'rgba(192, 192, 192, 0.225)',
      line: 'rgba(192, 192, 192, 0.95)',
    },
    bronze: {
      fill: 'rgba(205, 127, 50, 0.175)',
      line: 'rgba(205, 127, 50, 0.6)',
    },
  };

  constructor() {
    effect(() => {
      // Trigger chart update when overlayVisibility changes
      const _ = this.overlayVisibility();
      if (this.chart) {
        this.updateChartOptions();
      }
    });
  }

  public ngAfterViewInit(): void {
    const echartsElement = document.getElementById('elevation-chart');
    const echart = echarts.init(echartsElement!, 'light');
    this.onChartInit(echart);
    this.updateChartOptions();

    window.addEventListener('resize', this.resizeHandler);
  }

  public ngOnDestroy(): void {
    if (this.chart) {
      this.chart.off('mouseover');
      this.chart.off('mouseout');
      this.chart.off('updateAxisPointer');
      this.chart.dispose();
    }
    this.clearHighlightedPoint.emit();
    window.removeEventListener('resize', this.resizeHandler);

    const chartContainer = document.getElementById('elevation-chart');
    if (chartContainer) {
      chartContainer.removeEventListener('mouseleave', this.chartMouseLeaveHandler);
    }
  }

  private chartMouseLeaveHandler = () => {
    this.clearHighlightedPoint.emit();
  };

  private resizeHandler = () => {
    if (this.chart) {
      this.chart.resize();
    }
  };

  protected onChartInit(chart: echarts.ECharts): void {
    this.chart = chart;

    // Add a mouse leave event listener to the chart's parent element
    const chartContainer = document.getElementById('elevation-chart');
    if (chartContainer) {
      chartContainer.addEventListener('mouseleave', this.chartMouseLeaveHandler);
    }
  }

  private calculateChartData() {
    const rawDistances: number[] = [];
    const elevations: number[] = [];
    const deviations: number[] = [];
    const slopes: number[] = [];
    const speeds: number[] = [];
    const timestamps: (number | null)[] = [];
    let totalDistance = 0;
    let hasTimestamps = false;

    this.mission().pathOnLine.forEach((point, i) => {
      if (i === 0) {
        rawDistances.push(0);
      } else {
        const prevPoint = this.mission().pathOnLine[i - 1];
        const from = turf.point([prevPoint.longitude, prevPoint.latitude]);
        const to = turf.point([point.longitude, point.latitude]);
        const segmentDistance = turf.distance(from, to);
        totalDistance += segmentDistance;
        rawDistances.push(totalDistance * 1000);
      }

      deviations.push(point.deviation !== undefined ? point.deviation : -1);
      elevations.push(point.elevation !== undefined ? point.elevation : 0);
      slopes.push(point.slope !== undefined ? point.slope : 0);
      speeds.push(point.smoothSpeed !== undefined ? point.smoothSpeed : 0);

      if (point.timestamp) {
        const timestamp = new Date(point.timestamp).getTime();
        timestamps.push(timestamp);
        hasTimestamps = true;
      } else {
        timestamps.push(null);
      }
    });

    return {
      rawDistances,
      elevations,
      deviations,
      slopes,
      speeds,
      timestamps,
      hasTimestamps,
    };
  }

  private calculateElevationRange(elevations: number[]) {
    const minElevation = Math.min(...elevations);
    const maxElevation = Math.max(...elevations);
    const elevationRange = maxElevation - minElevation;
    const elevationBuffer = elevationRange * this.ELEVATION_BUFFER_PERCENTAGE;

    return {
      min: Math.floor(minElevation - elevationBuffer),
      max: Math.ceil(maxElevation + elevationBuffer),
    };
  }

  private calculateXAxisIntervals(totalDistanceMeters: number) {
    const totalDistanceKm = totalDistanceMeters / 1000;
    const baseInterval = totalDistanceKm / this.X_AXIS_INTERVAL_COUNT;

    let roundedInterval: number;
    if (baseInterval < 0.1) {
      roundedInterval = 0.1;
    } else if (baseInterval < 0.5) {
      roundedInterval = 0.5;
    } else if (baseInterval < 1) {
      roundedInterval = 1;
    } else {
      roundedInterval = Math.ceil(baseInterval);
    }

    const distances: number[] = [];
    for (let d = 0; d <= totalDistanceKm; d += roundedInterval) {
      distances.push(d);
    }
    if (distances[distances.length - 1] < totalDistanceKm) {
      distances.push(totalDistanceKm);
    }

    return { distances, roundedInterval, totalDistanceKm };
  }

  private createOverlayMarkLines() {
    const overlayVisibilitySnapshot = this.overlayVisibility();
    const markLines: any[] = [];

    const visibleDistances = Object.entries(this.DISTANCES)
      .filter(([key]) => overlayVisibilitySnapshot[key as keyof OverlayVisibility])
      .sort((a, b) => b[1] - a[1]);

    visibleDistances.forEach(([type, value]) => {
      const key = type as keyof typeof this.OVERLAY_COLORS;
      const colors = this.OVERLAY_COLORS[key];

      markLines.push({
        name: `${type} threshold`,
        yAxis: value,
        lineStyle: {
          color: colors.line,
          type: 'dashed',
          width: 1,
        },
        label: {
          show: true,
          formatter: `${type} (${value}m)`,
          position: 'insideEndTop',
        },
      });
    });

    return markLines;
  }

  private createOverlayMarkAreas() {
    const overlayVisibilitySnapshot = this.overlayVisibility();
    const markAreas: any[] = [];

    const visibleDistances = Object.entries(this.DISTANCES)
      .filter(([key]) => overlayVisibilitySnapshot[key as keyof OverlayVisibility])
      .sort((a, b) => b[1] - a[1]);

    visibleDistances.forEach(([type, value], index) => {
      const key = type as keyof typeof this.OVERLAY_COLORS;
      const colors = this.OVERLAY_COLORS[key];

      if (index < visibleDistances.length - 1) {
        const nextValue = visibleDistances[index + 1][1];
        markAreas.push([
          {
            yAxis: value,
            itemStyle: { color: colors.fill },
          },
          { yAxis: nextValue },
        ]);
      } else {
        // For the last visible threshold, fill down to 0
        markAreas.push([
          {
            yAxis: value,
            itemStyle: { color: colors.fill },
          },
          { yAxis: 0 },
        ]);
      }
    });

    return markAreas;
  }

  private createLegendConfig(hasTimestamps: boolean) {
    const legendData: any[] = [
      {
        name: 'Deviation',
        itemStyle: { color: '#0066cc' },
      },
      {
        name: 'Elevation',
        itemStyle: { color: '#cc0000' },
      },
      {
        name: 'Speed',
        itemStyle: { color: '#00cc00' },
      },
    ];

    const legendSelected: Record<string, boolean> = {
      Deviation: true,
      Elevation: false,
      Speed: false,
    };

    return { legendData, legendSelected };
  }

  private createTooltipFormatter() {
    const mission = this.mission();
    return function (params: any) {
      const distance = params[0].axisValue;
      let result = `Distance: ${distance.toFixed(1)}km<br>`;

      // Find the data point index to get timestamp
      let pointIndex = -1;
      params.forEach((param: any) => {
        if (param.seriesName === 'Deviation' && param.dataIndex !== undefined) {
          pointIndex = param.dataIndex;
        }
      });

      // Add timestamp if available
      if (pointIndex >= 0 && mission.pathOnLine[pointIndex]?.timestamp) {
        const timestamp = new Date(mission.pathOnLine[pointIndex].timestamp!);
        result += `Time: ${timestamp.toLocaleTimeString()}<br>`;
      }

      params.forEach((param: any) => {
        if (param.seriesName === 'Deviation') {
          result += `Deviation: ${Math.round(param.data[1])}m<br>`;
        } else if (param.seriesName === 'Elevation') {
          result += `Elevation: ${Math.round(param.data[1])}m<br>`;
        } else if (param.seriesName === 'Speed') {
          result += `Speed: ${Math.round(param.data[1])} km/h<br>`;
        } else if (param.seriesName === 'Slope') {
          result += `Slope: ${param.data[1].toFixed(1)}%`;
        }
      });
      return result;
    };
  }

  private updateChartOptions(): void {
    if (!this.mission().pathOnLine || this.mission().pathOnLine.length === 0) return;

    const chartData = this.calculateChartData();
    const { rawDistances, elevations, deviations, speeds, timestamps, hasTimestamps } = chartData;

    const elevationRange = this.calculateElevationRange(elevations);
    const { roundedInterval, totalDistanceKm } = this.calculateXAxisIntervals(rawDistances[rawDistances.length - 1]);

    const markLines = this.createOverlayMarkLines();
    const markAreas = this.createOverlayMarkAreas();
    const { legendData, legendSelected } = this.createLegendConfig(hasTimestamps);

    const options = {
      legend: {
        data: legendData,
        selectedMode: true,
        selected: legendSelected,
        top: 0,
        selectedChanged: false,
      },
      tooltip: {
        trigger: 'axis',
        formatter: this.createTooltipFormatter(),
        axisPointer: {
          animation: false,
          type: 'cross',
          snap: true,
        },
      },
      xAxis: this.createXAxisConfig(totalDistanceKm, roundedInterval, hasTimestamps),
      yAxis: this.createYAxisConfig(elevationRange, deviations, speeds),
      series: this.createSeriesConfig(
        rawDistances,
        deviations,
        elevations,
        speeds,
        timestamps,
        hasTimestamps,
        markLines,
        markAreas
      ),
      dataZoom: [
        {
          type: 'slider',
          show: true,
          xAxisIndex: 0,
          start: 0,
          end: 100,
          height: 20,
          textStyle: {
            color: '#666',
          },
        },
        {
          type: 'inside',
          xAxisIndex: 0,
          start: 0,
          end: 100,
        },
      ],
      grid: {
        left: this.GRID_LEFT_PERCENTAGE,
        right: this.GRID_RIGHT_PERCENTAGE,
        bottom: this.GRID_BOTTOM_PERCENTAGE,
        top: this.GRID_TOP_PERCENTAGE,
        containLabel: true,
      },
    };

    this.chart?.setOption(options);
    this.updateAxisVisibility();
    this.setupChartEventHandlers();
  }

  private createXAxisConfig(totalDistanceKm: number, roundedInterval: number, hasTimestamps: boolean) {
    const xAxis: any[] = [
      {
        type: 'value',
        min: 0,
        max: totalDistanceKm,
        interval: roundedInterval,
        name: 'Distance (km)',
        nameLocation: 'middle',
        nameGap: 30,
        axisLabel: {
          formatter: function (value: number) {
            return value === Math.floor(value) ? value.toString() : value.toFixed(1);
          },
        },
      },
    ];

    return xAxis;
  }

  private createYAxisConfig(elevationRange: { min: number; max: number }, deviations: number[], speeds: number[]) {
    return [
      {
        type: 'value',
        name: 'Deviation (m)',
        nameLocation: 'middle',
        nameGap: 25,
        min: 0,
        max: Math.ceil(Math.max(...deviations) * (1 + this.DEVIATION_BUFFER_PERCENTAGE)),
      },
      {
        type: 'value',
        name: 'Elevation (m)',
        nameLocation: 'middle',
        nameGap: 35,
        min: elevationRange.min,
        max: elevationRange.max,
        position: 'right',
        offset: 0,
      },
      {
        type: 'value',
        name: 'Speed (km/h)',
        nameLocation: 'middle',
        nameGap: 35,
        min: 0,
        max: Math.max(...speeds) * (1 + this.SPEED_BUFFER_PERCENTAGE),
        offset: 55,
      },
    ];
  }

  private createSeriesConfig(
    rawDistances: number[],
    deviations: number[],
    elevations: number[],
    speeds: number[],
    timestamps: (number | null)[],
    hasTimestamps: boolean,
    markLines: any[],
    markAreas: any[]
  ) {
    const series: any[] = [
      this.createDeviationSeries(rawDistances, deviations, markLines, markAreas),
      this.createElevationSeries(rawDistances, elevations),
      this.createSpeedSeries(rawDistances, speeds),
    ];

    return series;
  }

  private createDeviationSeries(rawDistances: number[], deviations: number[], markLines: any[], markAreas: any[]) {
    return {
      name: 'Deviation',
      type: 'line',
      yAxisIndex: 0,
      xAxisIndex: 0,
      data: rawDistances.map((distance, i) => [distance / 1000, deviations[i]]),
      smooth: true,
      lineStyle: {
        width: this.CHART_LINE_WIDTH,
        color: '#0066cc',
      },
      symbol: 'circle',
      symbolSize: this.CHART_SYMBOL_SIZE,
      showSymbol: false,
      emphasis: {
        itemStyle: {
          color: '#0066cc',
          borderColor: '#fff',
          borderWidth: 2,
          shadowBlur: 5,
          shadowColor: 'rgba(0, 0, 0, 0.3)',
        },
      },
      markLine: {
        silent: true,
        data: markLines,
      },
      markArea: {
        silent: true,
        data: markAreas,
      },
    };
  }

  private createElevationSeries(rawDistances: number[], elevations: number[]) {
    return {
      name: 'Elevation',
      type: 'line',
      yAxisIndex: 1,
      xAxisIndex: 0,
      data: rawDistances.map((distance, i) => [distance / 1000, elevations[i]]),
      smooth: true,
      lineStyle: {
        width: this.CHART_LINE_WIDTH,
        color: '#cc0000',
      },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            {
              offset: 0,
              color: 'rgba(204, 0, 0, 0.6)',
            },
            {
              offset: 1,
              color: 'rgba(204, 0, 0, 0.1)',
            },
          ],
        },
      },
      symbol: 'circle',
      symbolSize: this.CHART_SYMBOL_SIZE,
      showSymbol: false,
      emphasis: {
        itemStyle: {
          color: '#cc0000',
          borderColor: '#fff',
          borderWidth: 2,
          shadowBlur: 5,
          shadowColor: 'rgba(0, 0, 0, 0.3)',
        },
      },
    };
  }

  private createSpeedSeries(rawDistances: number[], speeds: number[]) {
    return {
      name: 'Speed',
      type: 'line',
      yAxisIndex: 2,
      xAxisIndex: 0,
      data: rawDistances.map((distance, i) => [distance / 1000, speeds[i]]),
      smooth: true,
      lineStyle: {
        width: this.CHART_LINE_WIDTH,
        color: '#00cc00',
      },
      symbol: 'circle',
      symbolSize: this.CHART_SYMBOL_SIZE,
      showSymbol: false,
      emphasis: {
        itemStyle: {
          color: '#00cc00',
          borderColor: '#fff',
          borderWidth: 2,
          shadowBlur: 5,
          shadowColor: 'rgba(0, 0, 0, 0.3)',
        },
      },
    };
  }

  private setupChartEventHandlers() {
    // Add legend select event handler
    this.chart?.on('legendselectchanged', () => {
      this.updateAxisVisibility();
    });

    // Add event handlers for chart hover
    this.chart?.on('mouseover', (params: any) => {
      if (params.componentType === 'series' && params.data && params.data[0] !== undefined) {
        const distanceKm = params.data[0];
        this.showHighlightedPoint.emit(distanceKm);
      }
    });

    this.chart?.on('mouseout', () => {
      this.clearHighlightedPoint.emit();
    });

    // Add axis pointer position change handler to handle mouse movement over the chart
    this.chart?.on('updateAxisPointer', (params: any) => {
      const xAxis = params.axesInfo[0];
      if (xAxis && xAxis.value !== undefined) {
        const distanceKm = parseFloat(xAxis.value);
        this.showHighlightedPoint.emit(distanceKm);
      }
    });
  }

  private updateAxisVisibility() {
    if (!this.chart) return;

    const option = this.chart.getOption();
    const selected = (option['legend'] as any[])[0].selected as Record<string, boolean>;

    const yAxisUpdate = [{ show: selected['Deviation'] }, { show: selected['Elevation'] }, { show: selected['Speed'] }];

    const gridRight = selected['Speed'] ? '8%' : this.GRID_RIGHT_PERCENTAGE;

    this.chart.setOption({
      yAxis: yAxisUpdate,
      grid: {
        right: gridRight,
      },
    });
  }
}
