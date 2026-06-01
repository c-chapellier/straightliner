import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AgGridAngular } from 'ag-grid-angular';
import {
  CellStyleModule,
  ClientSideRowModelModule,
  ColDef,
  ColumnAutoSizeModule,
  DateFilterModule,
  GridApi,
  GridOptions,
  GridReadyEvent,
  ModuleRegistry,
  ValidationModule,
} from 'ag-grid-community';

ModuleRegistry.registerModules([
  ClientSideRowModelModule,
  ValidationModule,
  CellStyleModule,
  DateFilterModule,
  ColumnAutoSizeModule,
]);

export interface ColumnDefinition {
  key: string;
  label: string;
  type: 'string' | 'number' | 'date' | 'boolean';
  format?: (value: any) => string;
  showAvatar?: boolean;
  avatarUrlKey?: string;
}

export interface TableRow {
  [key: string]: any;
  id: string; // for routing
}

@Component({
  selector: 'app-sortable-table',
  standalone: true,
  imports: [CommonModule, AgGridAngular],
  templateUrl: './sortable-table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SortableTableComponent {
  private router = inject(Router);

  public columns = input.required<ColumnDefinition[]>();
  public data = input.required<TableRow[]>();
  public linkPrefix = input<string>(''); // e.g., '/mission' for missions
  public initialSortKey = input<string>('');
  public initialSortDirection = input<'asc' | 'desc'>('asc');

  protected rowClick = output<TableRow>();

  protected gridApi!: GridApi;
  protected columnDefs = signal<ColDef[]>([]);
  protected rowData = signal<any[]>([]);
  protected gridOptions = signal<GridOptions & { suppressAutoSize: boolean }>({
    suppressAutoSize: true,
  });

  constructor() {
    effect(() => {
      this.updateColumnDefs();
    });

    effect(() => {
      this.rowData.set(this.data());
    });
  }

  private updateColumnDefs() {
    const cols = this.columns().map(col => {
      const colDef: ColDef = {
        field: col.key,
        headerName: col.label,
      };

      if (col.type === 'date') {
        colDef.comparator = (valueA, valueB) => {
          if (!valueA) return -1;
          if (!valueB) return 1;
          const dateA = new Date(valueA).getTime();
          const dateB = new Date(valueB).getTime();
          return dateA - dateB;
        };
      }

      if (col.format) {
        colDef.valueFormatter = params => {
          const value = params.value;
          if (col.format) {
            return col.format(value);
          }
          return value;
        };
      }

      if (col.showAvatar) {
        colDef.cellRenderer = (params: any) => {
          const row = params.data;
          const name = row[col.key] || '';
          const avatarUrl = row[col.avatarUrlKey!];
          const userId = row['user.id'] || row.id;
          const initials = this.getInitials(name);
          return `
            <div class="flex items-center cursor-pointer" onclick="window.dispatchEvent(new CustomEvent('avatarClick', { detail: { userId: '${userId}' } }))">
              <div class="h-8 w-8 rounded-full bg-primary text-white flex items-center justify-center text-xs font-medium overflow-hidden flex-shrink-0 mr-3"
                   style="background-image: ${avatarUrl ? `url(${avatarUrl})` : 'none'}; background-size: cover; background-position: center;">
                ${!avatarUrl ? initials : ''}
              </div>
              <span>${name}</span>
            </div>
          `;
        };
        colDef.minWidth = 200;
      }

      return colDef;
    });

    this.columnDefs.set(cols);

    // Set initial sort
    if (this.initialSortKey()) {
      setTimeout(() => {
        if (this.gridApi) {
          this.gridApi.applyColumnState({
            state: [
              {
                colId: this.initialSortKey(),
                sort: this.initialSortDirection() === 'asc' ? 'asc' : 'desc',
              },
            ],
          });
        }
      });
    }
  }

  protected onGridReady(params: GridReadyEvent) {
    this.gridApi = params.api;

    // Auto-size columns to fit content
    this.gridApi.autoSizeColumns(this.columns().map(c => c.key));

    // Listen for avatar clicks
    window.addEventListener('avatarClick', (event: any) => {
      this.navigateToUser(event.detail.userId);
    });
  }

  protected onRowClicked(event: any) {
    const row = event.data;
    this.rowClick.emit(row);
    if (this.linkPrefix()) {
      this.router.navigate([this.linkPrefix(), row.id]);
    }
  }

  private getInitials(name: string): string {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }

  private navigateToUser(userId: string) {
    this.router.navigate(['/user', userId]);
  }
}
