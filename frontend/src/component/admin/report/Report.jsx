import React, { useEffect, useState } from 'react';
import { apiFetch, readError } from '../../../lib/api';
import './Report.css';

export default function Report() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  useEffect(() => {
    apiFetch('/admin/activity').then(async response => {
      if (!response.ok) throw new Error(await readError(response));
      setRows(await response.json());
    }).catch(error => setError(error.message));
  }, []);
  const visible = rows.filter(row => `${row.username} ${row.action_type} ${row.title}`.toLowerCase().includes(filter.toLowerCase()));
  const exportCsv = () => {
    const cell = value => '"' + String(value ?? '').replace(/^[=+@-]/, "'").replaceAll('"', '""') + '"';
    const body = [['User', 'Action', 'Media', 'Date'], ...visible.map(row => [row.username, row.action_type, row.title, row.created_at])].map(row => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'mediaverse-activity.csv'; link.click(); URL.revokeObjectURL(url);
  };
  return <div className="report-container"><div className="report-list">
    <div className="summary"><h2>Platform Activity</h2><button onClick={exportCsv}>Export CSV</button></div>
    <input aria-label="Filter activity" placeholder="Search activity?" value={filter} onChange={event => setFilter(event.target.value)}/>
    {error && <p role="alert">{error}</p>}
    <table><thead><tr><th>User</th><th>Action</th><th>Media</th><th>Date</th></tr></thead><tbody>
      {visible.map(row => <tr key={row.activity_id}><td>{row.username || 'Unknown'}</td><td>{row.action_type}</td><td>{row.title}</td><td>{new Date(row.created_at).toLocaleString()}</td></tr>)}
    </tbody></table>{!visible.length && !error && <p>No activity recorded yet.</p>}
  </div></div>;
}
