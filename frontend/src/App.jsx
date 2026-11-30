import React, { useState, useEffect, lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Route,
  Routes,
  Navigate,
} from "react-router-dom";

const LandingPage2 = lazy(() => import("./component/landingpage/LandingPage.jsx"));
const ScrollToTop = lazy(() => import("./component/user/common/ScrollToTop.jsx"));
const Search = lazy(() => import("./component/user/search/Search.jsx"));
const HomeUser = lazy(() => import("./component/user/home/Home.jsx"));
const Discussion = lazy(() => import("./component/user/discussion/Discussion.jsx"));
const Mylist = lazy(() => import("./component/user/mylist/Mylist.jsx"));
const ProfileUser = lazy(() => import("./component/user/profile/ProfilePage.jsx"));
const Cart = lazy(() => import("./component/user/merch/Cart.jsx"));
const UserOrder = lazy(() => import("./component/user/merch/UserOrder.jsx"));
const ProductSection = lazy(() => import("./component/user/merch/ProductSection.jsx"));
const ProductDetails = lazy(() => import("./component/user/merch/ProductDetails.jsx"));
const MovieDetailsPage = lazy(() => import("./component/user/movie/MovieDetailsPage.jsx"));
const CompanySection = lazy(() => import("./component/user/company/CompanySection.jsx"));
const CompanyDetailsPage = lazy(() => import("./component/user/company/CompanyDetailsPage.jsx"));
const Music = lazy(() => import("./component/user/music/Music.jsx"));
const BrowsePage = lazy(() => import("./component/user/search/BrowsePage.jsx"));
const MusicDetailsPage = lazy(() => import("./component/user/music/MusicDetails.jsx"));
const MusicSearch = lazy(() => import("./component/user/music/MusicSearch.jsx"));

const LayoutUser = lazy(() => import("./component/Layout/LayoutUser.jsx"));
const LayoutAdmin = lazy(() => import("./component/Layout/LayoutAdmin.jsx"));
const LayoutCompany = lazy(() => import("./component/Layout/LayoutCompany.jsx"));

const HomeAdmin = lazy(() => import("./component/admin/home/Home.jsx"));
const UserList = lazy(() => import("./component/admin/user/UserList.jsx"));
const CompanyList = lazy(() => import("./component/admin/company/CompanyList.jsx"));
const MerchandiserList = lazy(() => import("./component/admin/merch/MerchandiserList.jsx"));
const AddRole = lazy(() => import("./component/admin/role/AddRole.jsx"));
const ViewRole = lazy(() => import("./component/admin/role/ViewRole.jsx"));
const ProfileAdmin = lazy(() => import("./component/admin/profile/ProfilePage.jsx"));
const Report = lazy(() => import("./component/admin/report/Report.jsx"));

const HomeCompany = lazy(() => import("./component/company/home/Home.jsx"));
const DashboardCompany = lazy(() => import("./component/company/dashboard/Dashboard.jsx"));
const DisscussionCompany = lazy(() => import("./component/company/discussion/DiscussionCompany.jsx"));
const Review = lazy(() => import("./component/company/review/Review.jsx"));
const MediaForm = lazy(() => import("./component/company/mediaform/MediaForm.jsx"));
const CompanyMovieDetailsPage = lazy(() => import("./component/company/movie/MovieDetailsPage.jsx"));
const CompanyCollaborate = lazy(() => import("./component/company/collaborate/CompanyCollaborate.jsx"));
const CollabDetailsCompany = lazy(() => import("./component/company/collaborate/CollabDetails.jsx"));
const ProfileCompany = lazy(() => import("./component/company/profile/ProfilePage.jsx"));
const DiscussionCompanyDetails = lazy(() => import("./component/company/discussion/DiscussionCompanyDetails.jsx"));



const Login = lazy(() => import("./component/Login.jsx"));
const Registration = lazy(() => import("./component/Registration/Registration.jsx"));
const CompanyRegistration = lazy(() => import("./component/Registration/CompanyRegistration.jsx"));
const UserRegistration = lazy(() => import("./component/Registration/UserRegistration.jsx"));

import "./App.css";
import { apiFetch, clearSession } from './lib/api';

