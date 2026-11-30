import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, readError } from '../../../lib/api';
import './DiscussionCompany.css';

export default function DiscussionCompany() {
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    apiFetch('/company/discussion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(async response => { if (!response.ok) throw new Error(await readError(response)); setPosts(await response.json()); })
      .catch(error => setError(error.message)).finally(() => setLoading(false));
  }, []);
  const username = localStorage.getItem('username');
  return <div className="discussion-company"><h2>Discussions About Your Media</h2>
    {loading && <p role="status">Loading discussions?</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && !posts.length && !error && <p>No discussions yet.</p>}
    {posts.map(post => <Link key={post.dis_id} to={`/${username}/discussion/${post.dis_id}`}>
      <article className="discussion-company-card"><span className="post-date">{new Date(post.dis_date).toLocaleDateString()}</span>
        <h3 className="post-title">{post.topic}</h3><p>{post.title}</p><p className="post-description">{post.description}</p><span>{post.reply_count} replies</span>
      </article>
    </Link>)}
  </div>;
}
