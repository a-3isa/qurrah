'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { detailsText } from '@/lib/auditText';
import { useAction, useApi } from '@/lib/hooks';
import { useI18n } from '@/lib/i18n';
import { Empty, ErrorNote, PageHead, Tabs } from '@/components/ui';

type Filter = 'all' | 'attendance' | 'people' | 'setup';
/** As many entries as the API sends at a time. */
const PAGE = 200;

export default function AuditPage() {
  const { t } = useI18n();
  const [filter, setFilter] = useState<Filter>('all');

  return (
    <>
      <PageHead sub={t.audit.sub} title={t.nav.audit} />
      <Tabs label={t.nav.audit} value={filter} onChange={setFilter} items={[['all', t.audit.all], ['attendance', t.audit.attendance], ['people', t.audit.people], ['setup', t.audit.setup]]} />
      {/* A new list for each tab, so an answer that comes late never lands in another tab. */}
      <Entries key={filter} path={filter === 'all' ? '/audit?' : `/audit?area=${filter}&`} />
    </>
  );
}

function Entries({ path }: { path: string }) {
  const { t, x, staff, dateTime } = useI18n();
  const log = useApi<any[]>(path);
  const act = useAction();
  const [end, setEnd] = useState(false);
  const rows = log.data ?? [];

  const older = () => act.run(async () => {
    const next = await api<any[]>(`${path}before=${rows[rows.length - 1].id}`);
    setEnd(next.length < PAGE);
    log.setData([...rows, ...next]);
  });

  return (
    <>
      <ErrorNote error={log.error ?? act.error} />
      <div className="panel scroll">
        {rows.length ? (
          <table style={{ minWidth: 640 }}>
            <thead><tr><th>{t.audit.when}</th><th>{t.audit.who}</th><th>{t.audit.what}</th><th>{t.audit.details}</th></tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td className="num muted" style={{ whiteSpace: 'nowrap' }}>{dateTime(a.createdAt)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {a.actor ? <>{x(staff(a.actor))}<div className="small muted">{t.roles[a.actor.role as keyof typeof t.roles] ?? a.actor.role}</div></> : <span className="muted">—</span>}
                  </td>
                  <td className="strong" style={{ fontSize: 14 }}>{t.audit.actions[a.action as keyof typeof t.audit.actions] ?? a.action}</td>
                  <td className="small muted" style={{ maxWidth: 520, overflowWrap: 'anywhere' }}>{x([a.about, a.data ? detailsText(a.data, t) : ''].filter(Boolean).join(' · '))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>{log.loading ? t.common.loading : t.audit.none}</Empty>
        )}
      </div>
      {!end && rows.length >= PAGE && <button type="button" className="btn" style={{ alignSelf: 'center' }} disabled={act.busy} onClick={() => void older()}>{t.audit.older}</button>}
    </>
  );
}
