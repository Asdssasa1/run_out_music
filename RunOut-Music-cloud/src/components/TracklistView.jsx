import { useRef, useState } from 'react';
import {
  AudioLines,
  Crosshair,
  FileAudio2,
  ListMusic,
  Pause,
  Play,
  RotateCcw,
  StickyNote,
  Trash2,
  Upload,
} from 'lucide-react';
import { usePlayer, usePlayerTime } from '../context/Player.jsx';
import { useT } from '../context/Settings.jsx';
import { useUI } from '../context/UI.jsx';
import { api } from '../lib/api.js';
import { audioTech, chaptersFor, cx, fmtDur, sectionTotal } from '../lib/format.js';
import BulkAudioModal from './BulkAudioModal.jsx';
import { Empty, ProgressBar } from './ui.jsx';

const AUDIO_ACCEPT = '.mp3,.flac,.wav,.ogg,.oga,.opus,.m4a,.aac,audio/*';

function PlayingBars() {
  return (
    <span className="flex items-end gap-[2px] h-3.5 w-3.5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span key={i} className="w-[3px] bg-accent rounded-sm animate-pulse" style={{ height: `${50 + i * 20}%`, animationDuration: `${0.6 + i * 0.2}s` }} />
      ))}
    </span>
  );
}

export default function TracklistView({ release, onChange }) {
  const t = useT();
  const { toast } = useUI();
  const player = usePlayer();
  const [bulkFiles, setBulkFiles] = useState(null);
  const bulkInput = useRef(null);

  const totalTracks = release.sections.reduce((a, s) => a + s.tracks.length, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-sm" onClick={() => bulkInput.current?.click()}>
          <Upload className="w-3.5 h-3.5" />
          {t('rel.bulkAudio')}
        </button>
        <input
          ref={bulkInput}
          type="file"
          accept={AUDIO_ACCEPT}
          multiple
          className="hidden"
          onChange={(e) => {
            const files = [...e.target.files];
            e.target.value = '';
            if (files.length) setBulkFiles(files);
          }}
        />
        <span className="text-[11px] text-faint ml-auto font-mono">
          {totalTracks} · {t('rel.total')} {fmtDur(release.sections.reduce((a, s) => a + sectionTotal(s), 0)) || '—'}
        </span>
      </div>

      {!totalTracks && !release.sections.some((s) => s.audio) ? (
        <Empty icon={ListMusic}>{t('rel.noTracks')}</Empty>
      ) : (
        release.sections.map((s) => <SectionBlock key={s.id} release={release} section={s} onChange={onChange} player={player} toast={toast} />)
      )}

      {bulkFiles && (
        <BulkAudioModal
          release={release}
          files={bulkFiles}
          onClose={() => setBulkFiles(null)}
          onDone={(r) => {
            setBulkFiles(null);
            onChange(r);
          }}
        />
      )}
    </div>
  );
}

