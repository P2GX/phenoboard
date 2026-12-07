import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';

export interface VariantProblem {
  row: number;       // 1-based row number in the table
  original: string;  // the variant string as entered
  error: string;     // message from the validator
}

@Component({
  selector: 'app-variant-problems-dialog',
  standalone: true,
  template: `
    <dialog #dlg (close)="closed.emit()" class="vp-dialog">
      <h2>{{ problems().length }} of {{ total() }} variants could not be validated</h2>
      <div class="vp-scroll">
        <table>
          <thead><tr><th>Row</th><th>Variant</th><th>Problem</th></tr></thead>
          <tbody>
            @for (p of problems(); track p.row) {
              <tr>
                <td>{{ p.row }}</td>
                <td class="vp-mono">{{ p.original }}</td>
                <td>{{ p.error }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <footer><button type="button" (click)="dlg.close()">Close</button></footer>
    </dialog>
  `,
  styles: [`
    .vp-dialog { max-width: 900px; width: 90vw; border: 1px solid #ccc; border-radius: 8px; padding: 1rem 1.25rem; }
    .vp-scroll { max-height: 55vh; overflow: auto; margin: 0.75rem 0; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td { text-align: left; padding: 0.35rem 0.5rem; border-bottom: 1px solid #eee; vertical-align: top; }
    .vp-mono { font-family: monospace; word-break: break-all; }
    footer { text-align: right; }
  `],
})
export class VariantProblemsDialogComponent {
  problems = input.required<VariantProblem[]>();
  total = input.required<number>();
  closed = output<void>();
  private dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  constructor() {
    afterNextRender(() => this.dlg().nativeElement.showModal());
  }
}