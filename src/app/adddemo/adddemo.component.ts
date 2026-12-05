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
import { AgeService } from 'ng-hpo-uikit';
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
    HpoAgeSelectorDialogComponent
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


  demoForm: FormGroup = this.initForm();

  ngOnInit(): void {
    const initial = this.initialData();
    if (initial) {
      this.demoForm.patchValue(initial);
    }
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
      comment: '',
    });
  }

  cancel(): void {
    this.cancelled.emit();
  }
}


