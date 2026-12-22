import { Component, inject, Input, NgZone, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfigService } from '../services/config.service';
import { defaultStatusDto, StatusDto } from '../models/status_dto';
import { PubmedComponent } from '../pubmed/pubmed.component';
import { AdddemoComponent } from '../adddemo/adddemo.component';
import { AgeService } from 'ng-hpo-uikit';
import { TextAnnotationDto } from '../models/text_annotation_dto';
import {
  CohortData,
  ConfirmDialogComponent, ConfirmDialogData, toCellValue ,
  GeneVariantData,
  HpoTermData, HpoTermDuplet,
  IndividualData,
  VariantDto, VariantType
} from '@workspace/ui';
import { CohortDtoService } from '../services/cohort_dto_service';
import { AddVariantComponent, VariantKind } from '../addvariant/addvariant.component';
import { defaultDemographDto, DemographDto } from '../models/demograph_dto';
import { Router } from '@angular/router';
import { defaultPmidDto, PmidDto } from '../models/pmid_dto';
import { NotificationService } from 'ng-hpo-uikit';
import { signal, computed } from '@angular/core';
import { catchError, firstValueFrom, from, Observable, of, Subject } from 'rxjs';
import { AppStatusService } from '../services/app_status_service';
import {
  HelpButtonComponent,
  HierarchyMapItem,
  IconComponent,
  HpoTwostepData,
  OntologyMatch,
  PolishedHpoAnnotation,
  HpoSonographyDialogComponent, SonographyDialogData, sonographyDefaults
} from 'ng-hpo-uikit';
import { HpoDialogWrapperComponent } from '../util/hpo-dialog-wrapper/hpo-dialog-wrapper.component';
import { PmidService } from '../services/pmid_service';


/**
 * Component to add a single case using text mining and HPO autocompletion.
 */
@Component({
  selector: 'app-addcase',
  standalone: true,
  imports: [FormsModule, HelpButtonComponent, AdddemoComponent, PubmedComponent, IconComponent, ConfirmDialogComponent, HpoDialogWrapperComponent, AddVariantComponent,
          HpoSonographyDialogComponent],
  templateUrl: './addcase.component.html',
  styleUrl: './addcase.component.scss',
})
export class AddcaseComponent {
  @Input() annotations: TextAnnotationDto[] = [];
  private configService = inject(ConfigService);
  public ageService = inject(AgeService);
  private cohortService = inject(CohortDtoService);
  private pmidService = inject(PmidService);
  private router = inject(Router);
  private notificationService = inject(NotificationService);
  private ngZone = inject(NgZone);

  readonly pmidDto = signal<PmidDto>(defaultPmidDto());
  readonly demographData = signal<DemographDto>(defaultDemographDto());
  readonly hpoAnnotations = signal<HpoTermData[]>([]);
  readonly alleles = signal<VariantDto[]>([]);
  public statusService = inject(AppStatusService);

  public VariantKind = VariantKind;

  readonly pubmedModal = viewChild.required(PubmedComponent);

  pastedText = '';
  showTextArea = true;
  showDataEntryArea = false;
  showAgeEntryArea = true;
  showCollapsed = true;
  showAnnotationTable = false;
  showPopup = false;
  showHoverPopup = false;
  selectedAnnotation: TextAnnotationDto | null = null;

  readonly hpoInitialized = computed(() => this.statusService.state().hpoLoaded);

  /* Once we have annotations from the first step, show the second step! */
  readonly showTwoStepHpoButton = computed(() => this.hpoAnnotations().length === 0);

  selectionRange: Range | null = null;
  showDropdownMap: Record<string, boolean> = {};
  rightClickOptions: string[] = [];
  predefinedOptions: string[] = ['observed', 'excluded', 'na'];
  selectedOptions: string[] = []; //  selected radio button values
  customOptions: string[] = []; // manually entered custom options
  errorString: string | null = null;
  hasError = false;

  selectedText = '';
  popupX = 0;
  popupY = 0;
  uniqueAnnotatedTerms: string[] = [];

  backend_status: StatusDto = defaultStatusDto();

  /* used for autocomplete widget */
  hpoInputString = '';
  selectedHpoTerm: HpoTermDuplet | null = null;
  protected hierarchyCache = signal<Record<string, HierarchyMapItem>>({});

