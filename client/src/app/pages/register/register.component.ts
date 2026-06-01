import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  AsyncValidatorFn,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, debounceTime, distinctUntilChanged, first, map, of, switchMap } from 'rxjs';
import { CountrySelectComponent } from '../../components/country-select/country-select.component';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, RouterLink, CountrySelectComponent],
  templateUrl: './register.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);

  protected registerForm: FormGroup = this.fb.group(
    {
      username: [
        '',
        [
          Validators.required,
          Validators.minLength(4),
          Validators.maxLength(20),
          Validators.pattern(/^[a-zA-Z][a-zA-Z0-9_]*$/),
        ],
        [this.usernameAsyncValidator()],
      ],
      email: ['', [Validators.required, Validators.email], [this.emailAsyncValidator()]],
      firstname: ['', [Validators.required, Validators.maxLength(50), Validators.pattern(/^[a-zA-ZÀ-ÖØ-öø-ÿ\s'-]+$/)]],
      lastname: ['', [Validators.required, Validators.maxLength(50), Validators.pattern(/^[a-zA-ZÀ-ÖØ-öø-ÿ\s'-]+$/)]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
      country: [''],
    },
    { validators: RegisterComponent.passwordMatchValidator }
  );
  protected isLoading = signal(false);
  protected errorMessage = signal('');
  protected usernameValidationPending = signal(false);
  protected emailValidationPending = signal(false);

  constructor() {
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/home']);
    }
  }

  static passwordMatchValidator(form: FormGroup) {
    const password = form.get('password')?.value;
    const confirmPassword = form.get('confirmPassword')?.value;

    return password === confirmPassword ? null : { passwordMismatch: true };
  }

  protected validationError(controlName: string): string | null {
    const control = this.registerForm.get(controlName);

    if (control?.touched) {
      const errors = Object.keys(control?.errors || {});
      return errors.length > 0 ? errors[0] : null;
    }

    return null;
  }

  protected onSubmit(): void {
    if (this.registerForm.invalid) {
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    const { confirmPassword, ...registrationData } = this.registerForm.value;

    this.authService.register(registrationData).subscribe({
      next: () => {
        this.isLoading.set(false);

        this.authService
          .login({
            username: registrationData.username,
            password: registrationData.password,
          })
          .subscribe({
            next: () => {
              this.router.navigate(['/home']);
            },
            error: error => {
              console.error('Auto-login error:', error);
              this.router.navigate(['/login']);
            },
          });
      },
      error: error => {
        this.isLoading.set(false);
        console.error('Registration error:', error);

        if (error.status === 400) {
          if (error.error.detail.includes('Username')) {
            this.errorMessage.set('Username already taken');
          } else if (error.error.detail.includes('Email')) {
            this.errorMessage.set('Email already registered');
          } else {
            this.errorMessage.set(error.error.detail);
          }
        } else {
          this.errorMessage.set('An error occurred. Please try again later.');
        }
      },
    });
  }

  private usernameAsyncValidator(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      if (!control.value) {
        return of(null);
      }

      this.usernameValidationPending.set(true);

      return of(control.value).pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(value => {
          return this.authService.checkUsernameAvailability(value).pipe(
            map(response => {
              this.usernameValidationPending.set(false);
              return response.available ? null : { usernameTaken: true };
            }),
            first()
          );
        })
      );
    };
  }

  private emailAsyncValidator(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      // If email is empty or not valid, don't perform the async validation
      if (!control.value || control.invalid) {
        this.emailValidationPending.set(false);
        return of(null);
      }

      this.emailValidationPending.set(true);

      return of(control.value).pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap(value => {
          return this.authService.checkEmailAvailability(value).pipe(
            map(response => {
              this.emailValidationPending.set(false);
              return response.available ? null : { emailTaken: true };
            }),
            first()
          );
        })
      );
    };
  }
}
