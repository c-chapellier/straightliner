import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';

export interface MissionFormData {
  title: string;
  description?: string;
  type: 'straight' | 'circle';
  startLatitude: number;
  startLongitude: number;
  endLatitude: number;
  endLongitude: number;
  gpxFile?: File;
  isGeodesic: boolean;
  missionDateStart?: string;
  missionDateEnd?: string;
  youtubeUrl?: string;
}

@Component({
  selector: 'app-mission-form',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './mission-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MissionFormComponent {
  private formBuilder = inject(FormBuilder);

  public mode = input.required<'create' | 'edit'>();
  public initialData = input<Partial<MissionFormData> | null>(null);
  public isLoading = input<boolean>(false);
  public error = input<string | null>(null);

  protected submitForm = output<MissionFormData>();
  protected delete = output();

  protected selectedFile: File | null = null;
  protected pageTitle = signal<string>('Upload New Mission');
  protected pageSubtitle = signal<string>('Create a new straight-line adventure');
  protected submitButtonText = signal<string>('Create Mission');

  private pointsAreDifferentValidator(control: AbstractControl): ValidationErrors | null {
    const startLat = control.get('startLatitude')?.value;
    const startLng = control.get('startLongitude')?.value;
    const endLat = control.get('endLatitude')?.value;
    const endLng = control.get('endLongitude')?.value;

    if (startLat && startLng && endLat && endLng) {
      const isSamePoint = Number(startLat) === Number(endLat) && Number(startLng) === Number(endLng);
      return isSamePoint ? { samePoints: true } : null;
    }

    return null;
  }

  protected missionForm: FormGroup = this.formBuilder.group(
    {
      title: ['', [Validators.required]],
      description: [''],
      type: ['straight'],
      startLatitude: ['', [Validators.required, Validators.min(-90), Validators.max(90)]],
      startLongitude: ['', [Validators.required, Validators.min(-180), Validators.max(180)]],
      endLatitude: ['', [Validators.required, Validators.min(-90), Validators.max(90)]],
      endLongitude: ['', [Validators.required, Validators.min(-180), Validators.max(180)]],
      isGeodesic: [true],
      missionDateStart: [''],
      missionDateEnd: [''],
      youtubeUrl: [''],
    },
    { validators: this.pointsAreDifferentValidator.bind(this) }
  );

  constructor() {
    effect(() => {
      if (this.mode() === 'create') {
        this.pageTitle.set('Upload New Mission');
        this.pageSubtitle.set('Create a new straight-line adventure');
        this.submitButtonText.set('Create Mission');
      } else {
        this.pageTitle.set('Edit Mission');
        this.pageSubtitle.set('Update mission details');
        this.submitButtonText.set('Update Mission');
      }

      const initialData = this.initialData();
      if (initialData !== null) {
        this.missionForm.patchValue({
          title: initialData.title || '',
          description: initialData.description || '',
          type: initialData.type || 'straight',
          startLatitude: initialData.startLatitude || '',
          startLongitude: initialData.startLongitude || '',
          endLatitude: initialData.endLatitude || '',
          endLongitude: initialData.endLongitude || '',
          isGeodesic: initialData.isGeodesic ?? true,
          missionDateStart: initialData.missionDateStart || '',
          missionDateEnd: initialData.missionDateEnd || '',
          youtubeUrl: initialData.youtubeUrl || '',
        });
      }
    });
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedFile = input.files[0];
    }
  }

  protected onSubmit(): void {
    if (!this.missionForm.valid) {
      return;
    }

    const formData: MissionFormData = {
      title: this.missionForm.get('title')?.value,
      description: this.missionForm.get('description')?.value || undefined,
      type: this.missionForm.get('type')?.value,
      startLatitude: Number(this.missionForm.get('startLatitude')?.value),
      startLongitude: Number(this.missionForm.get('startLongitude')?.value),
      endLatitude: Number(this.missionForm.get('endLatitude')?.value),
      endLongitude: Number(this.missionForm.get('endLongitude')?.value),
      gpxFile: this.selectedFile || undefined,
      isGeodesic: this.missionForm.get('isGeodesic')?.value ?? true,
      missionDateStart: this.missionForm.get('missionDateStart')?.value || undefined,
      missionDateEnd: this.missionForm.get('missionDateEnd')?.value || undefined,
      youtubeUrl: this.missionForm.get('youtubeUrl')?.value || undefined,
    };

    this.submitForm.emit(formData);
  }

  protected onDelete(): void {
    this.delete.emit();
  }
}
