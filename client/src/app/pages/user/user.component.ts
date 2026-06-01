import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, OnInit, signal, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CountryFlagComponent } from '../../components/country-flag/country-flag.component';
import { CountrySelectComponent } from '../../components/country-select/country-select.component';
import { MissionSummary } from '../../models/mission/mission-summary';
import { User, UserUpdateDTO } from '../../models/user.model';
import { AuthService } from '../../services/auth.service';
import { LoadingService } from '../../services/loading.service';
import { MissionService } from '../../services/mission.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-user',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule, CountrySelectComponent, CountryFlagComponent],
  templateUrl: './user.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserComponent implements OnInit {
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  private authService = inject(AuthService);
  private missionService = inject(MissionService);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private loadingService = inject(LoadingService);
  private notificationService = inject(NotificationService);

  protected user = signal<User | null>(null);
  protected recentMissions = signal<MissionSummary[]>([]);
  protected isAuthUser = signal<boolean>(false);
  protected isEditing = signal<boolean>(false);
  protected updateError = signal<string>('');
  protected isUpdating = signal<boolean>(false);
  protected selectedFile = signal<File | null>(null);
  protected previewUrl = signal<string | null>(null);

  protected profileForm: FormGroup = this.fb.group({
    profile_picture: [''],
    bio: [''],
    youtube_url: [''],
    country: [''],
  });

  protected passwordForm: FormGroup = this.fb.group({
    current_password: [''],
    new_password: [''],
    new_password_confirm: [''],
  });

  protected showPasswordForm = signal<boolean>(false);

  public ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (id !== null) {
      this.isAuthUser.set(false);
      this.loadUser(id);
    } else {
      this.isAuthUser.set(true);
      this.loadAuthUser();
    }
  }

  private loadAuthUser() {
    this.loadingService.setLoading(true, 'Loading user profile...');
    this.authService.loadAuthUser().subscribe({
      next: userDTO => {
        this.user.set(new User(userDTO!));
        this.loadUserMissions(this.user()!.id);
      },
      error: error => {
        console.error('Error loading user profile:', error);
        this.loadingService.setLoading(false);
      },
    });
  }

  private loadUser(userId: string) {
    this.loadingService.setLoading(true, 'Loading user profile...');
    this.authService.getUser(userId).subscribe({
      next: userDTO => {
        this.user.set(new User(userDTO!));
        if (userDTO !== null) {
          this.loadUserMissions(this.user()!.id);
        } else {
          this.loadingService.setLoading(false);
        }
      },
      error: error => {
        console.error('Error loading user profile:', error);
        this.loadingService.setLoading(false);
      },
    });
  }

  private loadUserMissions(userId: string) {
    this.missionService.getUserMissions(userId).subscribe({
      next: missions => {
        this.recentMissions.set(missions);
        this.loadingService.setLoading(false);
      },
      error: error => {
        console.error('Error fetching missions:', error);
        this.loadingService.setLoading(false);
      },
    });
  }

  protected getStatusClasses(status: string): string {
    // Adapt the status classes based on mission completion criteria
    // For now, we'll return a default style
    return 'bg-primary-lightest text-primary-dark';
  }

  protected startEditing(): void {
    const currentUser = this.user();

    if (currentUser !== null) {
      this.profileForm.patchValue({
        profile_picture: currentUser.profilePicture || '',
        bio: currentUser.bio || '',
        youtube_url: currentUser.youtubeUrl || '',
        country: currentUser.country || '',
      });

      // Keep the current profile picture URL for preview
      this.previewUrl.set(currentUser.profilePicture || null);
      this.isEditing.set(true);
    }
  }

  protected handleFileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      const file = input.files[0];
      // Only accept image files
      if (!file.type.startsWith('image/')) {
        this.updateError.set('Please select an image file.');
        return;
      }

      this.selectedFile.set(file);
      // Create a preview URL
      const reader = new FileReader();
      reader.onload = () => {
        this.previewUrl.set(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  }

  protected cancelEditing(): void {
    this.isEditing.set(false);
    this.updateError.set('');
    this.selectedFile.set(null);
    this.previewUrl.set(null);
  }

  protected saveProfile(): void {
    if (this.profileForm.invalid) return;

    this.isUpdating.set(true);
    this.updateError.set('');

    const profileData: UserUpdateDTO = {
      bio: this.profileForm.value.bio || null,
      profile_picture: this.previewUrl() || undefined,
      youtube_url: this.profileForm.value.youtube_url || undefined,
      country: this.profileForm.value.country || undefined,
    };

    this.authService.updateProfile(profileData).subscribe({
      next: user => {
        this.user.set(new User(user));
        this.isUpdating.set(false);
        this.isEditing.set(false);
        this.selectedFile.set(null);
        this.previewUrl.set(null);
      },
      error: error => {
        this.isUpdating.set(false);
        this.updateError.set('Failed to update profile. Please try again.');
        console.error('Error updating profile:', error);
      },
    });
  }

  protected triggerFileInput(): void {
    this.fileInput.nativeElement.click();
  }

  protected changePassword(): void {
    if (this.passwordForm.invalid) return;

    const newPassword = this.passwordForm.value.new_password;
    const confirmPassword = this.passwordForm.value.new_password_confirm;

    if (newPassword !== confirmPassword) {
      this.updateError.set('New passwords do not match.');
      return;
    }

    this.isUpdating.set(true);
    this.updateError.set('');

    const passwordData: UserUpdateDTO = {
      current_password: this.passwordForm.value.current_password,
      new_password: newPassword,
    };

    this.authService.updateProfile(passwordData).subscribe({
      next: user => {
        this.user.set(new User(user));
        this.isUpdating.set(false);
        this.showPasswordForm.set(false);
        this.passwordForm.reset();
        this.notificationService.success('Password changed successfully!');
      },
      error: error => {
        this.isUpdating.set(false);
        this.updateError.set(error?.error?.detail || 'Failed to change password. Please try again.');
        console.error('Error changing password:', error);
      },
    });
  }

  protected cancelPasswordChange(): void {
    this.showPasswordForm.set(false);
    this.passwordForm.reset();
    this.updateError.set('');
  }
}
