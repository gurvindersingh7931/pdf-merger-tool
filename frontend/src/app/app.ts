import { Component, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { trigger, state, style, transition, animate, keyframes } from '@angular/animations';

interface UploadedFile {
  id: string;
  originalName: string;
  pageCount: number;
  size: number;
  thumbnails?: PageThumbnail[];
}

interface PageThumbnail {
  pageNumber: number;
  thumbnail: string;
}

interface SelectedPage {
  fileId: string;
  pageNumber: number;
}

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

@Component({
  selector: 'app-root',
  imports: [CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  animations: [
    trigger('fadeInOut', [
      transition(':enter', [
        style({ opacity: 0 }),
        animate('300ms ease-in', style({ opacity: 1 }))
      ]),
      transition(':leave', [
        animate('300ms ease-out', style({ opacity: 0 }))
      ])
    ]),
    trigger('slideInUp', [
      transition(':enter', [
        style({ transform: 'translateY(20px)', opacity: 0 }),
        animate('400ms cubic-bezier(0.25, 0.8, 0.25, 1)', 
          style({ transform: 'translateY(0)', opacity: 1 }))
      ])
    ]),
    trigger('cardAnimation', [
      transition(':enter', [
        style({ transform: 'scale(0.9)', opacity: 0 }),
        animate('300ms cubic-bezier(0.25, 0.8, 0.25, 1)', 
          style({ transform: 'scale(1)', opacity: 1 }))
      ])
    ]),
    trigger('toastAnimation', [
      transition(':enter', [
        style({ transform: 'translateX(100%)', opacity: 0 }),
        animate('300ms cubic-bezier(0.25, 0.8, 0.25, 1)', 
          style({ transform: 'translateX(0)', opacity: 1 }))
      ]),
      transition(':leave', [
        animate('300ms cubic-bezier(0.25, 0.8, 0.25, 1)', 
          style({ transform: 'translateX(100%)', opacity: 0 }))
      ])
    ])
  ]
})
export class App {
  private http = inject(HttpClient);
  private baseUrl = 'http://localhost:3000/api';

  // Reactive state
  uploadedFiles = signal<UploadedFile[]>([]);
  selectedPages = signal<SelectedPage[]>([]);
  dragOver = signal(false);
  uploading = signal(false);
  uploadProgress = signal(0);
  merging = signal(false);
  mergeProgress = signal(0);
  mergeStatus = signal('');
  downloadUrl = signal<string | null>(null);
  toasts = signal<Toast[]>([]);
  showPreview = signal(false);

  // Computed properties
  hasSelectedPages = computed(() => this.selectedPages().length > 0);
  
  getSelectedPagesCount = computed(() => this.selectedPages().length);

  // Drag and drop handlers
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver.set(false);
    
    const files = event.dataTransfer?.files;
    if (files) {
      this.handleFiles(Array.from(files));
    }
  }

  onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.handleFiles(Array.from(input.files));
    }
  }

  private async handleFiles(files: File[]): Promise<void> {
    const pdfFiles = files.filter(file => file.type === 'application/pdf');
    
    if (pdfFiles.length === 0) {
      this.showToast('Please select PDF files only', 'error');
      return;
    }

    this.uploading.set(true);
    this.uploadProgress.set(0);

    const formData = new FormData();
    pdfFiles.forEach(file => {
      formData.append('pdfs', file);
    });

    try {
      this.http.post<{success: boolean, files: UploadedFile[]}>(`${this.baseUrl}/upload`, formData, {
        reportProgress: true,
        observe: 'events'
      }).subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            const progress = Math.round((event.loaded / event.total) * 100);
            this.uploadProgress.set(progress);
          } else if (event.type === HttpEventType.Response) {
            if (event.body?.success) {
              this.uploadedFiles.update(files => [...files, ...event.body!.files]);
              this.showToast(`${event.body.files.length} files uploaded successfully`, 'success');
              
              // Generate thumbnails for each file
              event.body.files.forEach(file => {
                this.generateThumbnails(file);
              });
            }
            this.uploading.set(false);
          }
        },
        error: (error) => {
          console.error('Upload error:', error);
          this.showToast('Upload failed. Please try again.', 'error');
          this.uploading.set(false);
        }
      });
    } catch (error) {
      console.error('Upload error:', error);
      this.showToast('Upload failed. Please try again.', 'error');
      this.uploading.set(false);
    }
  }

  private async generateThumbnails(file: UploadedFile): Promise<void> {
    try {
      const response = await this.http.get<{thumbnails: PageThumbnail[]}>(`${this.baseUrl}/thumbnails/${file.id}`).toPromise();
      
      if (response?.thumbnails) {
        this.uploadedFiles.update(files => 
          files.map(f => f.id === file.id ? {...f, thumbnails: response.thumbnails} : f)
        );
      }
    } catch (error) {
      console.error('Thumbnail generation error:', error);
      this.showToast(`Failed to generate thumbnails for ${file.originalName}`, 'error');
    }
  }

  removeFile(fileId: string): void {
    this.uploadedFiles.update(files => files.filter(f => f.id !== fileId));
    this.selectedPages.update(pages => pages.filter(p => p.fileId !== fileId));
    this.showToast('File removed', 'info');
  }

  togglePageSelection(fileId: string, pageNumber: number): void {
    this.selectedPages.update(pages => {
      const existingIndex = pages.findIndex(p => p.fileId === fileId && p.pageNumber === pageNumber);
      
      if (existingIndex >= 0) {
        return pages.filter((_, index) => index !== existingIndex);
      } else {
        return [...pages, { fileId, pageNumber }];
      }
    });
  }

  isPageSelected(fileId: string, pageNumber: number): boolean {
    return this.selectedPages().some(p => p.fileId === fileId && p.pageNumber === pageNumber);
  }

  getImageUrl(fileId: string, pageNumber: number): string {
    return `${this.baseUrl}/thumbnail-image/${fileId}/page.${pageNumber}.png`;
  }

  onThumbnailError(event: Event): void {
    const img = event.target as HTMLImageElement;
    console.log('Thumbnail error for URL:', img.src);
    
    // Create a simple placeholder without retry loop
    img.src = 'data:image/svg+xml,' + encodeURIComponent(`
      <svg width="200" height="280" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#667eea;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#764ba2;stop-opacity:1" />
          </linearGradient>
        </defs>
        <rect width="200" height="280" fill="url(#grad1)" rx="8"/>
        <rect x="20" y="20" width="160" height="200" fill="white" rx="4" opacity="0.9"/>
        <rect x="30" y="30" width="140" height="8" fill="#e2e8f0" rx="2"/>
        <rect x="30" y="45" width="120" height="6" fill="#e2e8f0" rx="2"/>
        <rect x="30" y="58" width="100" height="6" fill="#e2e8f0" rx="2"/>
        <rect x="30" y="71" width="130" height="6" fill="#e2e8f0" rx="2"/>
        <rect x="30" y="84" width="110" height="6" fill="#e2e8f0" rx="2"/>
        <text x="100" y="250" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="white">Page Preview</text>
      </svg>
    `);
  }

  togglePreview(): void {
    this.showPreview.update(show => !show);
  }

  getSelectedPagesInOrder(): SelectedPage[] {
    // Return selected pages in the order they were selected
    // This maintains the user's selection order for the merge
    return this.selectedPages();
  }

  getFileName(fileId: string): string {
    const file = this.uploadedFiles().find(f => f.id === fileId);
    return file ? file.originalName : 'Unknown file';
  }


  openReorderDialog(): void {
    this.showToast('Drag and drop reordering coming soon!', 'info');
  }

  async mergePDFs(): Promise<void> {
    if (this.selectedPages().length === 0) {
      this.showToast('Please select pages to merge', 'error');
      return;
    }

    this.merging.set(true);
    this.mergeProgress.set(0);
    this.mergeStatus.set('Preparing merge...');

    // Group selected pages by file
    const fileGroups = new Map<string, number[]>();
    
    this.selectedPages().forEach(page => {
      if (!fileGroups.has(page.fileId)) {
        fileGroups.set(page.fileId, []);
      }
      fileGroups.get(page.fileId)!.push(page.pageNumber);
    });

    const files = Array.from(fileGroups.entries()).map(([fileId, pages]) => ({
      fileId,
      pages: pages.sort((a, b) => a - b)
    }));

    try {
      this.mergeStatus.set('Merging PDFs...');
      this.mergeProgress.set(50);

      const response = await this.http.post<{success: boolean, downloadUrl: string}>(
        `${this.baseUrl}/merge`, 
        { files }
      ).toPromise();

      if (response?.success) {
        this.mergeProgress.set(100);
        this.mergeStatus.set('Merge completed!');
        // Ensure we have the full URL for download
        const fullDownloadUrl = response.downloadUrl.startsWith('http') 
          ? response.downloadUrl 
          : `http://localhost:3000${response.downloadUrl}`;
        console.log('Download URL:', fullDownloadUrl);
        this.downloadUrl.set(fullDownloadUrl);
        this.showToast('PDF merged successfully!', 'success');
      } else {
        throw new Error('Merge failed');
      }
    } catch (error) {
      console.error('Merge error:', error);
      this.showToast('Failed to merge PDFs. Please try again.', 'error');
    } finally {
      this.merging.set(false);
    }
  }

  startNewMerge(): void {
    this.uploadedFiles.set([]);
    this.selectedPages.set([]);
    this.downloadUrl.set(null);
    this.showPreview.set(false);
    this.showToast('Ready for new merge', 'info');
  }

  // Helper methods for template
  trackByFileId(index: number, file: UploadedFile): string {
    return file.id;
  }

  trackByPageNumber(index: number, thumb: PageThumbnail): number {
    return thumb.pageNumber;
  }

  trackByToastId(index: number, toast: Toast): string {
    return toast.id;
  }

  trackByPagePreview(index: number, page: SelectedPage): string {
    return `${page.fileId}-${page.pageNumber}`;
  }

  private showToast(message: string, type: Toast['type']): void {
    const toast: Toast = {
      id: Math.random().toString(36).substr(2, 9),
      message,
      type
    };

    this.toasts.update(toasts => [...toasts, toast]);

    // Auto remove after 5 seconds
    setTimeout(() => {
      this.removeToast(toast.id);
    }, 5000);
  }

  removeToast(id: string): void {
    this.toasts.update(toasts => toasts.filter(t => t.id !== id));
  }
}