  readonly ageEntries = computed(() => this.ageService.selectedTerms());

  showSonography = signal(false);
  protected sonoData?: SonographyDialogData;

  demographicSummary = computed<string | null>(() => {
    const value = this.demographData(); // Angular automatically tracks this dependency
    if (!value?.individualId) {
      return null;
    }
    const details = [
      value.ageAtLastEncounter !== 'na' && `age: ${value.ageAtLastEncounter}`,
      value.ageOfOnset !== 'na' && `onset: ${value.ageOfOnset}`,
    ]
      .filter(Boolean)
      .join(', ');
    const sexLabels: Record<string, string> = {
      M: 'male',
      F: 'female',
      U: 'unknown sex',
      O: 'other sex',
    };
    const deceasedLabels: Record<string, string> = {
      yes: 'deceased',
      no: 'alive',
    };

    const humanReadableSex = sexLabels[value.sex] || 'unknown sex';
    let deceasedLab = deceasedLabels[value.deceased] || 'unknown vital status';
    if (value.deceased === 'yes') {
      const details = [
        value.causeOfDeath?.hpoLabel,
        value.timeOfDeath && value.timeOfDeath !== 'na' ? value.timeOfDeath : null,
      ].filter(Boolean).join(', ');
      deceasedLab = details ? `${deceasedLab} (${details})` : deceasedLab;
    }
    const baseInfo = [details && `${details}`, `${humanReadableSex}`, `${deceasedLab}`]
      .filter(Boolean)
      .join('; ');
    const mainSummary = `Individual: ${value.individualId} - ${baseInfo}`;
    return value.comment ? `${mainSummary} (${value.comment})` : mainSummary;
  });

    readonly pmidDisplay = computed(() => {
      const dto = this.pmidDto();
      if (!dto || dto.pmid.length < 7) {
        return "n/a";
      }
      const title = dto.title;
      const truncatedTitle = title.length > 55 ? title.slice(0, 50) + '...' : title;
      return `${truncatedTitle} (${dto.pmid})`;
    });

  /** This function is called when the user wants to finalize
   * the creation of a new Phenopacket row with all information
   * for one new case.
   */
  async submitNewRow(): Promise<void> {
    const pmid = this.pmidDto();
    const demo = this.demographData();
    const hpoAnn = this.hpoAnnotations();
    const allelesArr = this.alleles();
    if (!pmid.pmid) {
      this.notificationService.showError('Cannot submit new row without PMID');
      return;
    }
    if (!demo) {
      this.notificationService.showError(
        'Cannot submit row unless demographic information is initialized',
      );
      return;
    }
    // combine PMID and Demographic data DTOs to create an individual
    const individual_dto: IndividualData = {
      pmid: pmid.pmid,
      title: pmid.title,
      individualId: demo.individualId,
      comment: demo.comment,
      ageOfOnset: demo.ageOfOnset,
      ageAtLastEncounter: demo.ageAtLastEncounter,
      deceased: demo.deceased,
      timeOfDeath: demo.timeOfDeath,
      causeOfDeath: demo.causeOfDeath,
      sex: demo.sex,
    };
    const allele_keys: string[] = allelesArr.filter((a) => a.variantKey).map((a) => a.variantKey!);
    const cohort_dto = this.cohortService.getCohortData();
    if (cohort_dto != null) {
      try {
        const updated_dto: CohortData = await this.configService.addNewRowToCohort(
          individual_dto,
          hpoAnn,
          allele_keys,
          cohort_dto,
        );
        this.cohortService.setCohortData(updated_dto);
      } catch (error) {
        this.errorString = `Could not add new row: ${error instanceof Error ? error.message : JSON.stringify(error)}`;
        this.notificationService.showError(this.errorString);
      }
    } else {
      this.notificationService.showError('Attempt to add new row with null cohort_dto');
    }
    this.resetAllInputVars();
    /* After creating a new row, we jump to the template editor component. */
    await this.router.navigate(['/pttemplate']);
  }

  setError(errMsg: string): void {
    this.errorString = errMsg;
    this.hasError = true;
  }

  clearError(): void {
    this.errorString = '';
    this.hasError = false;
  }

