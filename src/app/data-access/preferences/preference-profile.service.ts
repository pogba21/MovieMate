import { Injectable, computed, inject } from '@angular/core';
import { RatingService } from '../ratings/rating.service';
import { buildPreferenceProfile } from './preference-profile';

@Injectable({ providedIn: 'root' })
export class PreferenceProfileService {
  private readonly ratingService = inject(RatingService);
  readonly profile = computed(() => buildPreferenceProfile(this.ratingService.ratings()));
}
