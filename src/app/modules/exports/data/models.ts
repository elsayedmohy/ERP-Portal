import { ExportStatus } from '@shared/data/labels';

export interface ExportJob {
  id: string;
  year: number;
  status: ExportStatus;
  createdAt: string;
  completedAt: string | null;
  rowCount: number | null;
  /** In bytes. */
  fileSize: number | null;
  error: string | null;
}
