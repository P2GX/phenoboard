import { Component, ElementRef, afterNextRender, input, output, viewChild, inject, OnInit, computed } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { IndividualData } from '../../../libs/ui/src/lib/models/cohort_dto';
import { AgeService, HpoAgeSelectorDialogComponent, HpoTermDuplet } from 'ng-hpo-uikit';
import { signal } from '@angular/core';

@Component({
  selector: 'app-individual-edit',
  standalone: true,
  imports: [ReactiveFormsModule, HpoAgeSelectorDialogComponent],
  templateUrl: './individual_edit.component.html',
  styleUrl: './individual_edit.component.scss',
})
export class IndividualEditComponent implements OnInit{
  data = input.required<IndividualData>();
  saved = output<IndividualData | null>();

  private fb = inject(FormBuilder);
  public ageInputService = inject(AgeService);

  private dialogEl = viewChild.required<ElementRef<HTMLDialogElement>>('nativeDialog');
  private emitted = false;

  readonly causeOptions: HpoTermDuplet[] = [
    { hpoId: 'HP:0030449', hpoLabel: 'Therapeutic abortion' },
    { hpoId: 'HP:0003826', hpoLabel: 'Stillbirth' },
    { hpoId: 'HP:0005268', hpoLabel: 'Miscarriage' },
  ];
  compareCause = (a: HpoTermDuplet | null, b: HpoTermDuplet | null) => a?.hpoId === b?.hpoId;

  readonly ageFields = [
    { key: 'ageOfOnset', label: 'Onset' },
    { key: 'ageAtLastEncounter', label: 'Last encounter' },
    { key: 'timeOfDeath', label: 'Age at death' },
  ];

  form!: FormGroup;

  constructor() {
    afterNextRender(() => {
      this.dialogEl().nativeElement.showModal();
    });
  }

  ngOnInit() {
    const d = this.data();
    this.form = this.fb.group({
      pmid: [d.pmid, Validators.required],
      title: [d.title, Validators.required],
      individualId: [d.individualId, Validators.required],
      comment: [d.comment],
      ageOfOnset: [d.ageOfOnset, [Validators.required, this.ageInputService.validator()]],
      ageAtLastEncounter: [
        d.ageAtLastEncounter,
        [Validators.required, this.ageInputService.validator()],
      ],
      deceased: [d.deceased, Validators.required],
      timeOfDeath: [d.timeOfDeath ?? 'na', [Validators.required, this.ageInputService.validator()]],
      causeOfDeath: [d.causeOfDeath ?? null],
      sex: [d.sex, Validators.required],
    });

    const v = this.form.get('individualId')?.value;
    if (typeof v === 'string' && v !== v.trim()) {
      this.form.get('individualId')?.setValue(v.trim(), { emitEvent: false });
    }

    this.form.get('deceased')!.valueChanges.subscribe(v => {
      if (v !== 'yes') this.form.patchValue({ timeOfDeath: 'na', causeOfDeath: null });
    });

  }


  save(): void {
    if (this.form.valid) {
      this.close(this.form.value);
    }
  }

  cancel(): void {
    this.close(null);
  }

  get isDeceased(): boolean { return this.form.get('deceased')?.value === 'yes'; }

  private close(result: IndividualData | null): void {
    // stash result so onNativeClose (which fires for every close path) can find it
    this.pendingResult = result;
    this.dialogEl().nativeElement.close();
  }

  private pendingResult: IndividualData | null = null;

  /** Fires for button-triggered close AND Escape/native close alike. */
  onNativeClose(): void {
    if (this.emitted) return;
    this.emitted = true;
    this.saved.emit(this.pendingResult);
  }

  private ageDlg = viewChild.required<HpoAgeSelectorDialogComponent>('ageDlg');
  /** Which age control the age dialog is currently editing. */
  private activeAgeKey = signal<string | null>(null);
  activeAgeString = computed(() => {
    const k = this.activeAgeKey();
    return k ? (this.form.get(k)?.value as string) ?? '' : '';
  });

  ageValue(key: string): string {
    return this.form.get(key)?.value ?? 'na';
  }

  hasAge(key: string): boolean {
    const v = this.ageValue(key);
    return !!v && v !== 'na';
  }

  openAge(key: string): void {
    this.activeAgeKey.set(key);
    this.ageDlg().open();
  }
  onAgeChosen(age: string): void {
    const key = this.activeAgeKey();
    if (key && age) {
      const c = this.form.get(key)!;
      c.setValue(age);
      c.markAsDirty();
    }
    this.activeAgeKey.set(null);
  }
  onAgeDismissed(): void { this.activeAgeKey.set(null); }

  clearAge(key: string): void {
    this.form.get(key)?.setValue('na');
    this.form.get(key)?.markAsDirty();
  }
}