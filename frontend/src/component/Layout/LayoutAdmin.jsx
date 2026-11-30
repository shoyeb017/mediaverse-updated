import React from 'react';
import { Outlet } from 'react-router-dom';
import NavBar from '../admin/common/Navbar.jsx';
import Footer from '../user/common/Footer.jsx';
import './LayoutAdmin.css';

const Layout = () => {
  return (
    <div className="admin-layout0">
      <NavBar />
        <main className="mv-workspace-content admin-content-container">
          <Outlet />
        </main>
      <Footer />
    </div>
  );
};

export default Layout;
