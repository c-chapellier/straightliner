import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import { RouterModule } from '@angular/router';
import * as turf from '@turf/turf';
import { Feature } from 'ol';
import Map from 'ol/Map';
import Overlay from 'ol/Overlay';
import View from 'ol/View';
import { LineString, Point } from 'ol/geom';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import { fromLonLat } from 'ol/proj';
import OSM from 'ol/source/OSM';
import VectorSource from 'ol/source/Vector';
import { Circle as CircleStyle, Fill, Stroke, Style } from 'ol/style';
import { MissionSummary } from '../../models/mission/mission-summary';
import { LoadingService } from '../../services/loading.service';
import { MissionService } from '../../services/mission.service';

@Component({
  selector: 'app-map',
  standalone: true,
  imports: [CommonModule, RouterModule],
  styleUrl: './map.component.scss',
  templateUrl: './map.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapComponent implements AfterViewInit, OnDestroy {
  private missionService = inject(MissionService);
  private elementRef = inject(ElementRef);
  private loadingService = inject(LoadingService);

  private map!: Map;
  private vectorSource!: VectorSource;
  private vectorLayer!: VectorLayer<VectorSource>;
  private overlay!: Overlay;
  private selectedFeature: Feature | null = null;
  private resizeObserver: ResizeObserver | null = null;

  protected missions = signal<MissionSummary[]>([]);
  protected selectedMission = signal<MissionSummary | null>(null);
  protected overlayVisible = signal<boolean>(false);

  private defaultStyle = new Style({
    stroke: new Stroke({
      color: '#0066cc',
      width: 2,
    }),
  });

  private hoverStyle = new Style({
    stroke: new Stroke({
      color: '#4d94ff',
      width: 3,
    }),
  });

  private startIconStyle = new Style({
    image: new CircleStyle({
      radius: 4,
      fill: new Fill({
        color: '#ffffff',
      }),
      stroke: new Stroke({
        color: '#0066cc',
        width: 2,
      }),
    }),
  });

  private startIconHoverStyle = new Style({
    image: new CircleStyle({
      radius: 5,
      fill: new Fill({
        color: '#ffffff',
      }),
      stroke: new Stroke({
        color: '#4d94ff',
        width: 3,
      }),
    }),
  });

  private missionFeatures: { feature: Feature; mission: MissionSummary }[] = [];

  ngAfterViewInit() {
    this.initMap();
    this.updateMapContainerHeight();
    this.observeNavChanges();

    this.loadingService.setLoading(true, 'Loading missions...');
    this.missionService.getMissionSummaries().subscribe({
      next: missions => {
        this.missions.set(missions);
        this.addMissionsToMap();
        this.loadingService.setLoading(false);
      },
      error: err => {
        console.error('Failed to load missions:', err);
        this.loadingService.setLoading(false);
      },
    });
  }

  ngOnDestroy() {
    if (this.map) {
      this.map.dispose();
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
  }

  private updateMapContainerHeight() {
    const navElement = document.querySelector('app-nav');
    if (!navElement) return;

    const navHeight = navElement.getBoundingClientRect().height;
    const mapContainer =
      this.elementRef.nativeElement.querySelector('.h-\\[calc\\(100vh-72px\\)\\]') ||
      this.elementRef.nativeElement.firstChild;

    if (mapContainer) {
      mapContainer.style.height = `calc(100vh - ${navHeight}px)`;
    }
  }

  private observeNavChanges() {
    const navElement = document.querySelector('app-nav');
    if (!navElement) return;

    // Use ResizeObserver to detect when the nav element changes size
    this.resizeObserver = new ResizeObserver(() => {
      this.updateMapContainerHeight();
      // Trigger map resize
      if (this.map) {
        this.map.updateSize();
      }
    });

    this.resizeObserver.observe(navElement);
  }

  private initMap() {
    this.vectorSource = new VectorSource();
    this.vectorLayer = new VectorLayer({
      source: this.vectorSource,
      style: this.defaultStyle,
    });

    this.overlay = new Overlay({
      element: document.getElementById('mission-popup')!,
      offset: [0, -15],
      positioning: 'bottom-center',
    });

    this.map = new Map({
      target: 'map',
      layers: [
        new TileLayer({
          source: new OSM(),
        }),
        this.vectorLayer,
      ],
      overlays: [this.overlay],
      view: new View({
        center: fromLonLat([0, 0]),
        zoom: 2,
      }),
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
      const pixel = this.map.getEventPixel(e.originalEvent);
      const hit = this.map.hasFeatureAtPixel(pixel, { hitTolerance: 10 });
      this.map.getTargetElement().style.cursor = hit ? 'pointer' : '';

      // Handle hover style
      const features = this.map.getFeaturesAtPixel(pixel, { hitTolerance: 10 });
      this.vectorSource.getFeatures().forEach(feature => {
        if (features.includes(feature)) {
          // Apply appropriate hover style based on feature type
          if (feature.getGeometry() instanceof Point) {
            feature.setStyle(this.startIconHoverStyle);
          } else {
            feature.setStyle(this.hoverStyle);
          }
        } else {
          // Restore appropriate style based on feature type
          if (feature.getGeometry() instanceof Point) {
            feature.setStyle(this.startIconStyle);
          } else {
            feature.setStyle(this.defaultStyle);
          }
        }
      });
    });

    this.map.on('click', e => {
      const features = this.map.getFeaturesAtPixel(e.pixel, { hitTolerance: 10 });

      // First, deselect previous selection
      if (this.selectedFeature) {
        if (this.selectedFeature.getGeometry() instanceof Point) {
          this.selectedFeature.setStyle(this.startIconStyle);
        } else {
          this.selectedFeature.setStyle(this.defaultStyle);
        }
        // Also deselect the linked feature
        const linkedLine = this.selectedFeature.get('linkedLine');
        if (linkedLine) {
          linkedLine.setStyle(this.defaultStyle);
        }
      }

      if (features.length > 0) {
        let clicked = features[0] as Feature;
        let lineFeature = clicked;

        // If clicked feature is a Point (start icon), get its linked line
        if (clicked.get('linkedLine')) {
          lineFeature = clicked.get('linkedLine') as Feature;
        }

        const missionData = this.missionFeatures.find(mf => mf.feature === lineFeature);
        if (missionData) {
          this.selectedMission.set(missionData.mission);
          this.overlayVisible.set(true);

          // Apply selected styles to both line and icon
          lineFeature.setStyle(this.hoverStyle);

          // Find and style the corresponding start icon
          this.vectorSource.getFeatures().forEach(feature => {
            if (feature.get('linkedLine') === lineFeature) {
              feature.setStyle(this.startIconHoverStyle);
            }
          });

          this.selectedFeature = lineFeature;

          const geometry = lineFeature.getGeometry() as LineString;
          const coordinates = geometry.getCoordinates();
          this.overlay.setPosition([coordinates[0][0], coordinates[0][1]]);

          // Ensure the popup is not truncated - pan the map if needed
          // Wait for component render to get accurate popup dimensions
          requestAnimationFrame(() => {
            setTimeout(() => this.ensurePopupVisibility(), 50);
          });
        }
      } else {
        this.closeOverlay();
        this.selectedFeature = null;
      }
    });

    this.map.getView();
  }

  protected closeOverlay() {
    this.selectedMission.set(null);
    this.overlayVisible.set(false);
    this.overlay.setPosition(undefined);
  }

  private ensurePopupVisibility() {
    const popupElement = document.getElementById('mission-popup');
    if (!popupElement) return;

    const mapSize = this.map.getSize();
    if (!mapSize) {
      return;
    }

    const mapWidth = mapSize[0];
    const mapHeight = mapSize[1];

    const popupWidth = popupElement.offsetWidth;
    const popupHeight = popupElement.offsetHeight;

    const overlayPos = this.overlay.getPosition();
    if (!overlayPos) return;

    const pixel = this.map.getPixelFromCoordinate(overlayPos);
    if (!pixel) return;

    const [pixelX, pixelY] = pixel;

    // Popup is positioned above the clicked point (due to -translate-y-full)
    // We need to check if it fits without being cut off
    const SAFETY_MARGIN = 20;
    const popupLeft = pixelX - popupWidth / 2;
    const popupRight = pixelX + popupWidth / 2;
    const popupTop = pixelY - popupHeight - 15; // 15 is the offset from overlay + pointer height
    const popupBottom = pixelY + 15; // pointer height below the click point

    let panX = 0;
    let panY = 0;

    // Check horizontal overflow
    if (popupLeft < SAFETY_MARGIN) {
      panX = SAFETY_MARGIN - popupLeft;
    } else if (popupRight > mapWidth - SAFETY_MARGIN) {
      panX = -(popupRight - mapWidth + SAFETY_MARGIN);
    }

    // Check vertical overflow (top)
    if (popupTop < SAFETY_MARGIN) {
      panY = SAFETY_MARGIN - popupTop;
    }

    // Check vertical overflow (bottom)
    if (popupBottom > mapHeight - SAFETY_MARGIN) {
      panY = -(popupBottom - mapHeight + SAFETY_MARGIN);
    }

    // If panning is needed, animate the view
    if (panX !== 0 || panY !== 0) {
      const currentCenter = this.map.getView().getCenter();
      if (currentCenter) {
        const resolution = this.map.getView().getResolution();
        if (resolution) {
          const newCenter = [currentCenter[0] - panX * resolution, currentCenter[1] + panY * resolution];
          this.map.getView().animate({
            center: newCenter,
            duration: 250,
          });
        }
      }
    }
  }

  private addMissionsToMap() {
    if (!this.missions().length) return;

    this.vectorSource.clear();
    this.missionFeatures = [];

    this.missions().forEach(mission => {
      const startCoord = fromLonLat([mission.startPoint.longitude, mission.startPoint.latitude]);
      const endCoord = fromLonLat([mission.endPoint.longitude, mission.endPoint.latitude]);

      let line: Feature;
      let startIcon: Feature;
      if (mission.type === 'straight') {
        line = new Feature({
          geometry: new LineString([startCoord, endCoord]),
        });
        this.missionFeatures.push({ feature: line, mission });
        this.vectorSource.addFeature(line);
        startIcon = new Feature({
          geometry: new Point(startCoord),
        });
      } else {
        const radiusKm = turf.distance(
          turf.point([mission.startPoint.longitude, mission.startPoint.latitude]),
          turf.point([mission.endPoint.longitude, mission.endPoint.latitude])
        );
        const circleFeature = turf.circle([mission.startPoint.longitude, mission.startPoint.latitude], radiusKm, {
          steps: 64,
        });
        const coords = circleFeature.geometry.coordinates[0].map((coord: any) => fromLonLat(coord as [number, number]));
        line = new Feature({
          geometry: new LineString(coords),
        });
        this.missionFeatures.push({ feature: line, mission });
        this.vectorSource.addFeature(line);
        startIcon = new Feature({
          geometry: new Point(endCoord),
        });
      }

      startIcon.set('linkedLine', line); // Store reference to line
      startIcon.setStyle(this.startIconStyle);
      this.vectorSource.addFeature(startIcon);
    });

    const extent = this.vectorSource.getExtent();
    this.map.getView().fit(extent, {
      padding: [50, 50, 50, 50],
      duration: 1000,
    });
  }
}