function SectionBlock({ release, section, onChange, player, toast }) {
  const t = useT();
  const { confirm } = useUI();
  const sideInput = useRef(null);
  const [progress, setProgress] = useState(null);
  const chapters = section.audio ? chaptersFor(section) : [];
  const total = sectionTotal(section);
  const mismatch = section.audio && total > 0 && Math.abs(total - (section.audio.duration || 0)) > 5;
  const sideIsPlaying = player.current?.src === section.audio?.url;

  const uploadSide = async (file) => {
    setProgress(0);
    try {
      onChange(await api.uploadSectionAudio(release.id, section.id, file, setProgress));
      toast(t('bulk.done', { n: 1 }), 'success');
    } catch (e) {
      toast(e.message, 'error');
    }
    setProgress(null);
  };

  const removeSide = async () => {
    if (!(await confirm(t('rel.removeAudioConfirm'), { danger: true }))) return;
    try {
      onChange(await api.removeSectionAudio(release.id, section.id));
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <section className="panel overflow-hidden">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 border-b border-line bg-card/50">
        <h3 className="font-semibold text-sm">{section.name}</h3>
        <span className="text-[11px] font-mono text-faint">
          {section.tracks.length} · {fmtDur(total) || '—'}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {section.audio ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-accent/10 border border-accent/30 text-[11px] text-ink" title={section.audio.originalName}>
                <AudioLines className="w-3.5 h-3.5 text-accent" />
                {t('rel.sideFile')} · <span className="font-mono">{fmtDur(section.audio.duration)}</span>
                <span className="hidden lg:inline text-faint">· {audioTech(section.audio)}</span>
              </span>
              <button className="icon-btn w-7 h-7" onClick={() => sideInput.current?.click()} title={t('common.replace')}>
                <Upload className="w-3.5 h-3.5" />
              </button>
              <button className="icon-btn w-7 h-7 hover:text-risk" onClick={removeSide} title={t('rel.removeAudio')}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button className="btn btn-sm btn-ghost text-dim" onClick={() => sideInput.current?.click()} title={t('rel.sideFile.info')}>
              <AudioLines className="w-3.5 h-3.5" />
              {t('rel.sideFile.upload')}
            </button>
          )}
          <input
            ref={sideInput}
            type="file"
            accept={AUDIO_ACCEPT}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files[0];
              e.target.value = '';
              if (f) uploadSide(f);
            }}
          />
        </div>
        {progress !== null && <ProgressBar value={progress} className="w-full" />}
        {section.audio && (
          <p className={cx('w-full text-[11px]', mismatch ? 'text-work' : 'text-faint')}>
            {mismatch ? t('rel.sideFile.mismatch', { a: fmtDur(total), b: fmtDur(section.audio.duration) }) : t('rel.sideFile.info')}
          </p>
        )}
      </header>

      {section.audio && chapters.length > 0 && <ChapterRuler section={section} chapters={chapters} release={release} player={player} />}

      <ol>
        {section.tracks.map((track, i) => (
          <TrackRow
            key={track.id}
            release={release}
            section={section}
            track={track}
            chapter={chapters[i]}
            sideIsPlaying={sideIsPlaying}
            onChange={onChange}
            player={player}
            toast={toast}
          />
        ))}
      </ol>
    </section>
  );
}

/** Mini timeline of the single-file side with its chapter marks. */
function ChapterRuler({ section, chapters, release, player }) {
  const time = usePlayerTime();
  const total = section.audio.duration || 1;
  const active = player.current?.src === section.audio.url;
  return (
    <div className="px-4 pt-3 pb-1">
      <div className="relative h-6 rounded-md bg-raised overflow-hidden border border-line">
        {chapters.map((c, i) => (
          <button
            key={c.trackId}
            className={cx('absolute inset-y-0 border-r border-base/70 text-[10px] font-mono px-1.5 text-left truncate hover:bg-accent/20 transition-colors', i % 2 ? 'bg-ink/[0.03]' : '')}
            style={{ left: `${(c.start / total) * 100}%`, width: `${Math.max(0, ((c.end - c.start) / total) * 100)}%` }}
            title={`${c.position} ${c.title} · ${fmtDur(c.start)}`}
            onClick={() => player.playRelease(release, c.trackId)}
          >
            <span className="text-faint">{fmtDur(c.start)}</span>
          </button>
        ))}
        {active && <div className="absolute inset-y-0 w-0.5 bg-accent pointer-events-none" style={{ left: `${(time / total) * 100}%` }} />}
      </div>
    </div>
  );
}

