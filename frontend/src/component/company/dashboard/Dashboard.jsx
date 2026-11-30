import React, { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { apiFetch, readError } from '../../../lib/api';
import './Dashboard.css';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    apiFetch('/company/dashboard').then(async response => {
      if (!response.ok) throw new Error(await readError(response));
      setData(await response.json());
    }).catch(error => setError(error.message));
  }, []);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">Loading your dashboard?</p>;
  return <div className="dashboard-container">
    <div className="channel-overview">
      <h2>My Company Overview</h2>
      <div className="overview-stats">
        <div className="stat"><p>Published media</p><h3>{data.overview.media_count}</h3></div>
        <div className="stat"><p>Plan to Watch</p><h3>{data.overview.planned}</h3></div>
        <div className="stat"><p>Watched</p><h3>{data.overview.watched}</h3></div>
      </div>
      <h3>Engagements in the last 28 days</h3>
      {data.chart.length ? <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data.chart}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="date"/><YAxis allowDecimals={false}/><Tooltip/><Line dataKey="engagements" stroke="#ff640a" strokeWidth={2}/></LineChart>
      </ResponsiveContainer> : <p>Engagements will appear as users interact with your media.</p>}
    </div>
    <div className="last-activity"><h2>Recent Activity</h2>
      {!data.activities.length && <p>No activity yet.</p>}
      {data.activities.map(activity => <div className="activity-item" key={activity.activity_id}>
        {activity.poster && <img src={activity.poster} alt=""/>}
        <div><p>{activity.username || 'A user'} ? {activity.action_type} ? {activity.title}</p><span>{new Date(activity.created_at).toLocaleString()}</span></div>
      </div>)}
    </div>
  </div>;
}
