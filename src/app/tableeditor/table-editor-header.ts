import { Component, inject, OnInit, signal, viewChild } from '@angular/core';
import { ConfigService } from '../services/config.service';
import { CohortDtoService } from '../services/cohort_dto_service';
import { DiseaseData } from '../../../libs/ui/src/lib/models/cohort_dto';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ColumnTableDto, ConfirmDialogData, EtlCellStatus, EtlDto, fromColumnDto, ConfirmDialogComponent } from '@workspace/ui';
import { EtlSessionService } from '../services/etl_session_service';
import { IconComponent, NotificationService } from 'ng-hpo-uikit';
import { defaultPmidDto, PmidDto } from '../models/pmid_dto';
import { PubmedComponent } from '../pubmed/pubmed.component';
import { Router } from '@angular/router';
import { HelpButtonComponent } from 'ng-hpo-uikit';
import { AppStatusService } from '../services/app_status_service';
import { emptyColumnIndices, emptyRowIndices } from '@workspace/ui';

export const RAW: EtlCellStatus = 'raw' as EtlCellStatus;
export const TRANSFORMED: EtlCellStatus = 'transformed' as EtlCellStatus;
export const ERROR: EtlCellStatus = 'error' as EtlCellStatus;

/**
 * Component for editing external Excel tables (e.g., supplemental files). The external tables are assumed to have lines or columns
 * that represent the attributes of an individual. The logic of the component is that the user transforms the tables one column
 * at a time.
 */
@Component({
  selector: 'app-table-editor-header',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, HelpButtonComponent, PubmedComponent, IconComponent, ConfirmDialogComponent],
  templateUrl: './table-editor-header.html',
  styleUrls: ['./table-editor-header.scss'],
})
export class TableEditorHeader implements OnInit {
  public statusService = inject(AppStatusService);
  private cohortService = inject(CohortDtoService);
  private configService = inject(ConfigService);
  private notificationService = inject(NotificationService);
  public etl_service = inject(EtlSessionService);
  diseaseDataSignal = signal<DiseaseData | null>(null);
  pmidForm: FormGroup;
  private fb = inject(FormBuilder);
  private router = inject(Router);
  readonly pubmedModal = viewChild.required(PubmedComponent);
  loadWarning = signal<ConfirmDialogData | null>(null);

  constructor() {
    this.pmidForm = this.fb.group({
      pmid: [defaultPmidDto()],
    });
  }

  ngOnInit(): void {
    this.importCohortDiseaseData();
  }

  importCohortDiseaseData(): void {
    const cohort = this.cohortService.getCohortData();
    if (cohort == null) {
      this.notificationService.showError('Could not initialize cohort/disease data');
      return;
    }
    if (cohort.cohortType != 'mendelian') {
      this.notificationService.showError(
        `External ETL only available for mendelian but you tried ${cohort.cohortType}`,
      );
      return;
    }
    if (cohort.diseaseList.length != 1) {
      this.notificationService.showError(
        `External ETL only available for mendelian but you had ${cohort.diseaseList.length} DiseaseData objects`,
      );
      return;
    }

    const mainDisease = cohort.diseaseList[0];
    const ddata: DiseaseData = {
      ...mainDisease,
      geneTranscriptList: mainDisease.geneTranscriptList.slice(0,1)
    };
    this.diseaseDataSignal.set(ddata);
    const gene = ddata.geneTranscriptList[0]?.geneSymbol ?? 'no gene';
    this.notificationService.showSuccess(`Imported cohort data (variants in the table will be validated against ${gene}).`);
  }

  /* Load an external Excel file (e.g., supplemental table from a publication).
   * We support column (individuals incolumns) or row (individuals iun rows) and normalize such that the
   * individuals are in rows. */
  async loadExcel(rowBased: boolean = false) {
    const diseaseData = this.diseaseDataSignal();
    if (!diseaseData) {
      this.notificationService.showError(
        'Could not retrieve disease data. Have you loaded a cohort?',
      );
      return;
    }
    try {
      const table: ColumnTableDto | null = rowBased
        ? await this.configService.loadExternalExcelRowBased()
        : await this.configService.loadExternalExcel();

      if (!table) {
        this.notificationService.showError('Could not retrieve external table');
        return;
      }
      const dto = fromColumnDto(table);
      this.etl_service.setEtlDto(dto);
      this.etl_service.setDisease(diseaseData);
      const emptyCols = emptyColumnIndices(table.columns);
      const emptyRows = emptyRowIndices(table.columns);
      if (emptyCols.length > 0 || emptyRows.length > 0) {
        this.loadWarning.set({
          title: 'Empty columns/rows in loaded file',
          message:
            `The file has ${emptyCols.length} empty column(s) and ${emptyRows.length} empty row(s). ` +
            `Empty columns are shown in light red. Delete them now?`,
          confirmText: 'Delete empty',
          cancelText: 'Keep',
        });
      }
    } catch (error) {
      this.notificationService.showError(`Could not retrieve external table: ${error}.`);
    }
  }