function TrackRow({ release, section, track, chapter, sideIsPlaying, onChange, player, toast }) {
  const t = useT();
  const { confirm } = useUI();
  const input = useRef(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState(track.note);
  const [progress, setProgress] = useState(null);

  const isCurrent = player.current?.releaseId === release.id && player.current?.trackId === track.id;
  const playable = !!(track.audio || section.audio);
  const ownFile = !!track.audio;

  const play = () => {
    if (!playable) return;
    if (isCurrent) player.toggle();
    else player.playRelease(release, track.id);
  };

  const upload = async (file) => {
    setProgress(0);
    try {
      onChange(await api.uploadTrackAudio(release.id, track.id, file, setProgress));
    } catch (e) {
      toast(e.message, 'error');
    }
    setProgress(null);
  };

  const removeAudio = async () => {
    if (!(await confirm(t('rel.removeAudioConfirm'), { danger: true }))) return;
    try {
      onChange(await api.removeTrackAudio(release.id, track.id));
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const saveNote = async () => {
    try {
      onChange(await api.patchTrack(release.id, track.id, { note }));
      setNoteOpen(false);
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const markStart = async (value) => {
    try {
      onChange(await api.patchTrack(release.id, track.id, { start: value }));
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <li className={cx('group border-b border-line/60 last:border-0', isCurrent && 'bg-accent/[0.07]')}>
      <div className="flex items-center gap-3 px-4 h-11">
        <button
          className={cx('w-7 h-7 shrink-0 rounded-full flex items-center justify-center transition-colors', playable ? 'hover:bg-accent hover:text-accent-ink text-dim' : 'text-faint/50 cursor-default')}
          onClick={play}
          disabled={!playable}
          title={playable ? t('pl.play') : ''}
        >
          {isCurrent && player.playing ? (
            <>
              <span className="group-hover:hidden">
                <PlayingBars />
              </span>
              <Pause className="w-3.5 h-3.5 hidden group-hover:block" fill="currentColor" />
            </>
          ) : (
            <Play className={cx('w-3.5 h-3.5 ml-0.5', !playable && 'opacity-40')} fill={playable ? 'currentColor' : 'none'} />
          )}
        </button>
        <span className="w-8 shrink-0 font-mono text-[11px] text-faint">{track.position}</span>
        <button className={cx('min-w-0 flex-1 text-left truncate text-sm', isCurrent ? 'text-accent font-medium' : '', playable && 'hover:text-accent')} onClick={play}>
          {track.title || <span className="text-faint italic">untitled</span>}
        </button>

        {track.note && !noteOpen && (
          <button className="hidden md:block max-w-[16rem] truncate text-[11px] text-faint hover:text-dim" onClick={() => setNoteOpen(true)} title={track.note}>
            {track.note}
          </button>
        )}

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            className={cx('icon-btn w-7 h-7', track.note ? 'text-accent' : 'opacity-0 group-hover:opacity-100 focus:opacity-100')}
            onClick={() => setNoteOpen((v) => !v)}
            title={track.note ? t('rel.note') : t('rel.addNote')}
          >
            <StickyNote className="w-3.5 h-3.5" />
          </button>

          {chapter && !ownFile && (
            <>
              {sideIsPlaying && (
                <button className="icon-btn w-7 h-7 opacity-0 group-hover:opacity-100" onClick={() => markStart(Math.round((player.audioRef.current?.currentTime || 0) * 10) / 10)} title={t('rel.markStart')}>
                  <Crosshair className="w-3.5 h-3.5" />
                </button>
              )}
              {track.start !== null && track.start !== undefined && (
                <button className="icon-btn w-7 h-7 opacity-0 group-hover:opacity-100" onClick={() => markStart(null)} title={t('rel.resetStart')}>
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <span className="font-mono text-[10px] text-faint w-12 text-right" title={t('pl.chapter')}>
                @{fmtDur(chapter.start)}
              </span>
            </>
          )}

          {ownFile ? (
            <span className="inline-flex items-center">
              <span className="icon-btn w-7 h-7 text-safe cursor-default" title={`${track.audio.originalName} · ${audioTech(track.audio)}`}>
                <FileAudio2 className="w-3.5 h-3.5" />
              </span>
              <button className="icon-btn w-7 h-7 opacity-0 group-hover:opacity-100 hover:text-risk" onClick={removeAudio} title={t('rel.removeAudio')}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </span>
          ) : (
            <button
              className={cx('icon-btn w-7 h-7', section.audio ? 'opacity-0 group-hover:opacity-100' : 'text-faint')}
              onClick={() => input.current?.click()}
              title={t('rel.uploadTrack')}
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          )}
          <input
            ref={input}
            type="file"
            accept={AUDIO_ACCEPT}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files[0];
              e.target.value = '';
              if (f) upload(f);
            }}
          />
          <span className="w-12 text-right font-mono text-xs text-dim tabular-nums">{fmtDur(track.duration) || '—'}</span>
        </div>
      </div>
      {progress !== null && <ProgressBar value={progress} className="mx-4 mb-2" />}
      {noteOpen && (
        <div className="px-4 pb-3 pl-[5.25rem] animate-fade-in">
          <textarea className="input text-xs" rows={2} value={note} placeholder={t('rel.notePh')} onChange={(e) => setNote(e.target.value)} autoFocus />
          <div className="flex justify-end gap-2 mt-2">
            <button
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setNote(track.note);
                setNoteOpen(false);
              }}
            >
              {t('common.cancel')}
            </button>
            <button className="btn btn-sm btn-primary" onClick={saveNote}>
              {t('common.save')}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
