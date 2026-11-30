import React from "react";
import { Outlet } from "react-router-dom";
import NavBar from "../company/common/Navbar.jsx";
import Footer from "../user/common/Footer.jsx";
import "./LayoutCompany.css";

const Layout = () => {
  return (
    <div className="company-layout0">
        <NavBar />
        <main className="mv-workspace-content company-content-container">
          <Outlet />
        </main>
      <Footer />
    </div>
  );
};

export default Layout;
