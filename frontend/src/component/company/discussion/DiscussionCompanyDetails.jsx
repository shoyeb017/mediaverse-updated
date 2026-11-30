import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiFetch, readError } from '../../../lib/api';
import './DiscussionCompanyDetails.css';

export default function DiscussionCompanyDetails() {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    apiFetch(`/company/discussion/${id}`).then(async response => {
      if (!response.ok) throw new Error(await readError(response));
      setPost(await response.json());
    }).catch(error => setError(error.message));
  }, [id]);
  if (error) return <p role="alert">{error}</p>;
  if (!post) return <p role="status">Loading discussion?</p>;
  return <div className="discussion-company-details"><article className="post-container">
    <div className="post-header"><span>{post.username || 'Community member'}</span><span>{new Date(post.dis_date).toLocaleDateString()}</span></div>
    <h1>{post.topic}</h1><p>{post.title}</p><p className="post-description">{post.description}</p>
    </article><section className="comments-section"><h2>{post.replies.length} Replies</h2>
      {post.replies.map(reply => <article className="comment-card" key={reply.dis_id}><h3>{reply.name}</h3><p>{reply.description}</p></article>)}
    </section></div>;
}
