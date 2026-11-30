import React from 'react';
import './RoleCard.css';
export default function RoleCard({ role }) {
  return <div className="role-card"><img src={role.img} alt={role.name}/><div><h4>{role.name}</h4><p>{role.role_type}</p></div></div>;
}