  addCustomOption(index: number): void {
    const customValue = this.customOptions[index]?.trim();
    if (customValue && !this.predefinedOptions.includes(customValue)) {
      this.predefinedOptions.push(customValue);
      this.selectedOptions[index] = customValue;
    }
  }

  getObjectKeys(obj: Record<string, unknown> | null | undefined): string[] {
    return obj ? Object.keys(obj) : [];
  }

  resetWindow(): void {
    this.ngZone.run(() => {
      this.showTextArea = true;
    });
  }

  closePopup(): void {
    this.showPopup = false;
    this.selectedAnnotation = null;
  }

  openPopup(ann: TextAnnotationDto, event: MouseEvent): void {
    this.rightClickOptions = [...this.predefinedOptions, ...this.ageService.selectedTerms()];
    this.selectedAnnotation = ann;
    this.showPopup = true;
    // Get the clicked element's bounding box
    const target = event.target as HTMLElement;
    const rect = target.getBoundingClientRect();
    // Position relative to the page
    this.popupX = rect.left + window.scrollX;
    this.popupY = rect.bottom + window.scrollY;
  }
  toggleObserved(annot: TextAnnotationDto | null): void {
    if (annot == null) {
      return;
    }
    annot.isObserved = !annot.isObserved;
  }

  /* This is called by the button to submit the annotations obtained by fenominal text mining
    of an input text. */
  submitAnnotations(): void {
    this.rightClickOptions = [...this.predefinedOptions, ...this.ageService.selectedTerms()];
    this.showAnnotationTable = true;
    this.showCollapsed = false;
    this.showTextArea = false;
  }

  /* About half of the TextAnnotationDto objects represent the text between the fenominal hits
    Here, we get a list of the fenominal hits (representing the HPO terms) for display in the table */
  getFenominalAnnotations(): TextAnnotationDto[] {
    return this.annotations.filter((a) => a.isFenominalHit);
  }

  /* Remove an annotation from the HTML table. */
  deleteAnnotation(index: number): void {
    this.annotations.splice(index, 1);
  }

  updateOnset(annotation: TextAnnotationDto, newValue: string): void {
    annotation.onsetString = newValue;
  }


  showVariantEditor = signal(false);
  variantEditorData = signal<VariantKind | null>(null);


openVariantEditor(varKind: VariantKind): void {
  this.variantEditorData.set(varKind); //= { rowId: /* whatever rowId this dialog is scoped to */, kind: varKind };
  this.showVariantEditor.set(true);
}

onVariantEditorResult(result: VariantDto | undefined): void {
  this.showVariantEditor.set(false);
  if (!result) return;

  const { variantKey, count: alleleCount, isValidated } = result;
  if (variantKey == null) {
    this.notificationService.showError('Could not retrieve variantKey');
    return;
  }
  if (!isValidated) {
    this.notificationService.showError('Variant could not be validated');
    return;
  }
  const typeMapping: Record<VariantKind, string> = {
    [VariantKind.HGVS]: 'HGVS',
    [VariantKind.SV]: 'SV',
    [VariantKind.INTERGENIC]: 'INTERGENICHGVS',
  };
  const variantType = this.variantEditorData();
  if (!variantType) {
    return this.notificationService.showError(`Could not identify variant kind ${variantType}`);
  }
  const dto: VariantDto = {
    ...result,
    variantType: variantType as VariantType,
    transcript: variantType === 'INTERGENIC' ? '' : result.transcript,
    isValidated: false,
  };

  const entriesToAdd = alleleCount === 2 ? [dto, dto] : [dto];
  this.alleles.update((current) => [...current, ...entriesToAdd]);
}

/*
  openVariantEditorOLD(varKind: VariantKind): void {
    const dialogRef = this.dialog.open(AddVariantComponent, {
      data: { kind: varKind },
      width: '600px',
    });

    dialogRef.afterClosed().subscribe((result: VariantDto | undefined) => {
      if (!result) return;
      const { variantKey, count: alleleCount, isValidated } = result;
      if (variantKey == null) {
        this.notificationService.showError('Could not retrieve variantKey');
        return;
      }
      if (!isValidated) {
        this.notificationService.showError('Variant could not be validated');
        return;
      }
      const typeMapping: Record<VariantKind, string> = {
        [VariantKind.HGVS]: 'HGVS',
        [VariantKind.SV]: 'SV',
        [VariantKind.INTERGENIC]: 'INTERGENICHGVS',
      };
      const variantType = typeMapping[varKind];
      if (!variantType) {
        return this.notificationService.showError(`Could not identify variant kind ${varKind}`);
      }
      const dto: VariantDto = {
        ...result,
        variantType: variantType as VariantType,
        transcript: variantType === 'INTERGENIC' ? '' : result.transcript,
        isValidated: false,
      };

      const entriesToAdd = alleleCount === 2 ? [dto, dto] : [dto];
      this.alleles.update((current) => [...current, ...entriesToAdd]);
    });
  }
*/
  removeAllele(allele: VariantDto): void {
    this.alleles.update((list) => list.filter((a) => a !== allele));
  }

