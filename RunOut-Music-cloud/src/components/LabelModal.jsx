import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, X } from 'lucide-react';
import { useT } from '../context/Settings.jsx';
import { cx } from '../lib/format.js';

const STATUS_COLOR = { red: '#DC2626', yellow: '#CA8A04', green: '#16A34A' };
const SIZES = { card: { w: 85, h: 55 }, square: { w: 60, h: 60 } };

/**
 * Printable archive label (@media print shows only this sheet):
 * QR → release in the app, big archive code, artist/title/year, status colour.
 */
export default function LabelModal({ release, onClose }) {
  const t = useT();
  // The QR code points at this very site (e.g. https://runout-music-demo.pages.dev), never at a
  // LAN IP or localhost: the demo runs on Cloudflare Pages, so any phone can open the link.
  const host = window.location.origin;
  const [size, setSize] = useState('card');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const url = `${host}/#/release/${encodeURIComponent(release.id)}`;
  const dim = SIZES[size];
  const color = STATUS_COLOR[release.status];

  return createPortal(
    <div className="print-root fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4" onMouseDown={onClose}>
      <div className="card w-full max-w-2xl shadow-2xl animate-pop-in print-sheet" onMouseDown={(e) => e.stopPropagation()}>
        <div className="no-print flex items-center gap-3 px-5 h-14 border-b border-line">
          <Printer className="w-5 h-5 text-accent" />
          <h2 className="font-semibold text-[15px]">{t('lbl.title')}</h2>
          <button className="icon-btn ml-auto -mr-2" onClick={onClose}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="no-print px-5 pt-4 text-xs text-dim leading-relaxed">{t('lbl.hint')}</div>

        <div className="no-print px-5 pt-4 grid sm:grid-cols-2 gap-3">
          <label>
            <span className="field-label">{t('lbl.host')}</span>
            <input className="input font-mono text-xs" value={url} readOnly onFocus={(e) => e.target.select()} />
          </label>
          <label>
            <span className="field-label">{t('lbl.size')}</span>
            <select className="input" value={size} onChange={(e) => setSize(e.target.value)}>
              <option value="card">{t('lbl.card')}</option>
              <option value="square">{t('lbl.square')}</option>
            </select>
          </label>
        </div>

        {/* the label itself – sized in millimetres for print */}
        <div className="flex justify-center py-8 bg-surface/60 my-4 border-y border-line print-sheet">
          <div
            className="bg-white text-black shadow-xl overflow-hidden flex"
            style={{
              width: `${dim.w}mm`,
              height: `${dim.h}mm`,
              border: '0.3mm solid #111',
              borderRadius: '2mm',
              fontFamily: 'Inter, system-ui, sans-serif',
              flexDirection: size === 'card' ? 'row' : 'column',
            }}
          >
            <div style={{ background: color, width: size === 'card' ? '3mm' : '100%', height: size === 'card' ? '100%' : '2.5mm', flexShrink: 0 }} />
            <div className={cx('flex-1 flex min-w-0', size === 'card' ? 'flex-row items-center' : 'flex-col items-center')} style={{ padding: '3mm', gap: '3mm' }}>
              <QRCodeSVG value={url} level="M" marginSize={0} style={{ width: size === 'card' ? '30mm' : '26mm', height: size === 'card' ? '30mm' : '26mm', flexShrink: 0 }} />
              <div className="min-w-0 flex-1" style={{ textAlign: size === 'card' ? 'left' : 'center', width: '100%' }}>
                <div style={{ fontFamily: 'JetBrains Mono, Consolas, monospace', fontWeight: 800, fontSize: size === 'card' ? '6.2mm' : '5mm', letterSpacing: '0.2mm', lineHeight: 1 }}>{release.id}</div>
                <div style={{ fontSize: '3.1mm', fontWeight: 700, marginTop: '1.8mm', lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{release.artist}</div>
                <div style={{ fontSize: '2.7mm', marginTop: '0.6mm', lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{release.title}</div>
                <div style={{ fontSize: '2.2mm', marginTop: '1.2mm', color: '#444', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {[release.year, release.format, release.catalogNumber].filter(Boolean).join(' · ')}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1.2mm', marginTop: '1.6mm', justifyContent: size === 'card' ? 'flex-start' : 'center' }}>
                  <span style={{ width: '2.4mm', height: '2.4mm', borderRadius: '50%', background: color, display: 'inline-block' }} />
                  <span style={{ fontSize: '2mm', textTransform: 'uppercase', letterSpacing: '0.25mm', fontWeight: 700 }}>{t(`status.${release.status}`)}</span>
                </div>
                {size === 'card' && <div style={{ fontSize: '1.7mm', color: '#777', marginTop: '1.4mm', letterSpacing: '0.2mm' }}>RUNOUT MUSIC · ARCHIVE</div>}
              </div>
            </div>
          </div>
        </div>

        <div className="no-print flex justify-end gap-2 px-5 pb-4">
          <button className="btn" onClick={onClose}>
            {t('common.close')}
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            {t('lbl.print')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