export default function App() {
  const [userType, setUserType] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);
  const [username, setUsername] = useState(null);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        if (!localStorage.getItem('access_token')) { clearSession(); return; }
        const response = await apiFetch('/auth/me');
        if (response.status === 401) return;
        if (!response.ok) throw new Error('Session unavailable');
        const account = await response.json();
        if (active) {
          setUserType(account.userType);
          setUsername(account.username);
          localStorage.setItem('userType', account.userType);
          localStorage.setItem('username', account.username);
          localStorage.setItem('user_id', account.user_id);
        }
      } catch { setSessionError(true); }
      finally { if (active) setSessionLoading(false); }
    };
    const sessionChanged = () => {
      setUserType(localStorage.getItem('userType'));
      setUsername(localStorage.getItem('username'));
    };
    restoreSession();
    window.addEventListener('auth-changed', sessionChanged);
    return () => { active = false; window.removeEventListener('auth-changed', sessionChanged); };
  }, []);

  if (sessionError) return <div className="page-status" role="alert">We could not connect. Your session and cart have been preserved.<p><button onClick={() => window.location.reload()}>Try again</button></p></div>;
  if (sessionLoading) return <div role="status" style={{ padding: '3rem', color: 'white', background: '#111', minHeight: '100vh' }}>Loading MediaVerse…</div>;

  return (
    <Router>
      <ScrollToTop />
      <div className="container">
        {/* <Navbar /> */}
        <Suspense fallback={<div className="page-status" role="status">Loading page?</div>}><Routes>
          <Route path="/" element={<LandingPage2/>} />
          <Route path="/Login" element={<Login setUserType={setUserType} />} />
          <Route path="/registration" element={<Registration />} />
          <Route path="/registration/user" element={<UserRegistration />} />
          <Route
            path="/registration/company"
            element={<CompanyRegistration />}
          />

          {/* Protected routes based on user type */}
          {userType === "user" && (
            <Route element={<LayoutUser />}>
              {/* User-specific routes */}
              <Route path="/:username/home" element={<HomeUser />} />
              <Route path="/:username/search" element={<Search />} />
              <Route path="/:username/discussion" element={<Discussion />} />
              <Route path="/:username/mylist" element={<Mylist />} />
              {/* <Route path="/:username/merch" element={<Merch products={products} />} /> */}
              <Route path="/:username/profile" element={<ProfileUser />} />
              <Route path="/:username/merch/cart" element={<Cart />} />
              <Route path="/:username/merch/order" element={<UserOrder />} />
              <Route path="/:username/merch" element={<ProductSection />} />
              <Route
                path="/:username/product/:productId"
                element={<ProductDetails />}
              />
              <Route
                path="/:username/media/:mediaID"
                element={<MovieDetailsPage />}
              />
              <Route path="/:username/company" element={<CompanySection />} />
              <Route
                path="/:username/company/:companyID"
                element={<CompanyDetailsPage />}
              />
              <Route path="/:username/music" element={<Music />} />
              <Route path="/:username/browse/:genre" element={<BrowsePage />} />
              {/* /:movieId */}
              <Route
                path="/:username/music/:musicID"
                element={<MusicDetailsPage />}
              />
              <Route path="/:username/musicsearch" element={<MusicSearch />} />
            </Route>
          )}

          {userType === "admin" && (
            <Route element={<LayoutAdmin />}>
              <Route path="/:username/home" element={<HomeAdmin />} />
              <Route path="/:username/report" element={<Report />} />
              <Route path="/:username/userlist" element={<UserList />} />
              <Route path="/:username/companylist" element={<CompanyList />} />
              <Route
                path="/:username/merchandiserlist"
                element={<MerchandiserList />}
              />
              <Route path="/:username/addrole" element={<AddRole />} />
              <Route path="/:username/viewrole" element={<ViewRole />} />
              <Route path="/:username/profile" element={<ProfileAdmin />} />
            </Route>
          )}

          {userType === "company" && (
            <Route element={<LayoutCompany />}>
              <Route path="/:username/home" element={<DashboardCompany />} />
              <Route path="/:username/mymedia" element={<HomeCompany />} />
              <Route path="/:username/discussion" element={<DisscussionCompany />} />
              <Route path="/:username/discussion/:id" element={<DiscussionCompanyDetails />} />
              <Route path="/:username/review" element={<Review />} />
              <Route path="/:username/mediaform" element={<MediaForm />} />
              <Route path="/:username/profile" element={<ProfileCompany />} />
              <Route
                path="/company/:username/media/:mediaID"
                element={<CompanyMovieDetailsPage />}
              />
              <Route
                path="/:username/company/collaborate"
                element={<CompanyCollaborate />}
              />
              <Route
                path="/:username/company/collaborate/details/:mer_id"
                element={<CollabDetailsCompany />}
              />
            </Route>
          )}
          {/* Fallback route if userType is not set */}
          <Route path="*" element={<Navigate to={userType && username ? `/${username}/home` : '/Login'} replace />} />
        </Routes></Suspense>
      </div>
    </Router>
  );
}
