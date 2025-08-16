import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  QueryList,
  ViewChild,
  ViewChildren,
} from '@angular/core';
import { Platform } from '@ionic/angular';

interface VideoMem {
  src: string;
  poster?: string;
  label?: string;
  createdAt: number | Date;
}

@Component({
  selector: 'app-video-memories',
  templateUrl: './video-memories.page.html',
  styleUrls: ['./video-memories.page.scss'],
  standalone: false,
})
export class VideoMemoriesPage implements AfterViewInit {
  @ViewChild('cameraInput') cameraInput!: ElementRef<HTMLInputElement>;
  @ViewChild('galleryInput') galleryInput!: ElementRef<HTMLInputElement>;
  @ViewChild('reels') reelsEl?: ElementRef<HTMLElement>;
  @ViewChildren('vidRef') vidRefs!: QueryList<ElementRef<HTMLVideoElement>>;

  /** If you have a global Patient Mode, wire it here instead */
  isPatientMode = false;

  /** Video list (newest at index 0). Start empty or seed with samples */
  videos: VideoMem[] = [
    // Example seed (optional):
    // { src: 'assets/sample.mp4', poster: 'assets/sample.jpg', label: 'Beach Day', createdAt: Date.now() },
  ];

  /** Per-index playback progress */
  progress: Array<{ current: number; duration: number }> = [];

  constructor(
    private plt: Platform,
    private cdr: ChangeDetectorRef
  ) {}

  ngAfterViewInit(): void {
    // Initialize progress array for any preloaded videos
    this.progress = this.videos.map(() => ({ current: 0, duration: 0 }));

    // Ensure each video is muted for mobile autoplay rules
    this.vidRefs.forEach((ref) => {
      const v = ref.nativeElement;
      v.muted = true;
    });
  }

  /** HTML <video> helpers */
  private getVideo(i: number): HTMLVideoElement | null {
    const ref = this.vidRefs?.get(i);
    return ref?.nativeElement ?? null;
  }
  private ensureProgressIndex(i: number) {
    if (!this.progress[i]) {
      this.progress[i] = { current: 0, duration: 0 };
    }
  }

  /** Template event handlers */
  onLoadedMeta(i: number) {
    const v = this.getVideo(i);
    if (!v) return;
    const dur = isFinite(v.duration) ? v.duration : 0;
    this.ensureProgressIndex(i);
    this.progress[i].duration = dur > 0 ? dur : 0;
  }

  onTimeUpdate(i: number) {
    const v = this.getVideo(i);
    if (!v) return;
    this.ensureProgressIndex(i);
    this.progress[i].current = v.currentTime || 0;
    if (!this.progress[i].duration && isFinite(v.duration)) {
      this.progress[i].duration = v.duration || 0;
    }
  }

  onSeek(ev: CustomEvent, i: number) {
    const value = (ev.detail as any).value ?? 0;
    const v = this.getVideo(i);
    if (!v) return;
    v.currentTime = Number(value) || 0;
  }

  onVideoTap(i: number) {
    const v = this.getVideo(i);
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }

  isPlaying(i: number): boolean {
    const v = this.getVideo(i);
    return !!v && !v.paused && !v.ended && v.currentTime > 0;
  }

  formatTime(sec: number): string {
    if (!sec || !isFinite(sec)) return '0:00';
    const s = Math.floor(sec % 60).toString().padStart(2, '0');
    const m = Math.floor(sec / 60);
    return `${m}:${s}`;
  }

  /** Add menu trigger (you can replace with ActionSheet if desired) */
  openAddMenu() {
    // By default, open gallery picker. Change to cameraInput if preferred.
    this.galleryInput?.nativeElement.click();
  }

  /** File picker handler: put newest on top, refresh view, scroll to top, autoplay */
  onFilePicked(event: Event, source: 'camera' | 'gallery') {
    const input = event.target as HTMLInputElement;
    if (!input.files || !input.files.length) return;

    const file = input.files[0];
    const url = URL.createObjectURL(file);
    const label = file.name?.replace(/\.[^.]+$/, '') || 'Video memory';
    const createdAt = Date.now();

    // 1) Put newest on top
    this.videos.unshift({ src: url, label, createdAt });
    // 2) Prepare progress slot for the new video
    this.progress.unshift({ current: 0, duration: 0 });

    // 3) Trigger change detection so the DOM updates immediately
    this.cdr.detectChanges();

    // 4) Scroll to top to reveal the newly added video
    this.reelsEl?.nativeElement?.scrollTo({ top: 0, behavior: 'smooth' });

    // 5) Optionally autoplay the newly added first video after it's in the DOM
    setTimeout(() => {
      const firstVideo = this.getVideo(0);
      if (firstVideo) {
        firstVideo.muted = true; // mobile autoplay-safe
        firstVideo.play().catch(() => {});
      }
    }, 0);

    // 6) Clear input so the same file can be chosen again
    input.value = '';
  }
}
