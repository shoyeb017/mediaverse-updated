import { apiFetch } from "../../../lib/api";
import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import "./Notification.css";
import { FiBell } from 'react-icons/fi';

const Notification = () => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const user_id = localStorage.getItem("user_id");
  const username = localStorage.getItem("username");
  const containerRef = useRef(null);
  useEffect(() => {
    const dismiss = (event) => {
      if ((event.type === 'keydown' && event.key === 'Escape') || (event.type === 'pointerdown' && !containerRef.current?.contains(event.target))) setShowNotifications(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => { document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', dismiss); };
  }, []);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const response = await apiFetch("/user/common/notifications", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ user_id }),
        });

        if (!response.ok) {
          throw new Error("Failed to fetch notifications");
        }

        const notifications = await response.json();
        setNotifications(notifications);
      } catch (err) {
        console.error("Failed to fetch notifications:", err);
      }
    };

    fetchNotifications();
  }, [user_id]);

  return (
    <div
      className="notification-container"
      ref={containerRef}
    >
      <button
        className="notification-button"
        aria-label="Notifications"
        aria-expanded={showNotifications}
        aria-controls="notifications-panel"
        onClick={() => {
          setShowNotifications((visible) => !visible);
        }}
      >
        <FiBell aria-hidden="true" />
      </button>

      {showNotifications && (
        <div className="notification-bar" id="notifications-panel">
          <div className="notification-bar-header"><i class="fa-regular fa-bell"></i>  Notifications </div>
          {notifications.length > 0 ? (
            notifications.map((notification, index) => (
              <Link
                to={`/${username}/media/${notification.media_id}`}
                target="_blank" // Open link in a new tab
                rel="noopener noreferrer" // Security measure
                key={index}
              >
                <div className="notification-item">
                
                  <img
                    src={notification.media_poster}
                    alt={notification.media_title}
                    className="notification-left-side-image"
                  />

                  <div className="notification-right-side">
                    <h3 className="notification-right-side-headline">{notification.headline}</h3>
                    <p className="notification-right-side-media-name">
                      {notification.media_title}
                    </p>
                    <span className="notification-right-side-date">
                      {new Date(notification.news_date).toLocaleDateString()}
                    </span>
                    {/* <p className="notification-right-side-desc">
                      {notification.description}
                    </p> */}
                  </div>
                  <i class="fa-regular fa-bell"></i>
                </div>
              </Link>
            ))
          ) : (
            <p className="no-notifications-msg">No notifications available.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default Notification;
