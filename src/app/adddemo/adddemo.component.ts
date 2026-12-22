// adddemo.component.ts
import { Component, computed, inject, input, OnInit, output, signal,viewChild } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  Validators,
  FormsModule,
  ReactiveFormsModule,
  AbstractControl,
} from '@angular/forms';
import { AgeService, HpoGestationalAgeInputComponent, HpoTermDuplet } from 'ng-hpo-uikit';
import { defaultDemographDto, DemographDto } from '../models/demograph_dto';
import { asciiValidator, IndividualCommentComponent } from '@workspace/ui';
import { IconComponent, HelpButtonComponent, HpoAgeSelectorDialogComponent } from 'ng-hpo-uikit';



@Component({
  selector: 'app-adddemo',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    HelpButtonComponent,
    IconComponent,
    IndividualCommentComponent,
    HpoAgeSelectorDialogComponent,
    HpoGestationalAgeInputComponent
],
  templateUrl: './adddemo.component.html',
  styleUrls: ['./adddemo.component.scss'],
})
export class AdddemoComponent implements OnInit {
  private fb = inject(FormBuilder);
  private ageService = inject(AgeService);
  private ageDlg = viewChild.required<HpoAgeSelectorDialogComponent>('ageDlg');
  initialData = input<DemographDto|null>(null);
  demoSubmitted = output<{ dto: DemographDto; hideDemo: boolean }>();
  cancelled = output<void>();

  readonly ageStrings = this.ageService.selectedTerms;
  deceasedOptions: string[] = ['yes', 'no', 'na'];
  sexOptions: string[] = ['M', 'F', 'O', 'U'];

  isCommentDialogOpen = signal<boolean>(false);
  existingComment = signal<string>('');
  activeAgeControl = signal<AbstractControl | null>(null);
  activeAgeString = computed(() => (this.activeAgeControl()?.value as string | null) ?? '');

  readonly causeOptions: HpoTermDuplet[] = [
    { hpoId: 'HP:0030449', hpoLabel: 'Therapeutic abortion' },
    { hpoId: 'HP:0003826', hpoLabel: 'Stillbirth' },
    { hpoId: 'HP:0005268', hpoLabel: 'Miscarriage' },
  ];


  demoForm: FormGroup = this.initForm();

  ngOnInit(): void {
    const initial = this.initialData();
    if (initial) {
      this.demoForm.patchValue(initial);
    }
    this.demoForm.get('deceased')!.valueChanges.subscribe(v => {
      if (v !== 'yes') this.demoForm.patchValue({ timeOfDeath: 'na', causeOfDeath: null });
    });
  }

  private initForm(): FormGroup {
    const dto = defaultDemographDto();

    return this.fb.group({
      individualId: [dto.individualId, [Validators.required, asciiValidator()]],
      ageOfOnset: [dto.ageOfOnset, [Validators.required, this.ageService.validator()]],
      ageAtLastEncounter: [
        dto.ageAtLastEncounter,
        [Validators.required, this.ageService.validator()],
      ],
      sex: [dto.sex, Validators.required],
      deceased: [dto.deceased, Validators.required],
      timeOfDeath: [dto.timeOfDeath, [Validators.required, this.ageService.validator()]],
      causeOfDeath: [dto.causeOfDeath],
      comment: [dto.comment, asciiValidator()],
    });
  }

  isAgeEmpty(controlName: string): boolean {
    const value = this.demoForm.get(controlName)?.value;
    // Accounts for empty strings, null, undefined, or explicit 'na' states
    return !value || value === '' || value === 'na';
  }

  openAgeWizard(controlName: string): void {
    const control = this.demoForm.get(controlName);
    if (control) {
      this.activeAgeControl.set(control);
      this.ageDlg().open();
    }
  }

  closeAgeWizard(): void {
    this.activeAgeControl.set(null);
  }

  onAgeWizardSaved(result: string): void {
    const control = this.activeAgeControl();
    if (control && result) {
      control.setValue(result);
      control.markAsDirty();
      control.markAsTouched();
    }
    this.closeAgeWizard();
  }

  openCommentDialog(): void {
    this.existingComment.set(this.demoForm.get('comment')?.value ?? '');
    this.isCommentDialogOpen.set(true);
  }

  closeCommentDialog(): void {
    this.isCommentDialogOpen.set(false);
  }

  onCommentSaved(updatedComment: string): void {
    this.existingComment.set(updatedComment);
    this.demoForm.patchValue({ comment: updatedComment });
    this.demoForm.get('comment')?.markAsDirty();
    this.closeCommentDialog();
  }

  submitDemo(hideDemographic: boolean): void {
    if (!this.demoForm.valid) return;

    this.demoSubmitted.emit({
      dto: this.demoForm.value as DemographDto,
      hideDemo: hideDemographic,
    });
  }

  reset(): void {
    this.demoForm.reset({
      individualId: '',
      ageOfOnset: 'na',
      ageAtLastEncounter: 'na',
      sex: null,
      deceased: null,
      timeOfDeath: 'na',
      causeOfDeath: null,
      comment: '',
    });
  }

  cancel(): void {
    this.cancelled.emit();
  }

  isDeceased(): boolean { return this.demoForm.get('deceased')?.value === 'yes'; }

  isCause(t: HpoTermDuplet): boolean {
    return this.demoForm.get('causeOfDeath')?.value?.hpoId === t.hpoId;
  }
  setCause(t: HpoTermDuplet | null): void {
    this.demoForm.patchValue({ causeOfDeath: t });
  }
  onTimeOfDeath(v: string | null): void {
    this.demoForm.patchValue({ timeOfDeath: v ?? 'na' });
  }
}