  onLoadWarningResult(del: boolean): void {
    this.loadWarning.set(null);
    if (!del) return;
    const dto = this.etl_service.etlDto();
    if (!dto) return;
    const colDrop = new Set(emptyColumnIndices(dto.table.columns));
    const kept = dto.table.columns.filter((_, i) => !colDrop.has(i));
    const rowDrop = new Set(emptyRowIndices(kept));
    this.etl_service.updateColumns(
      kept.map((c) => ({ ...c, values: c.values.filter((_, i) => !rowDrop.has(i)) })),
    );
  }

  /**
   * Save the current template data to file
   */
  async saveExternalTemplateJson(): Promise<void> {
    const etlDto = this.etl_service.etlDto();
    if (!etlDto) {
      this.notificationService.showError(
        'Could not save JSON because data table is not initialized',
      );
      return;
    }
    if (etlDto.disease == null) {
      this.notificationService.showError(
        'Could not save JSON because disease data is not initialized',
      );
      return;
    }
    if (etlDto.disease.geneTranscriptList.length == 0) {
      this.notificationService.showError('Empty geneTranscriptList');
      return;
    }
    if (etlDto.disease.geneTranscriptList.length === 0) {
      this.notificationService.showError('Attempt to save external template with empty geneTranscriptList.');
      return;
    }
    const gt = etlDto.disease.geneTranscriptList[0];
    if (gt == null) {
      this.notificationService.showError('geneTranscript. was null');
      return;
    }
    const validationError = this.etl_service.validateEtlDto(etlDto);
    if (validationError) {
      this.notificationService.showError(`Validation failed: ${validationError}`);
      return;
    }
    this.configService.saveJsonExternalTemplate(etlDto);
  }

  /**
   * Load a template data from file (usually this means we previously
   * saved an intermediate result and now want to continue work)
   */
  async loadExternalTemplateJson(): Promise<void> {
    try {
      const dto: EtlDto = await this.configService.loadJsonExternalTemplate();

      if (!dto) {
        this.notificationService.showError('Could not retrieve external template json');
        return;
      }

      this.etl_service.setEtlDto(dto);
      this.validateDiseaseContext(dto);
    } catch (error) {
      this.notificationService.showError(`Could not load external JSON template: ${error}.`);
    }
  }

  /**
   * Handles the edge-case validation between the loaded ETL data and the current session/cohort state.
   */
  private validateDiseaseContext(dto: EtlDto): void {
    const etlDiseaseId = dto.disease?.diseaseId;
    const previousCohort = this.cohortService.getCohortData();

    // Case 1: ETL file contains disease data
    if (etlDiseaseId) {
      const previousDiseaseId = previousCohort?.diseaseList?.[0]?.diseaseId;

      if (previousDiseaseId && previousDiseaseId !== etlDiseaseId) {
        this.notificationService.showError(
          `ETL disease ${etlDiseaseId} differs from current cohort disease ${previousDiseaseId}`,
        );
      }
      return;
    }

    // Case 2: ETL file is missing disease data
    const currentDisease = this.diseaseDataSignal();
    if (currentDisease) {
      this.notificationService.showWarning(
        `Using disease data from session ${currentDisease.diseaseLabel} (${currentDisease.diseaseId})`,
      );
    } else {
      this.notificationService.showWarning(
        'Missing disease data. Create the cohort and reload the ETL file',
      );
    }
  }

  /*
  private async selectPmid(): Promise<PmidDto | null> {
    const result = await this.pubmedModal().open();
    return result;
  }*/

  openPmid = signal(false);

  openPubmedDialog(): void {
    this.openPmid.set(true);
  }

  handleClosePmidDialog(dto: PmidDto | null): void {
    if (!dto) {
      this.notificationService.showError('Could not retrieve PMID');
      return;
    }
    const etlDto = this.etl_service.etlDto();
    if (!etlDto) {
      this.notificationService.showError('Could not retrieve cohort ETL DTO');
      return;
    }
    this.etl_service.setPmidData(dto);
  }

  /** Add the data from the external data to the current CohortData object. If there is no
   * current CohortData object, then initialize it. If there is an error in the ETL data, do nothing
   * except for showing the error.
   */
  async addToCohortData(): Promise<void> {
    const dto = this.etl_service.etlDto();
    if (dto == null) {
      this.notificationService.showError(
        'Could not create CohortData because etlDto was not initialized',
      );
      return;
    }
    const cohort_previous = this.cohortService.getCohortData();
    try {
      const cohort_dto_new = await this.configService.transformToCohortData(dto);
      // i.e., the previous cohort has patient data
      if (cohort_previous && cohort_previous.rows.length > 0) {
        const merged_cohort = await this.configService.mergeCohortData(
          cohort_previous,
          cohort_dto_new,
        );
        this.cohortService.setCohortData(merged_cohort);
      } else {
        // If we are creating a new cohort, the previous cohort will be empty (zero rows)
        // but it should still contain the cohort acronym
        if (cohort_previous?.cohortAcronym) {
          const acronym = cohort_previous.cohortAcronym ?? '';
          cohort_dto_new.cohortAcronym = acronym;
        }
        this.cohortService.setCohortData(cohort_dto_new);
      }
      this.etl_service.clearEtlDto();
      this.router.navigate(['/pttemplate']);
    } catch (err: unknown) {
      this.notificationService.showError(
        `addToCohortData-error-Could not create CohortData: ${err instanceof Error ? err.message : err}`,
      );
    }
  }
}
