import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ConfigService } from '../services/config.service';
import { DiseaseData } from '../../../libs/ui/src/lib/models/cohort_dto';
import { RouterModule } from '@angular/router';
import { SourcePmid } from '@workspace/ui';
import { QcIssueDomain, QcIssue, RepoQc } from '../models/repo_qc';
import { NotificationService } from 'ng-hpo-uikit';
import { HelpService } from '../services/help.service';
import { HelpButtonComponent } from 'ng-hpo-uikit';
import { CompareDialogComponent, CompareFiles } from '../util/comparewidget/compare-dialog.component';
import { ComparisonReport } from '../models/comparison';
import { open } from '@tauri-apps/plugin-dialog';
import { UpdateProgress, UpdateReport } from '../models/repo_qc';
import { QcStateService } from '../services/qc-state.service';

@Component({
  selector: 'app-status',
  templateUrl: './qc.component.html',
  styleUrls: ['./qc.component.scss'],
  standalone: true,
  imports: [CommonModule, RouterModule, HelpButtonComponent, CompareDialogComponent],
})
export class QcComponent implements OnInit {
  private configService = inject(ConfigService);
  private helpService = inject(HelpService);
  private notificationService = inject(NotificationService);
  copySuccess = signal(false);
  protected state = inject(QcStateService);



  ngOnInit(): void {
    this.helpService.setHelpContext('repo');
  }

  diseaseList!: DiseaseData[];
  pmidList: SourcePmid[] = [];
  showPmid = false;
  showJson = false;



  loading = this.state.loading;
  errorMessage = this.state.errorMessage;
  comparisonResult = this.state.comparisonResult;
  updating = this.state.updating;
  updateProgress = this.state.updateProgress;
  updateReport = this.state.updateReport;
  comparisonFiles = signal<CompareFiles | null>(null);

  get repoQc(): RepoQc | null {
    return this.state.repoQc();
  }
  set repoQc(value: RepoQc | null) {
    this.state.repoQc.set(value);
  }

  // A computed signal to quickly check if the files are identical
  isIdentical = computed(() => {
    const report = this.comparisonResult();
    if (!report) return false;

    return (
      report.idMatch &&
      report.addedHpo.length === 0 &&
      report.removedHpo.length === 0 &&
      report.addedVariants.length === 0 &&
      report.removedVariants.length === 0
    );
  });

  async fetchRepoQc(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      this.repoQc = await this.configService.fetchRepoQc();
      this.showOnly('repoQc');
    } catch (err: unknown) {
      this.notificationService.showError(
        `Could not load QC data: ${err instanceof Error ? err : String(err)}`,
      );
    } finally {
      this.loading.set(false);
    }
  }

  showCompareDialog = signal(false);

  openCompareDialog() {
    this.showCompareDialog.set(true);
  }

  onCompareRequested(files: CompareFiles) {
    this.comparisonFiles.set(files);
    this.runComparison();
    this.showCompareDialog.set(false);
  }

  onCompareCancelled() {
    this.showCompareDialog.set(false);
  }

  async runComparison() {
    const files = this.comparisonFiles();
    if (!files) return;

    this.loading.set(true);
    this.errorMessage.set(null);

    try {
      const report = await this.configService.compareTwoPhenopackets(files.path1, files.path2);
      this.showOnly('comparison');
      this.comparisonResult.set(report);
    } catch (err) {
      this.errorMessage.set('Failed to compare phenopackets.');
      this.notificationService.showError(`Failed to compare phenopackets: ${err}.`);
      this.comparisonResult.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  async copyReportToClipboard() {
    const report = this.comparisonResult();
    if (!report) return;
    try {
      const jsonString = JSON.stringify(report, null, 2);
      // Use the standard Web Clipboard API
      await navigator.clipboard.writeText(jsonString);
      this.copySuccess.set(true);
      setTimeout(() => this.copySuccess.set(false), 2000);
    } catch (err) {
      console.error('Failed to copy!', err);
    }
  }

  domainLabel(domain: QcIssueDomain): string {
    const labels: Record<QcIssueDomain, string> = {
      Cohort: 'Cohort',
      Ontology: 'Ontology',
      Parse: 'Parse',
      Annotation: 'Annotation',
      Message: 'General',
    };
    return labels[domain];
  }

  domainClass(domain: QcIssueDomain): string {
    const classes: Record<QcIssueDomain, string> = {
      Cohort: 'pill-cohort',
      Ontology: 'pill-ontology',
      Parse: 'pill-parse',
      Annotation: 'pill-annotation',
      Message: 'pill-message',
    };
    return classes[domain];
  }

  async updateAllPpkt(): Promise<void> {
    const dir = await open({ directory: true, multiple: false,
                            title: 'Select phenopacket-store notebooks directory' });
    if (!dir || typeof dir !== 'string') return;

    this.updating.set(true);
    this.updateProgress.set(null);
    const unlisten = await this.configService.onUpdateProgress((p) =>
      this.updateProgress.set(p));
    try {
      this.showOnly('update');
      this.updateReport.set(await this.configService.updateAllPpkt(dir));
    } catch (err) {
      this.notificationService.showError(`Update failed: ${err}`);
    } finally {
      unlisten();
      this.updating.set(false);
    }
  }

  /** Keep only one result panel visible at a time. */
  private showOnly(panel: 'repoQc' | 'comparison' | 'update'): void {
    if (panel !== 'repoQc') this.repoQc = null;
    if (panel !== 'comparison') this.comparisonResult.set(null);
    if (panel !== 'update') {
      this.updateReport.set(null);
      this.updateProgress.set(null);
    }
    this.errorMessage.set(null);
  }
}
