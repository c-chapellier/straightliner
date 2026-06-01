import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { getCountryFlag, getCountryName } from '../../models/countries';

@Component({
  selector: 'app-country-flag',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './country-flag.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountryFlagComponent {
  countryCode = input.required<string>();

  protected getCountryFlag = getCountryFlag;
  protected getCountryName = getCountryName;
}