  createGeneVariantBundleDto(): GeneVariantData | null {
    if (this.alleles.length == 0) {
      this.notificationService.showError('allele 1 was null, cannot create GeneVariant bundle');
      return null; // need at least allele1 to move forward
    }
    const allele1 = this.alleles()[0];
    let allele2_string = 'na';
    if (this.alleles.length == 2) {
      allele2_string = this.alleles()[1].variantString;
    }
    return {
      hgncId: allele1.hgncId,
      geneSymbol: allele1.geneSymbol,
      transcript: allele1.transcript || 'na',
      allele1: allele1.variantString,
      allele2: allele2_string,
      variantComment: '',
    };
  }

  resetAllInputVars(): void {
    this.resetWindow();
    this.alleles.set([]);
    this.annotations = [];
    this.hpoAnnotations.set([]);
    this.demographData.set(defaultDemographDto());
    this.pmidDto.set(defaultPmidDto());
  }

  openPmid = signal(false);
  pmidDialogInitialData = signal<PmidDto | null>(null);

  openPubmedDialog(): void {
    this.pmidDialogInitialData.set(this.pmidDto());
    this.openPmid.set(true);
  }

  handleClosePmidDialog(result: PmidDto | null): void {
    this.openPmid.set(false);
    if (!result) return;

    const pmid = result.pmid;

    if (this.cohortService.pmidExists(pmid)) {
      this.confirmDuplicatePmid(pmid).then((confirmed) => {
        if (!confirmed) {
          this.notificationService.showWarning('Cancelled adding duplicate PMID.');
          this.pmidDto.set(defaultPmidDto());
          return;
        }
        this.notificationService.showWarning(`Continuing with duplicate PMID ${pmid}`);
        this.pmidDto.set(result);
      });
      return;
    } else {
      this.pmidService.addPmid(result);
    }
    this.pmidDto.set(result);
  }


confirmDialogData = signal<ConfirmDialogData | undefined>(undefined);
private confirmResult$ = new Subject<boolean>();

onConfirmDialogResult(confirmed: boolean): void {
  this.confirmDialogData.set(undefined); // triggers @if to remove it from DOM
  this.confirmResult$.next(confirmed);
}

  private async confirmDuplicatePmid(pmid: string): Promise<boolean> {
      this.confirmDialogData.set({
      title: 'Duplicate PMID',
      message: `${pmid} is already in the database. Continue anyway?`,
      confirmText: 'Continue',
      cancelText: 'Cancel',
      helpTitle: 'PMID Management',
      helpLines: [
        'Duplicate entries should be avoided!.',
        'Only one entry per PMID/individual is allowed.',
        '<strong>Proceed only</strong> if you are sure this PMID/individual has not been previously entered.',
      ],
    });

    return firstValueFrom(this.confirmResult$);
  }

  resetPmidDto(): void {
    this.pmidDto.set(defaultPmidDto());
  }

  showHpoTwoStepDialog = signal(false);
  protected hpoDialogData?: HpoTwostepData;

  openHpoTwoStepDialog(): void {
    this.hpoDialogData = {
      mineTextProvider: (text: string) => this.configService.mineClinicalText(text),
      autocompleteProvider: (query: string) => this.performHpoAutocomplete(query),
      hierarchyProvider: (termId: string) => this.fetchHpoHierarchy(termId),
      availableModifiers: () => this.configService.getModifiers(),
    };
    this.showHpoTwoStepDialog.set(true);
  }

