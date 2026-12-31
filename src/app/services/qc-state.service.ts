import { computed, Injectable, signal } from '@angular/core';
import { RepoQc, UpdateProgress, UpdateReport } from '../models/repo_qc';
import { ComparisonReport } from '../models/comparison';

/** Holds the results of the Q/C page so that they survive navigation. */
@Injectable({ providedIn: 'root' })
export class QcStateService {
  readonly repoQc = signal<RepoQc | null>(null);
  readonly comparisonResult = signal<ComparisonReport | null>(null);
  readonly updateReport = signal<UpdateReport | null>(null);
  readonly updateProgress = signal<UpdateProgress | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly loading = signal(false);
  readonly updating = signal(false);

  readonly busy = computed(() => this.loading() || this.updating());
  readonly hasResults = computed(
    () => !!(this.repoQc() || this.comparisonResult() || this.updateReport() || this.errorMessage()),
  );

  clear(): void {
    this.repoQc.set(null);
    this.comparisonResult.set(null);
    this.updateReport.set(null);
    this.updateProgress.set(null);
    this.errorMessage.set(null);
  }
}