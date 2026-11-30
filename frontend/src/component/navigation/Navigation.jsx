import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { FiMenu, FiX, FiChevronDown, FiSearch, FiBookmark, FiUser, FiLogOut, FiPlus } from 'react-icons/fi';
import { logout } from '../../lib/api';
import Notification from '../user/notification/Notification';
import logo from '../../assets/mediaverse_logo.png';

const genres = ['Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Historical', 'Horror', 'Magic', 'Mystery', 'Romance', 'Sci-Fi', 'Sports'];
const pages = {
  user: [['Home', 'home'], ['Community', 'discussion'], ['Companies', 'company'], ['Merch', 'merch']],
  company: [['Overview', 'home'], ['My media', 'mymedia'], ['Reviews', 'review'], ['Community', 'discussion'], ['Collaborations', 'company/collaborate']],
  admin: [['Overview', 'home'], ['Users', 'userlist'], ['Companies', 'companylist'], ['Merchandisers', 'merchandiserlist'], ['Roles', 'viewrole'], ['Activity', 'report']],
};

export default function Navigation({ role = 'user' }) {
  const username = localStorage.getItem('username') || '';
  const base = `/${username}`;
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdown, setDropdown] = useState(null);
  const headerRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => { setMenuOpen(false); setDropdown(null); }, [pathname]);
  useEffect(() => {
    const dismiss = (event) => {
      if (event.type === 'keydown') {
        if (event.key !== 'Escape') return;
        if (!menuOpen && !dropdown) return;
        const trigger = headerRef.current?.querySelector('[aria-expanded="true"]');
        setMenuOpen(false); setDropdown(null); trigger?.focus();
      } else if (!headerRef.current?.contains(event.target)) {
        setMenuOpen(false); setDropdown(null);
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', dismiss); };
  }, [menuOpen, dropdown]);

  const navLink = ([label, page]) => <NavLink key={page} to={`${base}/${page}`} end={page === 'home'} className={({ isActive }) => `mv-nav-link${isActive ? ' is-active' : ''}`}>{label}</NavLink>;
  const dropdownLink = (label, page) => <NavLink to={`${base}/${page}`} className="mv-submenu-link">{label}</NavLink>;
  const renderDropdown = (name, label) => {
    const open = dropdown === name;
    const active = name === 'browse' ? /\/(browse|media)\//.test(pathname) : /\/music(?:search|\/|$)/.test(pathname);
    return <div className="mv-dropdown" key={name}>
      <button type="button" className={`mv-nav-link mv-dropdown-trigger${active ? ' is-active' : ''}`} aria-expanded={open} aria-controls={`mv-${name}-menu`} onClick={() => setDropdown(open ? null : name)}>
        {label}<FiChevronDown className={open ? 'is-rotated' : ''} aria-hidden="true" />
      </button>
      {open && <div id={`mv-${name}-menu`} className={`mv-submenu mv-submenu--${name}`}>
        {name === 'browse' ? <>
          <div className="mv-submenu-featured">{dropdownLink('Popular now', 'browse/popular')}{dropdownLink('New releases', 'browse/new')}{dropdownLink('A–Z catalog', 'browse/alphabetical')}</div>
          <p className="mv-nav-eyebrow">Explore by genre</p>
          <div className="mv-genre-grid">{genres.map(genre => <NavLink key={genre} className="mv-submenu-link" to={`${base}/browse/${genre.toLowerCase()}`}>{genre}</NavLink>)}</div>
        </> : <>{dropdownLink('Discover music', 'music')}{dropdownLink('Search tracks', 'musicsearch')}</>}
      </div>}
    </div>;
  };

  return <header className="mv-navigation" ref={headerRef} onClickCapture={(event) => {
    if (event.target.closest('a, .notification-button')) { setMenuOpen(false); setDropdown(null); }
  }}>
    <div className="mv-navigation-inner">
      <Link to={`${base}/home`} className="mv-brand" aria-label="MediaVerse home"><img src={logo} alt="MediaVerse" />{role !== 'user' && <span className="mv-role-badge">{role === 'admin' ? 'Admin' : 'Studio'}</span>}</Link>
      <div className={`mv-nav-panel${menuOpen ? ' is-open' : ''}`} id="mv-primary-panel">
        <nav className="mv-primary-nav" aria-label={`${role === 'user' ? 'Main' : role === 'admin' ? 'Admin' : 'Studio'} navigation`}>
          {pages[role].map((page, index) => role === 'user' && index === 1 ? <div className="mv-user-links" key="discovery">{renderDropdown('browse', 'Browse')}{renderDropdown('music', 'Music')}{navLink(page)}</div> : navLink(page))}
        </nav>
        <div className="mv-mobile-account">
          <Link to={`${base}/profile`} className="mv-account-summary"><span className="mv-avatar">{username.charAt(0).toUpperCase()}</span><span><strong>{username}</strong><small>View your profile</small></span></Link>
          <div className="mv-mobile-account-actions">
            {role === 'user' && <NavLink className="mv-account-action" to={`${base}/mylist`}><FiBookmark aria-hidden="true" /> My lists</NavLink>}
            <button type="button" className="mv-account-action" onClick={() => { void logout(); }}><FiLogOut aria-hidden="true" /> Sign out</button>
          </div>
        </div>
      </div>
      <div className="mv-nav-actions">
        {role === 'user' && <>
          <NavLink to={`${base}/search`} className="mv-icon-button" aria-label="Search" title="Search"><FiSearch aria-hidden="true" /></NavLink>
          <NavLink to={`${base}/mylist`} className="mv-icon-button mv-desktop-action" aria-label="My lists" title="My lists"><FiBookmark aria-hidden="true" /></NavLink>
          <Notification />
        </>}
        {role === 'company' && <NavLink to={`${base}/mediaform`} className="mv-publish-button" aria-label="Add media"><FiPlus aria-hidden="true" /><span>Add media</span></NavLink>}
        <NavLink to={`${base}/profile`} className="mv-icon-button mv-desktop-action" aria-label="Profile" title={username}><FiUser aria-hidden="true" /></NavLink>
        <button type="button" className="mv-icon-button mv-desktop-action" aria-label="Sign out" title="Sign out" onClick={() => { void logout(); }}><FiLogOut aria-hidden="true" /></button>
        <button type="button" ref={toggleRef} className="mv-icon-button mv-menu-toggle" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="mv-primary-panel" onClick={() => { setMenuOpen(!menuOpen); setDropdown(null); }}>{menuOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}</button>
      </div>
    </div>
  </header>;
}