  onHpoDialogResult(polishedAnnotations?: PolishedHpoAnnotation[]): void {
    this.showHpoTwoStepDialog.set(false);
    if (polishedAnnotations) {
      const hpoTermDataList: HpoTermData[] = polishedAnnotations.map((pa) => {
        const htd: HpoTermData = {
          termDuplet: { hpoLabel: pa.label, hpoId: pa.termId },
          entry: toCellValue(pa),
        };
        return htd;
      });
      this.hpoAnnotations.set(hpoTermDataList);
    }
  }

  resetAnnotations(): void {
    this.hpoAnnotations.set([]);
  }


  isDemoDialogOpen = signal<boolean>(false);

  openAddDemoDialog(): void {
    this.isDemoDialogOpen.set(true);
  }

  closeAddDemoDialog(): void {
    this.isDemoDialogOpen.set(false);
  }

  onDemoFormSubmitted(result: { dto: DemographDto; hideDemo: boolean }): void {
    if (result?.dto) {
      this.demographData.set(result.dto);
      this.showAgeEntryArea = !result.hideDemo;
      this.closeAddDemoDialog();
    } else {
      this.notificationService.showError('Could not get demographic data');
    }
  }

  /** Do we have all of the information needed to submit a row? */
  readonly canSubmitRow = computed(
    () =>
      !!(
        this.pmidDto().pmid &&
        this.demographData() &&
        this.hpoAnnotations().length > 0 &&
        this.alleles().length > 0
      ),
  );

  /* Show the HPO terms retrieved from text mining */
  getEntryLabel(annot: HpoTermData): string {
    const entry = annot.entry;
    const label = annot.termDuplet.hpoLabel;
    switch (entry.type) {
      case 'Observed':
        return `${label}: Observed`;
      case 'Excluded':
        return `${label}: Excluded`;
      case 'OnsetAge':
        return `${label}: ${entry.data}`; // the actual age string
      default:
        return label; // should never get here, actually.
    }
  }

  performHpoAutocomplete = (query: string): Observable<OntologyMatch[]> => {
    return from(this.configService.performHpoAutocomplete(query)).pipe(
      catchError((err) => {
        this.notificationService.showError(String(err));
        return of([]);
      }),
    );
  };

  fetchHpoHierarchy = (termId: string): Promise<HierarchyMapItem> => {
    const cached = this.hierarchyCache()[termId];
    if (cached) {
      return Promise.resolve(cached);
    }
    return this.configService.getHpoParentAndChildrenTerms(termId).then((data) => {
      this.hierarchyCache.update((cache) => ({ ...cache, [termId]: data }));
      return data;
    });
  };

  openSonographyDialog(): void {
    this.sonoData = {
      entities: sonographyDefaults(),
      ageForExcluded: false,        // toCellValue cannot store it (see above)
    };
    this.showSonography.set(true);
  }

  onSonographyResult(anns?: PolishedHpoAnnotation[]): void {
    this.showSonography.set(false);
    if (!anns) return;                       // cancelled
    const merged = this.mergeByTerm(anns);
    const incoming: HpoTermData[] = merged.map(pa => ({
      termDuplet: { hpoLabel: pa.label, hpoId: pa.termId },
      entry: toCellValue(pa),
    }));
    // add to existing annotations instead of replacing them, skipping terms already present
    this.hpoAnnotations.update(cur => {
      const have = new Set(cur.map(a => a.termDuplet.hpoId));
      return [...cur, ...incoming.filter(a => !have.has(a.termDuplet.hpoId))];
    });
  }

  /** One annotation per term: observed beats excluded; among observed, the earliest age wins. */
  private mergeByTerm(anns: PolishedHpoAnnotation[]): PolishedHpoAnnotation[] {
    const days = (s?: string) => {
      const p = s ? this.ageService.parseGestationalAge(s) : null;
      return p ? p.weeks * 7 + p.days : Infinity;
    };
    const best = new Map<string, PolishedHpoAnnotation>();
    for (const a of anns) {
      const prev = best.get(a.termId);
      if (!prev || (prev.excluded && !a.excluded) ||
          (prev.excluded === a.excluded && days(a.onsetString) < days(prev.onsetString))) {
        best.set(a.termId, a);
      }
    }
    return [...best.values()];
  }
}
