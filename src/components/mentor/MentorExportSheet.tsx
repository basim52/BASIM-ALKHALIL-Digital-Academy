import React from 'react';
import { EXPORT_WIDTH, goalDateLabel, type MentorExportPayload } from '../../lib/mentor/exportModel';

const FONT = 'Cairo, "IBM Plex Sans Arabic", "Noto Naskh Arabic", Tahoma, sans-serif';
const NAVY = '#002147';
const GOLD = '#C49E3A';
const GOLD_TEXT = '#F5D061';
const INK = '#001a38';
const MUTED = '#1e3a5f';

const box: React.CSSProperties = {
  width: EXPORT_WIDTH,
  boxSizing: 'border-box',
  background: '#ffffff',
  color: INK,
  fontFamily: FONT,
  direction: 'rtl',
  textAlign: 'right',
  border: `4px solid ${GOLD}`,
  borderRadius: 28,
  overflow: 'visible',
  lineHeight: 1.65,
};
const header: React.CSSProperties = {
  background: NAVY,
  color: '#ffffff',
  padding: '28px 40px 24px',
  borderRadius: '24px 24px 0 0',
};
const body: React.CSSProperties = { padding: '28px 40px 32px', background: '#ffffff' };
const line: React.CSSProperties = { margin: '0 0 12px', fontSize: 22, fontWeight: 700, color: INK, lineHeight: 1.7 };
const sectionTitle: React.CSSProperties = { margin: '0 0 14px', fontSize: 22, fontWeight: 900, color: '#064e3b' };
const row: React.CSSProperties = {
  display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between',
  gap: 10, padding: '12px 0', borderBottom: '1px solid #d1fae5', fontSize: 20, fontWeight: 700, color: INK,
};
const pill = (bg: string, color: string): React.CSSProperties => ({
  flex: '0 0 auto', background: bg, color, borderRadius: 999, padding: '6px 14px', fontWeight: 900, fontSize: 18,
});
const dateStyle: React.CSSProperties = { flex: '0 0 auto', fontSize: 18, fontWeight: 700, color: '#065f46' };

/** Dedicated 1080px print layout for the weekly mentor report. Inline solid colors only — no Tailwind utilities and no collapsed disclosure. */
export const MentorExportSheet: React.FC<{ data: MentorExportPayload }> = ({ data }) => (
  <div data-testid="mentor-export-sheet-inner" style={box} dir="rtl">
    <header style={header}>
      <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: GOLD_TEXT }}>أكاديمية باسم الخليل الرقمية</p>
      <h1 style={{ margin: '6px 0 4px', fontSize: 34, fontWeight: 900, color: '#ffffff', lineHeight: 1.35 }}>🧭 تقرير المرشد الأسبوعي</h1>
      <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#dbeafe' }}>أسبوع <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>{data.weekId}</span></p>
    </header>
    <div style={body}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <h2 data-testid="mentor-export-name" style={{ margin: 0, fontSize: 30, fontWeight: 900, color: INK }}>{data.childName}</h2>
        <span style={pill('#FEF3C7', '#92400E')}>⭐ {data.stars} نجمة</span>
      </div>
      {data.alerts.length > 0 && (
        <div style={{ background: '#FFF1F2', border: '2px solid #F43F5E', borderRadius: 16, padding: '12px 16px', marginBottom: 18 }}>
          {data.alerts.slice(0, 3).map((a, i) => (
            <p key={i} style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 700, color: '#9F1239' }} dir="auto">«{a.excerpt}»</p>
          ))}
        </div>
      )}
      <ul style={{ listStyle: 'none', margin: '0 0 22px', padding: 0 }}>
        <li data-testid="mentor-export-strength" style={line}>💪 {data.strength}</li>
        <li data-testid="mentor-export-follow" style={line}>🔎 {data.followUp}</li>
        <li data-testid="mentor-export-dinner" style={line}>🍽️ {data.dinner}</li>
        {data.stuck && <li style={{ ...line, color: '#BE123C' }}>{data.stuck}</li>}
        {data.away && <li style={{ ...line, color: '#B45309' }}>🕊️ {data.away}</li>}
      </ul>
      <section style={{ background: '#ECFDF5', border: '2px solid #6EE7B7', borderRadius: 20, padding: '18px 20px' }}>
        <p style={sectionTitle}>🎯 أهداف هالأسبوع</p>
        {data.active.length ? data.active.map(g => (
          <div key={g.id} data-testid="mentor-export-active-row" style={row}>
            <span style={{ flex: '1 1 280px', minWidth: 0, fontWeight: 800 }}>⏳ {g.teacherAr}: {g.trackAr}</span>
            <span style={pill('#ffffff', INK)}>ما تم بعد · {g.done} من {g.target}</span>
          </div>
        )) : (
          <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: MUTED }}>
            {data.archived.length ? 'ما فيه أهداف قائمة هالأسبوع. المنتهية في الأرشيف.' : 'ما حطّيت أهداف هالأسبوع بعد.'}
          </p>
        )}
        {data.archived.length > 0 && (
          <div data-testid="mentor-export-archive" style={{ marginTop: 16, paddingTop: 8 }}>
            <p style={{ ...sectionTitle, marginBottom: 8 }}>الأرشيف ({data.archived.length})</p>
            {data.archived.map(g => (
              <div key={`${g.weekId || 'w'}:${g.id}`} data-testid="mentor-export-archive-row" style={row}>
                <span style={{ flex: '1 1 260px', minWidth: 0, fontWeight: 800 }}>✅ {g.teacherAr}: {g.trackAr}</span>
                <span style={pill('#D1FAE5', '#065F46')}>تم · {g.done} من {g.target}</span>
                {goalDateLabel(g) && <span style={dateStyle}>{goalDateLabel(g)}</span>}
              </div>
            ))}
          </div>
        )}
      </section>
      <p style={{ margin: '22px 0 0', textAlign: 'center', fontSize: 14, fontWeight: 800, color: GOLD }}>المرشد الأكاديمي — أكاديمية باسم الخليل الرقمية</p>
    </div>
  </div>
);
export default MentorExportSheet;
