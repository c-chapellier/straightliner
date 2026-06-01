import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  SimpleChanges,
  computed,
  input,
  signal,
} from '@angular/core';
import { RouterModule } from '@angular/router';
import * as turf from '@turf/turf';
import { Feature, Overlay } from 'ol';
import Map from 'ol/Map';
import View from 'ol/View';
import { FullScreen } from 'ol/control';
import { LineString, Point, Polygon } from 'ol/geom';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import { fromLonLat, toLonLat } from 'ol/proj';
import OSM from 'ol/source/OSM';
import VectorSource from 'ol/source/Vector';
import XYZ from 'ol/source/XYZ';
import { Circle as CircleStyle, Fill, Stroke, Style } from 'ol/style';
import { MedalService } from '../../../models/medal.config';
import { MissionFull } from '../../../models/mission/mission-full.model';
import { OverlayType, OverlayVisibility } from '../mission-details.component';

@Component({
  selector: 'app-mission-map',
  standalone: true,
  imports: [CommonModule, RouterModule],
  styleUrl: './mission-map.component.scss',
  templateUrl: './mission-map.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MissionMapComponent implements AfterViewInit, OnDestroy {
  public mission = input.required<MissionFull>();
  public currentMapView = signal<'standard' | 'satellite' | 'topographic'>('standard');
  public mapViewOptions = ['standard', 'satellite', 'topographic'] as const;

  private line = computed(() => {
    const startCoord: [number, number] = [this.mission().startPoint!.longitude, this.mission().startPoint!.latitude];
    const endCoord: [number, number] = [this.mission().endPoint!.longitude, this.mission().endPoint!.latitude];
    if (this.mission().type === 'circle') {
      const radiusKm = turf.distance(turf.point(startCoord), turf.point(endCoord));
      return turf.circle(startCoord, radiusKm, { steps: 100 });
    } else {
      if (this.mission().isGeodesic ?? false) {
        return turf.greatCircle(startCoord, endCoord, { npoints: 100 });
      }
      return turf.lineString([startCoord, endCoord]);
    }
  });

  public overlayVisibility = input.required<OverlayVisibility>();

  private map!: Map;
  private vectorSource!: VectorSource;
  private vectorLayer!: VectorLayer<VectorSource>;
  private distanceSource!: VectorSource;
  private distanceLayer!: VectorLayer<VectorSource>;
  private distanceOverlay!: Overlay;
  private highlightSource!: VectorSource;
  private highlightLayer!: VectorLayer<VectorSource>;
  private overlayLayers: Record<OverlayType, VectorLayer<VectorSource>> = {} as Record<
    OverlayType,
    VectorLayer<VectorSource>
  >;
  private baseLayers: Record<string, TileLayer<any>> = {};

  private straightLineStyle = new Style({
    stroke: new Stroke({
      color: '#0066cc',
      width: 2,
      lineDash: [6, 6],
    }),
  });

  private pathBeforeLineStyle = new Style({
    stroke: new Stroke({
      color: '#ff9933',
      width: 2,
    }),
  });

  private pathOnLineStyle = new Style({
    stroke: new Stroke({
      color: '#cc0000',
      width: 2,
    }),
  });

  private pathAfterLineStyle = new Style({
    stroke: new Stroke({
      color: '#33cc33',
      width: 2,
    }),
  });

  private distanceLineStyle = new Style({
    stroke: new Stroke({
      color: '#666666',
      width: 1,
      lineDash: [4, 4],
    }),
  });

  private highlightPointStyle = new Style({
    image: new CircleStyle({
      radius: 4,
      fill: new Fill({
        color: '#0000aa',
      }),
      stroke: new Stroke({
        color: '#ffffff',
        width: 1,
      }),
    }),
  });

  private overlayStyles: Record<OverlayType, Style> = this.initializeOverlayStyles();

  private initializeOverlayStyles(): Record<OverlayType, Style> {
    const styles: Partial<Record<OverlayType, Style>> = {};
    MedalService.getOverlayMedals().forEach(medal => {
      const config = MedalService.getMedalConfig(medal);
      styles[medal as OverlayType] = new Style({
        fill: new Fill({ color: config.mapColor }),
        stroke: new Stroke({ color: config.mapStrokeColor, width: 1 }),
      });
    });
    return styles as Record<OverlayType, Style>;
  }

  // Distance thresholds in meters
  private readonly DISTANCES: Record<OverlayType, number> = this.initializeDistances();

  private initializeDistances(): Record<OverlayType, number> {
    const distances: Partial<Record<OverlayType, number>> = {};
    MedalService.getOverlayMedals().forEach(medal => {
      const config = MedalService.getMedalConfig(medal);
      distances[medal as OverlayType] = config.maxDeviation;
    });
    return distances as Record<OverlayType, number>;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['overlayVisibility']) {
      if (this.map) {
        this.updateOverlays();
      }
    }
  }

  ngAfterViewInit(): void {
    this.initMap();
    this.addMissionToMap();
  }

  ngOnDestroy(): void {
    if (this.map) {
      this.map.dispose();
    }
    this.clearHighlightedPoint();
  }

  private createBaseLayers(): void {
    // Standard OSM layer
    this.baseLayers['standard'] = new TileLayer({
      source: new OSM(),
    });

    // Satellite layer (using Bing tiles)
    this.baseLayers['satellite'] = new TileLayer({
      source: new XYZ({
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        maxZoom: 19,
      }),
    });

    // Topographic layer
    this.baseLayers['topographic'] = new TileLayer({
      source: new XYZ({
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        maxZoom: 19,
      }),
    });

    // Set initial visibility
    Object.entries(this.baseLayers).forEach(([key, layer]) => {
      layer.setVisible(key === this.currentMapView());
    });
  }

  public switchMapView(viewType: 'standard' | 'satellite' | 'topographic'): void {
    this.currentMapView.set(viewType);
    Object.entries(this.baseLayers).forEach(([key, layer]) => {
      layer.setVisible(key === viewType);
    });
  }

  private initMap(): void {
    Object.keys(this.DISTANCES).forEach(type => {
      const overlaySource = new VectorSource();
      const overlayLayer = new VectorLayer({
        source: overlaySource,
        style: this.overlayStyles[type as OverlayType],
      });
      this.overlayLayers[type as OverlayType] = overlayLayer;
    });

    this.createBaseLayers();

    this.vectorSource = new VectorSource();
    this.vectorLayer = new VectorLayer({
      source: this.vectorSource,
    });

    this.distanceSource = new VectorSource();
    this.distanceLayer = new VectorLayer({
      source: this.distanceSource,
      style: this.distanceLineStyle,
    });

    this.highlightSource = new VectorSource();
    this.highlightLayer = new VectorLayer({
      source: this.highlightSource,
      style: this.highlightPointStyle,
      zIndex: 10, // Ensure it's on top of other layers
    });

    // Create distance overlay element
    const element = document.createElement('div');
    element.className = 'distance-tooltip bg-white px-2 py-1 rounded shadow text-sm';
    element.style.display = 'none';

    this.distanceOverlay = new Overlay({
      element: element,
      positioning: 'bottom-center',
      offset: [0, -10],
    });

    // Create layers array with correct order: base tile layer -> overlays -> vector lines -> distance layer
    const layers = [
      this.baseLayers['standard'],
      this.baseLayers['satellite'],
      this.baseLayers['topographic'],
      ...Object.values(this.overlayLayers),
      this.vectorLayer,
      this.distanceLayer,
      this.highlightLayer,
    ];

    this.map = new Map({
      target: 'map',
      layers: layers,
      overlays: [this.distanceOverlay],
      view: new View({
        center: fromLonLat([0, 0]),
        zoom: 2,
      }),
      controls: [
        new FullScreen({
          target: 'map',
        }),
      ],
    });

    // Prevent double-tap and pinch zoom
    const mapElement = this.map.getTargetElement();
    let lastTouchEnd = 0;
    mapElement.addEventListener(
      'touchend',
      (e: TouchEvent) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) {
          e.preventDefault();
        }
        lastTouchEnd = now;
      },
      false
    );

    mapElement.addEventListener(
      'touchmove',
      (e: TouchEvent) => {
        if (e.touches.length > 1) {
          e.preventDefault();
        }
      },
      { passive: false }
    );

    this.map.on('pointermove', e => {
      const features = this.map.getFeaturesAtPixel(e.pixel);
      const actualPathFeature = features.find(f => f.get('id') === 'actualPath');

      if (actualPathFeature) {
        this.showDistanceAtPoint(e.coordinate);
      } else {
        this.distanceSource.clear();
        this.distanceOverlay.getElement()!.style.display = 'none';
      }
    });

    this.updateOverlays();
  }

  private addMissionToMap(): void {
    this.vectorSource.clear();
    this.highlightSource.clear();
    this.distanceSource.clear();
    Object.values(this.overlayLayers).forEach(layer => layer.getSource()?.clear());

    const greatCircleFeature = this.line();
    let geometry;
    if (greatCircleFeature.geometry.type === 'Polygon') {
      const coords = greatCircleFeature.geometry.coordinates[0].map(coord => fromLonLat(coord as [number, number]));
      geometry = new Polygon([coords]);
    } else {
      const greatCircleCoords = greatCircleFeature.geometry.coordinates.map(coord =>
        fromLonLat(coord as [number, number])
      );
      geometry = new LineString(greatCircleCoords);
    }
    const straightLine = new Feature({
      geometry: geometry,
    });
    straightLine.setStyle(this.straightLineStyle);
    this.vectorSource.addFeature(straightLine);

    // Add path before line
    const pathBeforeLine = this.mission().pathBeforeLine;
    if (pathBeforeLine !== null && pathBeforeLine.length > 0) {
      const pathBeforeLineCoordinates = pathBeforeLine.map(point => fromLonLat([point.longitude, point.latitude]));
      const pathBeforeLineFeature = new Feature({
        geometry: new LineString(pathBeforeLineCoordinates),
        id: 'pathBeforeLine',
      });
      pathBeforeLineFeature.setStyle(this.pathBeforeLineStyle);
      this.vectorSource.addFeature(pathBeforeLineFeature);
    }

    const pathOnLine = this.mission().pathOnLine;
    if (pathOnLine !== null && pathOnLine.length > 0) {
      const pathOnLineCoordinates = pathOnLine.map(point => fromLonLat([point.longitude, point.latitude]));
      const pathOnLineFeature = new Feature({
        geometry: new LineString(pathOnLineCoordinates),
        id: 'pathOnLine',
      });
      pathOnLineFeature.setStyle(this.pathOnLineStyle);
      this.vectorSource.addFeature(pathOnLineFeature);
    }

    const pathAfterLine = this.mission().pathAfterLine;
    if (pathAfterLine !== null && pathAfterLine!.length > 0) {
      const pathAfterLineCoordinates = pathAfterLine.map(point => fromLonLat([point.longitude, point.latitude]));
      const pathAfterLineFeature = new Feature({
        geometry: new LineString(pathAfterLineCoordinates),
        id: 'pathAfterLine',
      });
      pathAfterLineFeature.setStyle(this.pathAfterLineStyle);
      this.vectorSource.addFeature(pathAfterLineFeature);
    }

    const allDistances = Object.entries(this.DISTANCES);
    this.displayOverlays(allDistances as [OverlayType, number][]);

    this.fitView();
  }

  private fullOverlay(distance: number): any {
    if (this.mission().type === 'straight') {
      return turf.buffer(this.line(), distance / 1000, { units: 'kilometers' })!;
    }

    const missionRadiusKm = turf.distance(
      turf.point([this.mission().startPoint!.longitude, this.mission().startPoint!.latitude]),
      turf.point([this.mission().endPoint!.longitude, this.mission().endPoint!.latitude])
    );
    const outerPolygon = turf.circle(
      [this.mission().startPoint!.longitude, this.mission().startPoint!.latitude],
      missionRadiusKm + distance / 1000
    );
    // substract inner circle to create a ring
    const innerRadiusKm = Math.max(0, missionRadiusKm - distance / 1000);
    const innerPolygon = turf.circle(
      [this.mission().startPoint!.longitude, this.mission().startPoint!.latitude],
      innerRadiusKm
    );
    return turf.difference(turf.featureCollection([outerPolygon, innerPolygon]))!;
  }

  private displayOverlays(distances: [OverlayType, number][]): void {
    Object.values(this.overlayLayers).forEach(layer => layer.getSource()?.clear());

    distances.sort((a, b) => a[1] - b[1]); // smallest to largest

    let previousPolygon: any | null = null;

    for (const [type, distance] of distances) {
      const overlayLayer = this.overlayLayers[type];

      var currentPolygon = this.fullOverlay(distance);
      if (!currentPolygon) continue;

      if (previousPolygon !== null) {
        const turfDifference = turf.difference(turf.featureCollection([currentPolygon, previousPolygon]));
        if (!turfDifference) continue;
        if (turfDifference.geometry.type === 'MultiPolygon') {
          // MultiPolygon: each element in coordinates is a separate polygon
          turfDifference.geometry.coordinates.forEach(polygonCoords => {
            // polygonCoords[0] is the outer ring, polygonCoords[1+] are holes
            const rings = polygonCoords.map(ring => ring.map(coord => fromLonLat(coord as [number, number])));
            const difference = new Feature({
              geometry: new Polygon(rings),
            });
            overlayLayer.getSource()?.addFeature(difference);
          });
        } else {
          // Polygon: coordinates[0] is outer ring, coordinates[1+] are holes
          const rings = turfDifference.geometry.coordinates.map(ring =>
            ring.map(coord => fromLonLat(coord as [number, number]))
          );
          const difference = new Feature({
            geometry: new Polygon(rings),
          });
          overlayLayer.getSource()?.addFeature(difference);
        }
      } else {
        const initialPolygon = new Feature({
          geometry: new Polygon(
            currentPolygon.geometry.coordinates.map((ring: any) =>
              ring.map((coord: any) => fromLonLat(coord as [number, number]))
            )
          ),
        });
        overlayLayer.getSource()?.addFeature(initialPolygon);
      }

      overlayLayer.setVisible(this.overlayVisibility()[type]);

      previousPolygon = currentPolygon;
    }
  }

  private fitView(): void {
    const extent = this.vectorSource.getExtent();

    this.map.getView().fit(extent, {
      padding: [50, 50, 50, 50],
      maxZoom: 16,
      duration: 1000, // Smooth animation
    });
  }

  private updateOverlays(): void {
    const allDistances = Object.entries(this.DISTANCES) as [OverlayType, number][];
    const distances = allDistances.filter(([key]) => this.overlayVisibility()[key]);
    this.displayOverlays(distances);

    const overlays = Object.keys(this.overlayVisibility()) as OverlayType[];
    overlays.forEach(type => {
      if (this.overlayLayers[type]) {
        this.overlayLayers[type].setVisible(this.overlayVisibility()[type]);
      }
    });
  }

  private showDistanceAtPoint(coordinate: number[]): void {
    if (!this.line()) return;

    const point = turf.point(toLonLat(coordinate));
    let lineGeom: any = this.line()!.geometry;
    if (lineGeom.type === 'Polygon') {
      // For circle, use the outer ring as a line
      lineGeom = turf.lineString(lineGeom.coordinates[0]);
    }
    const nearestPoint = turf.nearestPointOnLine(lineGeom, point);
    const distanceMeters = turf.distance(point, nearestPoint) * 1000;

    this.distanceSource.clear();
    const perpendicularLine = new Feature({
      geometry: new LineString([coordinate, fromLonLat(nearestPoint.geometry.coordinates)]),
    });
    this.distanceSource.addFeature(perpendicularLine);

    const overlayElement = this.distanceOverlay.getElement()!;
    overlayElement.textContent = `${Math.round(distanceMeters)}m`;
    overlayElement.style.display = 'block';
    this.distanceOverlay.setPosition(coordinate);
  }

  public showHighlightedPoint(distanceKm: number): void {
    if (!this.mission().pathOnLine || this.mission().pathOnLine!.length < 2) return;

    let cumulativeDistance = 0;

    // Calculate the point at the given distance along the path
    for (let i = 1; i < this.mission().pathOnLine!.length; i++) {
      const prevPoint = this.mission().pathOnLine![i - 1];
      const currPoint = this.mission().pathOnLine![i];

      const from = turf.point([prevPoint.longitude, prevPoint.latitude]);
      const to = turf.point([currPoint.longitude, currPoint.latitude]);
      const segmentDistance = turf.distance(from, to); // in km

      const newCumulativeDistance = cumulativeDistance + segmentDistance;

      // Check if this segment contains our target distance
      if (distanceKm >= cumulativeDistance && distanceKm <= newCumulativeDistance) {
        // Calculate the exact position along this segment
        const ratio = (distanceKm - cumulativeDistance) / segmentDistance;
        const longitude = prevPoint.longitude + ratio * (currPoint.longitude - prevPoint.longitude);
        const latitude = prevPoint.latitude + ratio * (currPoint.latitude - prevPoint.latitude);

        // Add highlight point to the map
        this.highlightSource.clear();
        const pointFeature = new Feature({
          geometry: new Point(fromLonLat([longitude, latitude])),
        });
        this.highlightSource.addFeature(pointFeature);
        return;
      }

      cumulativeDistance = newCumulativeDistance;
    }

    // If exact point not found, use the last point (edge case)
    if (this.mission().pathOnLine!.length > 0) {
      const lastPoint = this.mission().pathOnLine!.at(-1)!;
      this.highlightSource.clear();
      const pointFeature = new Feature({
        geometry: new Point(fromLonLat([lastPoint.longitude, lastPoint.latitude])),
      });
      this.highlightSource.addFeature(pointFeature);
    }
  }

  public clearHighlightedPoint(): void {
    if (this.highlightSource) {
      this.highlightSource.clear();
    }
  }
}
